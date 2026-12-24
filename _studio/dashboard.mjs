// Teacher-only summaries. Expired seats leave the active headcount, but their
// retained works still need to be visible to the teacher for moderation.
const studentWorks = `FROM studio_works w
  WHERE NOT EXISTS (SELECT 1 FROM practice p WHERE p.seat=w.seat)`;
const publishedAt = 'coalesce(w.published_at,0)';
const pageSize = 20;

function monthInKorea(now) {
  return new Date(now + 9 * 3600000).toISOString().slice(0, 7);
}

// Read titles only from the published snapshot. A later private edit or
// submission must not change a title or move a work to the front of this list.
async function publicRows(db, before, limit) {
  const cursor = before ? `AND (${publishedAt}, w.id) < (?, ?)` : '';
  const { results } = await db(
    `SELECT w.seat,w.id AS workId,json_extract(w.published,'$.title') AS title,
            r.nickname,r.cohort,r.room,r.number,${publishedAt} AS updated,
            w.pending IS NOT NULL AS pending
     FROM studio_works w LEFT JOIN student_profiles r ON r.seat=w.seat
     WHERE w.published IS NOT NULL
       AND NOT EXISTS (SELECT 1 FROM practice p WHERE p.seat=w.seat)
       ${cursor}
     ORDER BY ${publishedAt} DESC,w.id DESC LIMIT ?`,
    ...(before ? [before.updated, before.id] : []),
    limit,
  ).all();
  return results;
}

export async function dashboard(db, now) {
  const [counts, recent, usage] = await Promise.all([
    db(
      `SELECT (SELECT count(*) FROM seats s WHERE s.expires>?
                 AND NOT EXISTS (SELECT 1 FROM practice p WHERE p.seat=s.id)) AS students,
              count(w.draft) AS works,count(w.published) AS live,count(w.pending) AS pending
       ${studentWorks}`,
      now,
    ).first(),
    publicRows(db, null, 6),
    db(
      `SELECT model,requests,input,output,estimated_micros/1000000.0 AS estimatedUsd
       FROM student_ai_usage WHERE month=? ORDER BY requests DESC,model`,
      monthInKorea(now),
    ).all(),
  ]);
  return {
    ...counts,
    recent: recent.map(({ nickname, cohort, title, updated, pending }) => ({
      nickname,
      cohort,
      title,
      updated,
      pending: !!pending,
      live: true,
    })),
    usage: usage.results,
  };
}

export async function exhibitedWorks(db, before) {
  if (
    before != null &&
    (!Number.isSafeInteger(before.updated) ||
      before.updated < 0 ||
      typeof before.id !== 'string' ||
      !/^[0-9a-f]{32}$/.test(before.id))
  ) {
    throw new Response('전시 목록을 새로고침해 주세요.', { status: 400 });
  }
  const rows = await publicRows(db, before, pageSize + 1);
  const items = rows.slice(0, pageSize).map(({ pending, ...item }) => item);
  const last = items.at(-1);
  return {
    items,
    next: rows.length > pageSize ? { updated: last.updated, id: last.workId } : null,
  };
}

// Budget estimates only, using the local README rates in tenths of a US
// microdollar per token. Discounts and provider-side billing adjustments are
// not reflected here. No student identifiers or message content are recorded.
const rates = {
  astra: [80, 400],
  sol: [20, 100],
  terra: [10, 50],
  luna: [1, 5],
};

export async function accountUsage(db, model, usage, now) {
  if (!Object.hasOwn(rates, model)) return;
  const input = usage?.input_tokens;
  const output = usage?.output_tokens;
  if (!Number.isSafeInteger(input) || input < 0 || !Number.isSafeInteger(output) || output < 0) return;
  const [inputRate, outputRate] = rates[model];
  const micros = Math.round((input * inputRate + output * outputRate) / 10);
  await db(
    `INSERT INTO student_ai_usage(month,model,requests,input,output,estimated_micros)
     VALUES(?,?,1,?,?,?)
     ON CONFLICT(month,model) DO UPDATE SET
       requests=requests+1,input=input+excluded.input,output=output+excluded.output,
       estimated_micros=estimated_micros+excluded.estimated_micros`,
    monthInKorea(now),
    model,
    input,
    output,
    micros,
  ).run();
}
