// 펭귄 데이터: 「부리만 보고 펭귄 종류를 알 수 있을까?」에 컴퓨터가 답을 찾는 과정을 그대로 보여 주는 수업 예시 작품.
//
// 하는 일
//  - 점 하나가 실제 펭귄 한 마리다. 가로는 부리 길이, 세로는 부리 높이(위아래 두께).
//  - 컴퓨터는 종류를 모른 채 k-평균 군집화로 세 무리를 찾는다: 중심 3개를 놓고 → 가까운 중심의 색으로 칠하고 → 중심을 무리의
//    평균 자리로 옮기고 → 색이 바뀌는 점이 없을 때까지 되풀이한다. 화면의 중심·색·바뀐 수는 모두 그 자리에서 계산한 값이다.
//  - 길이와 높이는 흩어진 정도(표준편차)로 나눠 같은 무게로 견준다. 그냥 mm로 재면 폭이 넓은 길이만 보고 나누게 된다.
//  - 시작점은 아무 펭귄 3마리. 시작점에 따라 결과가 달라지므로 실제로 쓰는 방법대로 30번 해 보고 점과 중심 사이 거리(제곱)의
//    합이 가장 작은 것을 고른다. 고를 때 정답은 쓰지 않는다. 화면에는 고른 그 한 번의 과정을 처음부터 보여 준다.
//  - 끝난 뒤에만 실제 종류와 견줘 맞힌 수를 센다(무리와 종류를 짝짓는 6가지 방법 중 가장 많이 맞는 것). 무리의 색은 이 짝에 맞춰 늘
//    같은 색(아델리 파랑, 턱끈 노랑, 젠투 먹)으로 칠한다. 계산에는 영향이 없다.
//  - 펭귄 그림의 부리는 종류별 실제 평균 길이·높이의 비율대로 그린다.
//  - 실행 중에 내려받거나 보내는 것은 없다.
//
// 자료 출처와 이용 조건
//  - Palmer Penguins: Horst AM, Hill AP, Gorman KB (2020). palmerpenguins, doi:10.5281/zenodo.3960218
//    남극 파머 제도에서 2007~2009년에 잰 펭귄 344마리 중 부리 값이 비어 있는 2마리를 뺀 342마리 전부(아델리 151, 턱끈 68, 젠투 123).
//    https://github.com/allisonhorst/palmerpenguins (inst/extdata/penguins.csv)
//    저장소의 LICENSE.md·DESCRIPTION·README에 CC0 1.0(퍼블릭 도메인 기증)으로 적혀 있음을 확인(2026-12-25). 출처 표시 의무는 없다.
(function () {
  'use strict';
  // 한 마리에 여섯 글자: 부리 길이 세 자리, 부리 높이 세 자리(0.1mm 단위). 차례로 아델리, 턱끈, 젠투.
  const DATA = [
    '391187395174403180367193393206389178392196341181420202378171378173411176386212346211366178387190425207344184460215378183377187359192382181388172353189' +
    '406186405179379186405189395167372181395178409189364170392211388200422185376193398191365180408184360185441197370169396188411190375189360179423212396177' +
    '401189350179420195345181414186390175406188365166376191357169413211376170411182364171416180355162411191359166418194335190397184396172458189355175428185' +
    '409168372194362161421191346172429176367188351194373178413203363195369186383192389188357180411181340171396181362173408189381186403185331161432185350179' +
    '410200377160378200379186397189386172382200381170432190381165456203397177422195396207427183386170373205357170411186362172377198402170414185352159406190' +
    '388176415183390171441180385179431192368185375185381176411175356175402201370165397179402171406172321155407170373168390187392186366184360178378181360171' +
    '415185',
    '465179500195513192454187527198452178461182513182460189513199466178517203470173520181459171505196503200580178464186492182424173485175432166506194467179' +
    '520190505184495190464178528200409166542208425167510188497186475168476183520207469166535199490195462175509191455170509179508185501179490196515187498173' +
    '481164514190457173507197425173522188452166493199502188456194519195468165457170558198435181496182508190502187',
    '461132500163487141500152476145465135454146467153433134468154409137490161455137484146458146493157420135492152462145487151502143451145465145463158429131' +
    '461151445143478150482143500153473153428142451145596170491148484163426137444173440136487157427137496160453137496150505159436139455139505159449133452158' +
    '466142485141451144501150465144450154438139455150432145504153453138462149457139543157458142498168462144495162435142507150477150464156482156465148464150' +
    '486160475142511163452138452164491145525156474146500159449138508173434144513142475140521170475150522171455145495161445147508157494158469146484144511165' +
    '485150559170472155491150473138468161417147534158433140481151505152498159435152515163462141551160445157488162472137468143504157452148499161'
  ];
  const NAME = ['아델리펭귄', '턱끈펭귄', '젠투펭귄'], SHORT = ['아델리', '턱끈', '젠투'];
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const FONT = '"Pretendard Variable", Pretendard, -apple-system, BlinkMacSystemFont, "Apple SD Gothic Neo", "Malgun Gothic", sans-serif';
  const C = { blue: '#2D62D3', yellow: '#FFC21F', ink: '#14161A', sky: '#DDE7FB', slate: '#3C3F47', stone: '#6A6E77', white: '#FFFFFF' };
  const HUE = [C.blue, C.yellow, C.ink], ON = [C.white, C.ink, C.white]; // 무리 색과 그 위의 글자색
  const LAND = ['rgba(45,98,211,.16)', 'rgba(255,194,31,.3)', 'rgba(20,22,26,.12)']; // 흰 바탕 위에 옅게 깐다
  const TAU = Math.PI * 2, TRIES = 30;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const easeOut = t => 1 - Math.pow(1 - t, 3);
  const easeInOut = t => t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
  const back = t => { const q = t - 1; return 1 + 2.4 * q * q * q + 1.4 * q * q; }; // 살짝 지나쳤다 돌아오는 움직임

  /* ── 자료 풀기 ── */
  const len = [], dep = [], kind = [];
  DATA.forEach((s, k) => { for (let i = 0; i < s.length; i += 6) { len.push(+s.slice(i, i + 3) / 10); dep.push(+s.slice(i + 3, i + 6) / 10); kind.push(k); } });
  const N = len.length;
  const mean = a => a.reduce((s, v) => s + v, 0) / a.length;
  const spread = a => { const m = mean(a); return Math.sqrt(mean(a.map(v => (v - m) * (v - m)))); };
  const mL = mean(len), mD = mean(dep), sL = spread(len), sD = spread(dep);
  const zx = len.map(v => (v - mL) / sL), zy = dep.map(v => (v - mD) / sD);
  const BILL = [0, 1, 2].map(k => [mean(len.filter((_, i) => kind[i] === k)), mean(dep.filter((_, i) => kind[i] === k))]);

  /* ── k-평균 군집화 ── */
  function cluster() {
    const start = []; while (start.length < 3) { const i = Math.floor(Math.random() * N); if (!start.some(j => zx[j] === zx[i] && zy[j] === zy[i])) start.push(i); }
    let c = start.map(i => [zx[i], zy[i]]);
    const centers = [c], labels = [], changed = [];
    for (let it = 0; it < 60; it++) {
      const old = labels[labels.length - 1], lab = new Uint8Array(N); let diff = 0;
      for (let i = 0; i < N; i++) {
        let b = 0, bd = Infinity;
        for (let k = 0; k < 3; k++) { const x = zx[i] - c[k][0], y = zy[i] - c[k][1], d = x * x + y * y; if (d < bd) { bd = d; b = k; } }
        lab[i] = b; if (!old || old[i] !== b) diff++;
      }
      labels.push(lab); changed.push(diff);
      if (!diff) break; // 색이 바뀐 점이 없으면 끝
      const sum = [[0, 0, 0], [0, 0, 0], [0, 0, 0]];
      for (let i = 0; i < N; i++) { const s = sum[lab[i]]; s[0] += zx[i]; s[1] += zy[i]; s[2]++; }
      c = sum.map((s, k) => s[2] ? [s[0] / s[2], s[1] / s[2]] : c[k]); centers.push(c);
    }
    const last = labels[labels.length - 1]; let cost = 0, walk = 0;
    for (let i = 0; i < N; i++) { const q = c[last[i]]; cost += (zx[i] - q[0]) ** 2 + (zy[i] - q[1]) ** 2; }
    for (let s = 1; s < centers.length; s++) for (let k = 0; k < 3; k++) walk += Math.hypot(centers[s][k][0] - centers[s - 1][k][0], centers[s][k][1] - centers[s - 1][k][1]);
    return { centers, labels, changed, cost, show: walk - Math.max(0, labels.length - 8) * 2 };
  }
  function solve() {
    let best = null;
    for (let t = 0; t < TRIES; t++) {
      const r = cluster();
      if (!best || r.cost < best.cost - 1e-9 || (Math.abs(r.cost - best.cost) <= 1e-9 && r.show > best.show)) best = r; // 결과가 똑같으면 중심이 많이 움직이고 너무 길지 않은 쪽
    }
    // 채점: 무리 번호 → 종류 짝짓기
    const last = best.labels[best.labels.length - 1]; let hits = -1, map = null;
    for (const p of [[0, 1, 2], [0, 2, 1], [1, 0, 2], [1, 2, 0], [2, 0, 1], [2, 1, 0]]) {
      let h = 0; for (let i = 0; i < N; i++) if (p[last[i]] === kind[i]) h++;
      if (h > hits) { hits = h; map = p; }
    }
    best.labels = best.labels.map(l => l.map(v => map[v]));
    best.centers = best.centers.map(c => { const o = []; c.forEach((q, k) => { o[map[k]] = q; }); return o; });
    best.hits = hits; best.guess = best.labels[best.labels.length - 1];
    return best;
  }

  const X0 = 31, X1 = 63, Y0 = 12.1, Y1 = 22.5; // 보여 주는 범위(mm)

  function mount(cv) {
    const ctx = cv.getContext('2d');
    if (!ctx) return;
    let W = 0, H = 0, k = 1, L = null;
    let run = null, reach = [], prev = null, plan = [], total = 0, t = 0, blinkT = 0;
    const px = new Float32Array(N), py = new Float32Array(N), jit = Float32Array.from({ length: N }, () => Math.random());
    const lab = new Uint8Array(N), pop = new Float32Array(N); // 지금 색(3이면 회색)과 톡 튀는 크기
    const order = Array.from({ length: N }, (_, i) => i).sort((a, b) => len[a] - len[b]);
    let pick = -1, pinned = 0, hover = false, touched = false;
    let visible = !('IntersectionObserver' in window), seen = visible, running = false, last = 0;

    /* ── 순서표: 장면마다 시작 시각과 길이 ── */
    function begin(first) {
      prev = first ? null : Uint8Array.from(lab);
      run = solve(); plan = []; total = 0; t = 0;
      const add = (name, d, s) => { plan.push({ name, d, s, at: total }); total += d; };
      const m = run.labels.length, q = clamp(8 / m, 0.5, 1);
      add(first ? 'intro' : 'reset', first ? 1.5 : 0.8); add('place', 1.1);
      for (let s = 0; s < m; s++) { add('paint', s ? 0.75 * q : 1.5, s); if (s < m - 1) add('move', s ? 0.65 * q : 0.9, s); }
      add('grade', 2.2); add('done', 8.5);
      // 점마다 자기 중심까지의 거리(0~1): 가까운 점부터 차례로 물든다
      reach = run.labels.map((l, s) => { const c = run.centers[s], d = new Float32Array(N); let far = 0; for (let i = 0; i < N; i++) { const p = c[l[i]]; d[i] = Math.hypot(zx[i] - p[0], zy[i] - p[1]); far = Math.max(far, d[i]); } return d.map(v => v / far); });
      if (reduce) t = total;
    }
    function now() { let p = plan[0]; for (const q of plan) if (t >= q.at) p = q; return p; }

    /* ── 자리 ── */
    const f = (v, min) => Math.max(min, v * k); // 칸 크기에 맞추되 최소 크기는 지킨다
    const MX = v => L.x + (v - X0) / (X1 - X0) * L.w, MY = v => L.y + (Y1 - v) / (Y1 - Y0) * L.h;
    const ZX = z => MX(z * sL + mL), ZY = z => MY(z * sD + mD);
    function resize() {
      const r = cv.getBoundingClientRect();
      if (!r.width || !r.height) return false;
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      W = r.width; H = r.height; k = W / 416;
      cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const small = f(12.5, 11), big = f(20, 15.5), pad = f(16, 11), s1 = pad + small * 0.72, s2 = s1 + big + f(8, 5), top = s2 + f(12, 8), foot = f(27, 20);
      L = { x: 0, w: W, y: top, h: H - top - foot, pad, small, big, s1, s2, num: f(30, 19.5), tick: f(11.5, 11), r: f(3.5, 2.5), c: f(8.5, 6.5), foot, tiny: W < 330 };
      for (let i = 0; i < N; i++) { px[i] = MX(len[i]); py[i] = MY(dep[i]); }
      return true;
    }

    /* ── 그리기 도구 ── */
    function text(s, x, y, size, weight, color, align) {
      ctx.font = `${weight} ${size}px ${FONT}`; ctx.fillStyle = color; ctx.textAlign = align || 'left'; ctx.textBaseline = 'alphabetic'; ctx.fillText(s, x, y);
      return ctx.measureText(s).width;
    }
    function round(x, y, w, h, r) { ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); }

    // 세 중심의 땅: 어느 중심이 가장 가까운지에 따라 화면을 셋으로 자른다.
    function lands(c, show) {
      if (show <= 0) return;
      const toZ = (x, y) => [((x - L.x) / L.w * (X1 - X0) + X0 - mL) / sL, (Y1 - (y - L.y) / L.h * (Y1 - Y0) - mD) / sD];
      const box = [toZ(0, L.y), toZ(W, L.y), toZ(W, L.y + L.h), toZ(0, L.y + L.h)];
      const polys = c.map((a, i) => {
        let p = box;
        c.forEach((b, j) => {
          if (i === j) return;
          const nx = b[0] - a[0], ny = b[1] - a[1], m = nx * (a[0] + b[0]) / 2 + ny * (a[1] + b[1]) / 2, out = [];
          for (let q = 0; q < p.length; q++) {
            const u = p[q], v = p[(q + 1) % p.length], du = nx * u[0] + ny * u[1] - m, dv = nx * v[0] + ny * v[1] - m;
            if (du <= 0) out.push(u);
            if ((du < 0) !== (dv < 0)) { const e = du / (du - dv); out.push([lerp(u[0], v[0], e), lerp(u[1], v[1], e)]); }
          }
          p = out;
        });
        return p;
      });
      ctx.save(); ctx.beginPath(); ctx.rect(0, L.y, W, L.h); ctx.clip(); ctx.globalAlpha = show;
      ctx.lineJoin = 'round';
      polys.forEach((p, i) => {
        if (p.length < 3) return;
        ctx.beginPath(); p.forEach(v => ctx.lineTo(ZX(v[0]), ZY(v[1]))); ctx.closePath();
        ctx.fillStyle = LAND[i]; ctx.fill(); ctx.strokeStyle = C.white; ctx.lineWidth = Math.max(2, 2.5 * k); ctx.stroke();
      });
      ctx.restore();
    }

    // 펭귄 옆얼굴. (0,0)은 이름표 윗변 가운데, face 1이면 오른쪽을 본다. 부리는 평균값 비율.
    function penguin(who, x, y, u, face, shut) {
      const [bl, bd] = BILL[who], a = bl * 0.46, d = bd * 0.46;
      ctx.save(); ctx.translate(x, y); ctx.scale(u * face, u); ctx.lineJoin = ctx.lineCap = 'round';
      // 부리
      ctx.beginPath(); ctx.moveTo(7, -31 - d / 2); ctx.quadraticCurveTo(12 + a * 0.62, -31 - d * 0.52, 12 + a, -29 + d * 0.32); ctx.quadraticCurveTo(12 + a * 0.5, -31 + d * 0.56, 7, -31 + d / 2); ctx.closePath();
      ctx.fillStyle = who === 2 ? C.yellow : C.slate; ctx.fill(); ctx.strokeStyle = C.ink; ctx.lineWidth = 1.6; ctx.stroke();
      ctx.beginPath(); ctx.moveTo(12, -30.4); ctx.quadraticCurveTo(12 + a * 0.5, -31, 12 + a * 0.86, -29.6); ctx.strokeStyle = who === 2 ? C.ink : C.stone; ctx.lineWidth = 1.3; ctx.stroke();
      // 머리와 몸
      const body = () => { ctx.beginPath(); ctx.moveTo(-17, 1); ctx.bezierCurveTo(-18, -12, -14, -17, -13.5, -28); ctx.bezierCurveTo(-13, -40, -5, -44, 1, -44); ctx.bezierCurveTo(9, -44, 14, -38, 13.5, -30); ctx.bezierCurveTo(13, -22, 17, -14, 16, 1); ctx.closePath(); };
      body(); ctx.fillStyle = C.ink; ctx.fill();
      ctx.save(); body(); ctx.clip(); ctx.fillStyle = C.white;
      if (who === 1) { // 턱끈: 얼굴이 희고 턱 밑에 가는 검은 끈
        ctx.beginPath(); ctx.moveTo(-9, 4); ctx.bezierCurveTo(-7, -14, -9, -22, -7, -29); ctx.bezierCurveTo(-4, -37, 6, -36, 16, -36); ctx.lineTo(24, 4); ctx.closePath(); ctx.fill();
        ctx.beginPath(); ctx.moveTo(-9, -28); ctx.quadraticCurveTo(-2, -18, 16, -21.5); ctx.strokeStyle = C.ink; ctx.lineWidth = 2; ctx.stroke();
      } else { // 가슴만 희다
        ctx.beginPath(); ctx.moveTo(-6, 4); ctx.bezierCurveTo(-5, -10, 2, -17, 18, -18.5); ctx.lineTo(24, 4); ctx.closePath(); ctx.fill();
      }
      if (who === 2) { ctx.beginPath(); ctx.moveTo(6.5, -36.5); ctx.quadraticCurveTo(3, -43.5, -4, -45); ctx.lineTo(-9, -41); ctx.quadraticCurveTo(-2, -39, 0.5, -34.5); ctx.closePath(); ctx.fill(); } // 젠투: 눈 위 흰 띠
      ctx.restore();
      body(); ctx.strokeStyle = C.ink; ctx.lineWidth = 1.8; ctx.stroke();
      // 눈
      if (who === 0 && !shut) { ctx.fillStyle = C.white; ctx.beginPath(); ctx.arc(4.2, -33, 3.9, 0, TAU); ctx.fill(); }
      if (shut) { ctx.beginPath(); ctx.moveTo(1.6, -32.5); ctx.lineTo(6.6, -32.5); ctx.strokeStyle = who === 1 ? C.ink : C.white; ctx.lineWidth = 1.6; ctx.stroke(); }
      else { if (who === 2) { ctx.fillStyle = C.white; ctx.beginPath(); ctx.arc(4.2, -32, 2.9, 0, TAU); ctx.fill(); } ctx.fillStyle = C.ink; ctx.beginPath(); ctx.arc(4.4, who === 2 ? -32 : -33, 2, 0, TAU); ctx.fill(); }
      ctx.restore();
    }
    function portraits(p) { // p: 다 나온 뒤 흐른 시간(초)
      const size = Math.max(11, 12.5 * k), h = size + Math.max(7, 9 * k), low = L.y + L.h - Math.max(5, 9 * k) - h, u = clamp(1.12 * k, 0.8, 1.3);
      ctx.font = `800 ${size}px ${FONT}`;
      const w = NAME.map(n => ctx.measureText(n).width + size * 1.2), m = Math.max(6, 11 * k);
      const at = [[Math.max(m, MX(35.4) - w[0] / 2), low, 1], [W - m - w[1], L.y + Math.max(41, 58 * k), -1], [W - m - w[2], low, -1]];
      at.forEach(([x, y, face], i) => {
        const g = reduce ? 1 : clamp((p - i * 0.16) / 0.42, 0, 1); if (!g) return;
        const cx = x + w[i] / 2, up = back(g), shut = !reduce && (blinkT + i * 1.7) % 4.3 < 0.13;
        ctx.save(); ctx.beginPath(); ctx.rect(0, L.y - 2, W, y - L.y + 4 + h / 2); ctx.clip();
        penguin(i, cx - face * 5 * u, y + 2 + (1 - up) * 54 * u, u, face, shut); ctx.restore();
        ctx.globalAlpha = clamp(g * 3, 0, 1); ctx.fillStyle = HUE[i]; round(x, y, w[i], h, h / 2); ctx.fill();
        text(NAME[i], cx, y + h / 2 + size * 0.36, size, 800, ON[i], 'center'); ctx.globalAlpha = 1;
      });
    }

    // 왼쪽 아래 빈 자리의 계기판: 이번에 색이 바뀐 펭귄 수와 지금까지의 막대
    function meter(s, count, show) {
      if (show <= 0) return;
      const x = L.pad, base = L.y + L.h - Math.max(6, 10 * k), size = L.tiny ? 11 : L.small, num = f(26, 18.5), tall = num * 0.74, bw = Math.max(3, 5 * k), gap = Math.max(1.5, 2 * k);
      ctx.globalAlpha = show;
      ctx.font = `800 ${num}px ${FONT}`; const w = ctx.measureText('342').width + 7 * k + 2, from = Math.max(0, s - 9);
      text(String(count), x, base, num, 800, C.ink);
      for (let i = from; i <= s; i++) { const v = i === s ? count : run.changed[i], q = Math.max(1.5, v / N * tall); ctx.fillStyle = i === s ? C.blue : C.stone; ctx.fillRect(x + w + (i - from) * (bw + gap), base - q, bw, q); }
      text(L.tiny ? '색 바뀐 점' : '색이 바뀐 점', x, base - tall - Math.max(4, 7 * k), size, 700, C.slate);
      ctx.globalAlpha = 1;
    }

    function axes() {
      const y = L.y + L.h, size = L.tick, ty = y + L.foot / 2 + size * 0.36;
      ctx.fillStyle = C.ink; ctx.fillRect(0, y - 0.75, W, 1.5);
      for (const v of [40, 50, 60]) { ctx.fillRect(MX(v) - 0.75, y, 1.5, 4 * k + 1); text(v === 60 ? '60mm' : String(v), MX(v), ty + 2 * k, size, 600, C.slate, 'center'); }
      text('부리 길이', L.pad, ty + 2 * k, size, 700, C.ink);
      for (const v of L.tiny ? [20] : [15, 20]) { ctx.fillStyle = C.ink; ctx.fillRect(0, MY(v) - 0.75, 4 * k + 1, 1.5); text(String(v), 8 * k + 2, MY(v) + size * 0.36, size, 600, C.slate); }
      text('부리 높이', L.pad, L.y + size + 6 * k, size, 700, C.ink);
    }

    function header(p, count, hits) {
      const y1 = L.s1, y2 = L.s2, n = p.name;
      let small = '컴퓨터에게 종류는 안 알려 줌', big = '';
      if (n === 'intro') { small = '점 하나가 펭귄 한 마리'; big = `부리를 잰 펭귄 ${N}마리`; }
      else if (n === 'reset') big = '처음부터 다시';
      else if (n === 'place') big = '중심 3개를 놓고 시작';
      else if (n === 'paint') { big = p.s === run.labels.length - 1 ? '바뀐 색이 없으면 끝' : '가까운 중심의 색으로 칠하기'; small = `${p.s + 1}번째 계산`; }
      else if (n === 'move') { big = '중심을 무리 한가운데로'; small = `${p.s + 1}번째 계산`; }
      else small = n === 'grade' ? '진짜 종류와 견주는 중' : `테두리 친 ${N - hits}마리는 틀림`;
      text(small, L.pad, y1, L.small, 700, C.blue);
      if (hits < 0) text(big, L.pad, y2, L.big, 800, C.ink);
      else { let x = L.pad; x += text(`${N}마리 중 `, x, y2, L.big, 800, C.ink); x += text(String(hits), x, y2 + 1, L.num, 800, C.blue) + 1; text('마리 맞힘', x, y2, L.big, 800, C.ink); }
      const tip = touched ? '빈 곳을 누르면 다시' : '점을 눌러 보세요', size = Math.max(11, 11.5 * k);
      ctx.font = `700 ${size}px ${FONT}`; const w = ctx.measureText(tip).width + size * 1.3, h = size + Math.max(7, 9 * k), x = W - L.pad * 0.8 - w, y = y1 - size * 0.36 - h / 2;
      ctx.fillStyle = C.white; round(x, y, w, h, h / 2); ctx.fill(); text(tip, x + w / 2, y + h / 2 + size * 0.36, size, 700, C.ink, 'center');
    }

    function bubble(i, graded) {
      const x = px[i], y = py[i], size = Math.max(11, 12.5 * k), pad = size * 0.85, lh = size * 1.5, g = kind[i];
      ctx.strokeStyle = C.white; ctx.lineWidth = 5; ctx.beginPath(); ctx.arc(x, y, L.r + 4, 0, TAU); ctx.stroke(); ctx.strokeStyle = C.ink; ctx.lineWidth = 2; ctx.stroke();
      const rows = [`길이 ${len[i].toFixed(1)}mm`, `높이 ${dep[i].toFixed(1)}mm`], miss = graded && run.guess[i] !== g;
      if (miss) rows.push(`컴퓨터 답: ${SHORT[run.guess[i]]}`);
      ctx.font = `800 ${size}px ${FONT}`; let w = ctx.measureText(NAME[g]).width + size;
      const a = len[i] * 0.5, d = dep[i] * 0.5; // 이 펭귄의 부리를 비율대로
      ctx.font = `600 ${size}px ${FONT}`; rows.forEach((s, j) => { w = Math.max(w, ctx.measureText(s).width + (j < 2 ? a + size * 0.9 : 0)); });
      w += pad * 2; const h = lh * (rows.length + 1) + pad * 1.1, gap = L.r + 11;
      // 제목을 가리지 않게 위 → 아래 → 옆 순서로 자리를 찾는다
      const over = y - gap - h >= L.y - 4, under = !over && y + gap + h <= H - 3, side = !over && !under ? (x > W / 2 ? -1 : 1) : 0;
      const bx = side ? (side > 0 ? x + gap : x - gap - w) : clamp(x - w / 2, 5, W - w - 5), by = side ? clamp(y - h / 2, L.y + 3, H - h - 3) : under ? y + gap : y - gap - h, tx = clamp(x, bx + 12, bx + w - 12);
      ctx.fillStyle = C.ink; round(bx, by, w, h, 9 * Math.max(0.8, k)); ctx.fill();
      ctx.beginPath(); if (side) { const ex = side > 0 ? bx + 1 : bx + w - 1; ctx.moveTo(ex, y - 6); ctx.lineTo(ex - side * 7, y); ctx.lineTo(ex, y + 6); } else if (under) { ctx.moveTo(tx - 6, by + 1); ctx.lineTo(tx, by - 6); ctx.lineTo(tx + 6, by + 1); } else { ctx.moveTo(tx - 6, by + h - 1); ctx.lineTo(tx, by + h + 6); ctx.lineTo(tx + 6, by + h - 1); } ctx.fill();
      const L0 = by + pad * 0.55 + lh * 0.74;
      ctx.fillStyle = HUE[g]; ctx.strokeStyle = C.white; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(bx + pad + size * 0.3, L0 - size * 0.36, size * 0.32, 0, TAU); ctx.fill(); ctx.stroke();
      text(NAME[g], bx + pad + size, L0, size, 800, C.white);
      rows.forEach((s, j) => text(s, bx + pad, L0 + lh * (j + 1), size, 600, j === 2 ? C.yellow : C.white));
      const ex = bx + w - pad - a, ey = L0 + lh * 1.5 - size * 0.36;
      ctx.fillStyle = C.sky; ctx.beginPath(); ctx.moveTo(ex, ey - d / 2); ctx.quadraticCurveTo(ex + a * 0.6, ey - d * 0.52, ex + a, ey + d * 0.42); ctx.quadraticCurveTo(ex + a * 0.45, ey + d * 0.56, ex, ey + d / 2); ctx.closePath(); ctx.fill();
    }

    /* ── 한 장면 ── */
    function draw() {
      const p = now(), q = clamp((t - p.at) / p.d, 0, 1), n = p.name, m = run.labels.length;
      const graded = n === 'grade' || n === 'done';
      ctx.fillStyle = C.sky; ctx.fillRect(0, 0, W, H); ctx.fillStyle = C.white; ctx.fillRect(0, L.y, W, L.h);

      // 점의 색과 크기
      let count = 0; pop.fill(0);
      if (n === 'intro') lab.fill(3);
      else if (n === 'reset') for (let i = 0; i < N; i++) { const e = q * 1.3 - px[i] / W; lab[i] = e > 0 || !prev ? 3 : prev[i]; pop[i] = e > 0 && e < 0.3 ? Math.sin(e / 0.3 * Math.PI) * 0.4 : 0; }
      else if (n === 'place') lab.fill(3);
      else if (n === 'paint') {
        const now_ = run.labels[p.s], was = p.s ? run.labels[p.s - 1] : null, far = reach[p.s];
        for (let i = 0; i < N; i++) {
          const chg = !was || was[i] !== now_[i], e = q / 0.72 - far[i];
          if (e >= 0) { lab[i] = now_[i]; if (chg) { count++; pop[i] = e < 0.3 ? Math.sin(e / 0.3 * Math.PI) * 0.75 : 0; } } else lab[i] = was ? was[i] : 3;
        }
      } else lab.set(n === 'move' ? run.labels[p.s] : run.guess);
      if (n === 'move') count = run.changed[p.s];

      // 중심의 지금 자리
      let c = null, step = 0, mv = 0;
      if (n === 'place') c = run.centers[0];
      else if (n === 'paint') { step = p.s; c = run.centers[step]; }
      else if (n === 'move') { step = p.s; mv = easeInOut(clamp(q / 0.85, 0, 1)); c = run.centers[step].map((a, i) => [lerp(a[0], run.centers[step + 1][i][0], mv), lerp(a[1], run.centers[step + 1][i][1], mv)]); }
      else if (graded) { step = m - 1; c = run.centers[step]; }
      if (c) lands(c, n === 'place' ? 0 : n === 'paint' && !p.s ? easeOut(clamp(q * 1.6, 0, 1)) : 1);
      axes();

      // 중심과 점 사이 선: 물드는 동안만
      if (n === 'paint') {
        const was = p.s ? run.labels[p.s - 1] : null, now_ = run.labels[p.s], far = reach[p.s], fade = clamp((1 - q) / 0.3, 0, 1);
        for (let g = 0; g < 3; g++) {
          const ox = ZX(c[g][0]), oy = ZY(c[g][1]);
          ctx.beginPath();
          for (let i = 0; i < N; i++) if (now_[i] === g && (!was || was[i] !== g)) { const e = clamp(q / 0.72 / Math.max(0.05, far[i]), 0, 1); ctx.moveTo(ox, oy); ctx.lineTo(lerp(ox, px[i], e), lerp(oy, py[i], e)); }
          ctx.strokeStyle = HUE[g]; ctx.lineWidth = was ? 1.4 : 1; ctx.globalAlpha = fade * (was ? 0.9 : g === 1 ? 0.85 : 0.5); ctx.stroke();
        }
        ctx.globalAlpha = 1;
      }

      // 점
      for (let g = 0; g < 4; g++) {
        ctx.fillStyle = g === 3 ? C.stone : HUE[g]; ctx.strokeStyle = g === 1 ? C.ink : C.white; ctx.lineWidth = g === 1 ? 0.9 : 0.8; // 겹친 점도 하나씩 보이게
        for (let i = 0; i < N; i++) {
          if (lab[i] !== g) continue;
          let r = L.r * (1 + pop[i]), y = py[i];
          if (n === 'intro') { const e = clamp((q * 1.5 - (px[i] / W * 0.65 + jit[i] * 0.3)) / 0.45, 0, 1); if (!e) continue; r *= back(e); y -= (1 - easeOut(e)) * 26 * k; }
          ctx.beginPath(); ctx.arc(px[i], y, Math.max(0, r), 0, TAU); ctx.fill(); ctx.stroke();
        }
      }

      // 채점: 왼쪽부터 훑으며 센다
      let hits = -1;
      if (graded) {
        const line = n === 'done' ? W + 9 : lerp(0, W, clamp(q / 0.9, 0, 1)); hits = 0;
        ctx.beginPath();
        for (const i of order) {
          if (px[i] > line) break;
          if (run.guess[i] === kind[i]) { hits++; continue; }
          const e = n === 'done' ? 1 : clamp((line - px[i]) / (26 * k), 0, 1), r = L.r + lerp(9, 2.8, easeOut(e)) * Math.max(0.8, k);
          ctx.moveTo(px[i] + r, py[i]); ctx.arc(px[i], py[i], r, 0, TAU);
        }
        ctx.strokeStyle = C.white; ctx.lineWidth = 3.4; ctx.stroke(); ctx.strokeStyle = C.ink; ctx.lineWidth = 1.5; ctx.stroke();
        if (n === 'grade') { ctx.fillStyle = C.ink; ctx.fillRect(line - 1, L.y, 2, L.h); }
      }

      // 중심이 지나온 길과 중심
      if (c) {

        for (let g = 0; g < 3; g++) {
          const x = ZX(c[g][0]); let y = ZY(c[g][1]), r = L.c;
          if (n === 'place') { const e = clamp(q * 1.7 - g * 0.3, 0, 1); if (!e) continue; y -= (1 - e * e) * 46 * k; r *= clamp(e * 3, 0, 1); }
          else if (step || mv) {
            ctx.beginPath(); for (let s = 0; s <= step; s++) ctx.lineTo(ZX(run.centers[s][g][0]), ZY(run.centers[s][g][1])); ctx.lineTo(x, y);
            ctx.lineJoin = 'round'; ctx.strokeStyle = C.white; ctx.lineWidth = 4.5; ctx.stroke(); ctx.strokeStyle = C.ink; ctx.lineWidth = 1.6; ctx.stroke();
            ctx.beginPath(); for (let s = 0; s <= step; s++) { const u = ZX(run.centers[s][g][0]), v = ZY(run.centers[s][g][1]), w = s ? 1.7 : 3.2; ctx.moveTo(u + w, v); ctx.arc(u, v, w, 0, TAU); }
            ctx.fillStyle = C.white; ctx.fill(); ctx.lineWidth = 1.2; ctx.stroke();
          }
          if (n === 'place') { const e = clamp((q * 1.7 - g * 0.3 - 1) / 0.45, 0, 1); if (e > 0 && e < 1) { ctx.globalAlpha = 1 - e; ctx.strokeStyle = C.ink; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(x, y, r + e * 20 * k, 0, TAU); ctx.stroke(); ctx.globalAlpha = 1; } }
          ctx.fillStyle = C.ink; ctx.beginPath(); ctx.arc(x, y, r + 3.4, 0, TAU); ctx.fill();
          ctx.fillStyle = C.white; ctx.beginPath(); ctx.arc(x, y, r + 1.9, 0, TAU); ctx.fill();
          ctx.fillStyle = HUE[g]; ctx.beginPath(); ctx.arc(x, y, Math.max(0, r - 0.6), 0, TAU); ctx.fill();
        }
      }
      if (n === 'paint' || n === 'move') meter(p.s, count, p.s || n === 'move' ? 1 : clamp(q * 6, 0, 1));
      else if (n === 'grade') meter(m - 1, 0, 1 - clamp(q * 6, 0, 1));
      if (n === 'done') portraits(reduce ? 9 : t - p.at);
      header(p, count, hits);
      if (pick >= 0) bubble(pick, n === 'done');
    }

    /* ── 움직임 ── */
    function frame(ms) {
      if (!visible || document.hidden) { running = false; return; }
      requestAnimationFrame(frame);
      const p = now(), calm = p.name === 'done' && t - p.at > 1;
      if (last && calm && ms - last < 48) return; // 결과 화면은 눈만 깜빡이므로 천천히 그려도 된다
      const dt = Math.min(0.06, (ms - (last || ms)) / 1000); last = ms;
      if (!seen) { draw(); return; }
      blinkT += dt;
      if (pick >= 0 && !hover) { pinned -= dt; if (pinned <= 0) pick = -1; }
      if (!(calm && pick >= 0)) t += dt; // 결과를 살펴보는 동안에는 다음 판으로 넘어가지 않는다
      if (t >= total) begin(false);
      draw();
    }
    function wake() { if (!W || !visible || document.hidden) return; if (reduce) return draw(); if (running) return; running = true; last = 0; requestAnimationFrame(frame); }

    /* ── 만지기 ── */
    cv.style.touchAction = 'pan-y'; cv.style.cursor = 'pointer'; cv.style.webkitUserSelect = cv.style.userSelect = 'none'; cv.style.webkitTapHighlightColor = 'transparent';
    function near(e, reachPx) {
      if (!W || now().name === 'intro') return -1;
      const r = cv.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top; let b = -1, bd = reachPx * reachPx;
      for (let i = 0; i < N; i++) { const d = (px[i] - x) ** 2 + (py[i] - y) ** 2; if (d < bd) { bd = d; b = i; } }
      return b;
    }
    let down = null;
    const show = (i, stay) => { const same = i === pick; pick = i; pinned = stay; if (i >= 0) touched = true; if (reduce && !same) draw(); };
    cv.addEventListener('pointermove', e => { if (e.pointerType !== 'mouse') return; const i = near(e, 9); hover = i >= 0; show(i, 0); });
    cv.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse') { hover = false; show(-1, 0); } });
    cv.addEventListener('pointerdown', e => { if (!e.button) down = { id: e.pointerId, x: e.clientX, y: e.clientY }; });
    cv.addEventListener('pointercancel', () => { down = null; });
    cv.addEventListener('pointerup', e => {
      const d = down; down = null; if (!d || d.id !== e.pointerId || Math.hypot(e.clientX - d.x, e.clientY - d.y) > 8 || !W) return;
      const mouse = e.pointerType === 'mouse', i = near(e, mouse ? 9 : 15);
      if (i >= 0) return show(i, 5);
      const n = now().name; if (n === 'intro') return;
      pick = -1; touched = true;
      if (n !== 'reset') begin(false);
      if (reduce) draw();
    });

    function start() { if (!resize()) return; if (!run) begin(true); draw(); wake(); }
    if ('ResizeObserver' in window) new ResizeObserver(start).observe(cv); else window.addEventListener('resize', start);
    if ('IntersectionObserver' in window) new IntersectionObserver(es => { const e = es[es.length - 1]; visible = e.isIntersecting; if (e.intersectionRatio >= 0.3) seen = true; wake(); }, { threshold: [0, 0.3] }).observe(cv);
    document.addEventListener('visibilitychange', wake);
    if (document.fonts && document.fonts.addEventListener) document.fonts.addEventListener('loadingdone', () => { if (W) draw(); }); // 글꼴이 늦게 오면 다시 그린다
    start();
  }
  document.querySelectorAll('canvas[data-penguin-app]').forEach(mount);
})();
