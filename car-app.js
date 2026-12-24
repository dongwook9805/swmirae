// 길 찾는 자동차: 거리 센서 7개만 보고 굽은 도로를 스스로 달리는 자동차. 수업 예시 작품이다.
//
// 하는 일
//  - 자동차 앞에서 부채꼴로 선 7개를 쏘아 도로 가장자리와 고깔까지의 거리를 잰다(선과 선분·원이 만나는 점을 실제로 계산).
//  - 자동차가 아는 것은 이 거리와, 방금 센서가 닿았던 점들(도로 위에 흐려지며 남는 점)뿐이다.
//    핸들 각도 23가지를 머릿속으로 미리 굴려 보고, 가장 멀리·넉넉하게 갈 수 있는 쪽을 고른다. 정해 둔 길을 따라가지 않는다.
//  - 앞이 좁으면 속도를 줄이고, 끼면 왔던 길로 잠깐 물러난다(이때만 뒤쪽 센서도 본다).
//    범퍼가 닿기 직전이면 그 자리에서 서므로 도로 밖으로 나가거나 고깔을 뚫고 가지 않는다.
//  - 도로를 누르면 고깔이 놓인다(3개까지). 길을 완전히 막는 자리면 지나갈 틈이 남게 옆으로 밀어 놓는다.
//
// 화면의 숫자: 자동차 길이를 4.5m로 놓고 화면 속 거리·속도를 m와 km/h로 바꾼 계산값이다.
//    핸들 각도는 앞바퀴 각도의 3배(카트처럼 바로 반응하는 핸들)이고, 그려진 핸들도 같은 각도로 돈다.
// 자료 출처: 외부 자료 없음. 도로 모양과 그림은 직접 그렸다. 실행 중에 내려받거나 보내는 것도 없다.
//    움직임은 널리 알려진 자전거 모형(앞바퀴 각도와 바퀴 사이 거리로 도는 반지름을 구하는 식)으로 계산한다.
(function () {
  'use strict';
  const C = { blue: '#2D62D3', yellow: '#FFC21F', ink: '#14161A', paper: '#F7F3EA', sky: '#DDE7FB', dark: '#3C3F47', stone: '#6A6E77', line: '#D6CFBE', white: '#FFFFFF' };
  const FONT = '"Pretendard Variable", Pretendard, -apple-system, BlinkMacSystemFont, "Apple SD Gothic Neo", "Malgun Gothic", sans-serif';
  const TAU = Math.PI * 2, DEG = 180 / Math.PI;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const lerp = (a, b, t) => a + (b - a) * t;

  /* [시뮬 시작] 화면과 상관없는 계산만 모은 곳. 도로 그림판은 416×224칸이다. */
  const HALF = 25, CONE_R = 5, MAX_CONES = 3;                 // 도로 반폭, 고깔 반지름
  const LEN = 24, WID = 13, BASE = 15, TAIL = 4.5;            // 자동차 길이·폭, 앞뒤 바퀴 사이, 뒷바퀴 뒤로 나온 길이
  const NOSE = LEN - TAIL, METER = 4.5 / LEN;
  const RAYS = [-58, -28, -12, 0, 12, 28, 58].map(a => a / DEG), RANGE = 92;
  const VMAX = 74, ACC = 46, BRAKE = 130, STEER = 0.62, SLEW = 4.2;
  const KNOTS = [[36, 84], [61, 30], [126, 44], [186, 42], [241, 68], [297, 42], [358, 25], [393, 74], [362, 118], [387, 167], [331, 206], [264, 166], [199, 190], [126, 187], [59, 206], [30, 147]];

  // 매듭을 부드러운 닫힌 곡선(3차 B-스플라인)으로 잇고 같은 간격으로 다시 찍는다.
  const road = (function () {
    const raw = [], n = KNOTS.length;
    for (let i = 0; i < n; i++) for (let j = 0; j < 40; j++) {
      const t = j / 40, p = [0, 1, 2, 3].map(q => KNOTS[(i + q) % n]), b = [Math.pow(1 - t, 3) / 6, (3 * t * t * t - 6 * t * t + 4) / 6, (-3 * t * t * t + 3 * t * t + 3 * t + 1) / 6, t * t * t / 6];
      raw.push([0, 1].map(a => b.reduce((s, w, q) => s + w * p[q][a], 0)));
    }
    const cum = [0]; for (let i = 1; i <= raw.length; i++) { const a = raw[i - 1], b = raw[i % raw.length]; cum.push(cum[i - 1] + Math.hypot(b[0] - a[0], b[1] - a[1])); }
    const len = cum[raw.length], N = Math.round(len / 4), pts = [], left = [], right = [];
    for (let i = 0, k = 0; i < N; i++) { const s = i / N * len; while (cum[k + 1] < s) k++; const a = raw[k], b = raw[(k + 1) % raw.length], t = (s - cum[k]) / (cum[k + 1] - cum[k]); pts.push([lerp(a[0], b[0], t), lerp(a[1], b[1], t)]); }
    const nor = pts.map((_, i) => { const a = pts[(i + N - 1) % N], b = pts[(i + 1) % N], l = Math.hypot(b[0] - a[0], b[1] - a[1]); return [-(b[1] - a[1]) / l, (b[0] - a[0]) / l]; }); // 진행 방향의 오른쪽
    pts.forEach((p, i) => { right.push([p[0] + nor[i][0] * HALF, p[1] + nor[i][1] * HALF]); left.push([p[0] - nor[i][0] * HALF, p[1] - nor[i][1] * HALF]); });
    const seg = []; for (const e of [left, right]) for (let i = 0; i < N; i++) { const a = e[i], b = e[(i + 1) % N]; seg.push(a[0], a[1], b[0] - a[0], b[1] - a[1]); }
    return { pts, nor, left, right, seg: Float64Array.from(seg), N, len, gap: len / N };
  })();
  function locate(x, y) { // 가장 가까운 도로 가운데 점: 몇 번째 점인지, 오른쪽으로 얼마나 벗어났는지
    let i = 0, best = Infinity;
    for (let q = 0; q < road.N; q++) { const p = road.pts[q], d = (p[0] - x) * (p[0] - x) + (p[1] - y) * (p[1] - y); if (d < best) { best = d; i = q; } }
    const p = road.pts[i], n = road.nor[i];
    return { i, d: (x - p[0]) * n[0] + (y - p[1]) * n[1], far: Math.sqrt(best) };
  }

  function makeSim(rand) {
    const at = i => { const p = road.pts[i], q = road.pts[(i + 1) % road.N]; return Math.atan2(q[1] - p[1], q[0] - p[0]); };
    const car = { x: 0, y: 0, th: 0, v: 0, steer: 0 }; // x,y는 뒷바퀴 축의 가운데
    const s = { car, cones: [], hits: RAYS.map(() => ({ d: RANGE, x: 0, y: 0, on: false })), memory: [], t: 0, avoided: 0, laps: 0, reversals: 0, rescues: 0, bumps: 0, want: 0, goal: 0, free: 80, back: 0 };
    let trail = [], tries = 0, lastBack = -99, stuck = 0, think = 0, bias = 0, prog = 0, lastI = 0, nextAuto = 3.5, serial = 0, lastTouch = -99;

    function reset(i) { const p = road.pts[i]; car.x = p[0]; car.y = p[1]; car.th = at(i); car.v = 30; car.steer = 0; trail = []; s.memory.length = 0; lastI = i; prog = 0; sense(); }

    /* 거리 재기: 한 방향으로 쏜 선이 처음 닿는 곳까지의 거리 */
    function cast(ox, oy, a, range) {
      const dx = Math.cos(a), dy = Math.sin(a), g = road.seg; let best = range;
      for (let i = 0; i < g.length; i += 4) {
        const den = dx * g[i + 3] - dy * g[i + 2]; if (den === 0) continue;
        const px = g[i] - ox, py = g[i + 1] - oy, t = (px * g[i + 3] - py * g[i + 2]) / den; if (t < 0 || t >= best) continue;
        const u = (px * dy - py * dx) / den; if (u >= 0 && u <= 1) best = t;
      }
      for (const c of s.cones) {
        if (c.gone) continue;
        const px = c.x - ox, py = c.y - oy, m = px * dx + py * dy, q = px * px + py * py - m * m; if (m < 0 || q > CONE_R * CONE_R) continue;
        const t = Math.max(0, m - Math.sqrt(CONE_R * CONE_R - q)); if (t < best) best = t;
      }
      return best;
    }
    function sense() {
      const ox = car.x + Math.cos(car.th) * NOSE, oy = car.y + Math.sin(car.th) * NOSE;
      RAYS.forEach((a, i) => {
        const h = s.hits[i], d = cast(ox, oy, car.th + a, RANGE);
        h.d = d; h.on = d < RANGE - 0.01; h.x = ox + Math.cos(car.th + a) * d; h.y = oy + Math.sin(car.th + a) * d;
        if (h.on && (h.mx === undefined || Math.hypot(h.x - h.mx, h.y - h.my) > 2 || s.t - h.mt > 0.5)) { s.memory.push({ x: h.x, y: h.y, t: s.t }); h.mx = h.x; h.my = h.y; h.mt = s.t; }
      });
      const keep = s.t - lastBack < 4 ? 4 : 1.5; // 방금 본 점은 1.5초만 기억한다. 물러났다 다시 갈 때는 조금 더.
      let n = 0; for (const m of s.memory) if (s.t - m.t < keep) s.memory[n++] = m; s.memory.length = n;
    }

    /* 핸들 정하기: 여러 각도로 미리 굴려 보고 점수를 매긴다. 센서가 닿았던 점만 쓴다. */
    const K = 23;
    function decide() {
      const M = s.memory, n = M.length, mx = new Float64Array(n), my = new Float64Array(n), ct = Math.cos(car.th), st = Math.sin(car.th);
      for (let i = 0; i < n; i++) { const x = M[i].x - car.x, y = M[i].y - car.y; mx[i] = x * ct + y * st; my[i] = y * ct - x * st; } // 자동차를 가운데 둔 자리
      let top = -Infinity, pick = 0, free = 0, tight = 9;
      for (let k = 0; k < K; k++) {
        const want = (k / (K - 1) * 2 - 1) * STEER; let x = 0, y = 0, th = 0, de = car.steer, run = 80, pain = 0, low = 9;
        for (let q = 1; q <= 16; q++) {
          const lim = SLEW * 5 / Math.max(18, car.v); de += clamp(want - de, -lim, lim);
          const turn = Math.tan(de) / BASE * 5; x += Math.cos(th + turn / 2) * 5; y += Math.sin(th + turn / 2) * 5; th += turn;
          const c = Math.cos(th), e = Math.sin(th); let near = 400;
          for (const o of [0, 8, 16]) { const px = x + c * o, py = y + e * o; for (let i = 0; i < n; i++) { const a = mx[i] - px, b = my[i] - py, d = a * a + b * b; if (d < near) near = d; } }
          const room = Math.sqrt(near) - 7.4;
          if (room < low && q < 8) low = room;
          if (room < 0.6) { run = (q - 1) * 5; break; }
          if (room < 9) pain += (9 - room) * (9 - room) * (1.15 - q / 16) * 0.035;
        }
        const score = run - pain * 2 - Math.abs(want) * 7 - Math.abs(want - s.want) * 9 - bias * want * 14;
        if (score > top) { top = score; pick = want; free = run; tight = low; }
      }
      s.want = pick; s.free = free;
      // 속도 정하기: 멈출 수 있는 만큼만, 많이 꺾을수록·좁을수록 천천히
      const stop = Math.sqrt(Math.max(0, 2 * 62 * (free - 9))), bend = Math.sqrt(84 / Math.max(0.004, Math.abs(Math.tan(pick) / BASE)));
      s.goal = Math.min(VMAX, stop, Math.max(24, bend), 30 + Math.max(0, tight) * 9);
    }

    /* 고깔 놓기: 누른 곳에서 가장 가까우면서, 옆으로 자동차가 지나갈 틈이 남는 자리를 찾는다. */
    function spot(x, y) {
      const p = locate(x, y), side0 = p.d < 0 ? -1 : 1; let best = null, cost = Infinity;
      const c = Math.cos(car.th), e = Math.sin(car.th), ahead = NOSE + Math.max(0, car.v) * Math.max(0, car.v) / (2 * BRAKE) + 16;
      const here = locate(car.x + c * 7.5, car.y + e * 7.5), others = s.cones.filter(o => !o.gone), full = others.length >= MAX_CONES ? others.slice(1) : others;
      for (let q = -34; q <= 34; q++) for (const side of [side0, -side0]) {
        const i = (p.i + q + road.N) % road.N, d = side * clamp(side * p.d, 6, HALF - CONE_R - 1), w = Math.pow(q * road.gap, 2) + (d - p.d) * (d - p.d);
        if (w >= cost) continue;
        const X = road.pts[i][0] + road.nor[i][0] * d, Y = road.pts[i][1] + road.nor[i][1] * d;
        const lx = (X - car.x) * c + (Y - car.y) * e, ly = Math.abs((Y - car.y) * c - (X - car.x) * e);
        let run = i - here.i; if (run > road.N / 2) run -= road.N; if (run < -road.N / 2) run += road.N; run *= road.gap;
        if ((lx > -24 && lx < ahead && ly < 16 + Math.max(0, lx) * 0.25) || (run > -24 && run < ahead - 7 && Math.abs(d - here.d) < 19)) continue;                // 달리는 차 바로 앞에는 놓지 않는다
        let ok = true;
        for (const o of full) { let g = Math.abs(o.i - i); g = Math.min(g, road.N - g) * road.gap; if (g < 72 && (o.d * d < 0 || Math.hypot(o.x - X, o.y - Y) < 13)) { ok = false; break; } }
        if (ok) { cost = w; best = { x: X, y: Y, i, d }; }
      }
      return best;
    }
    function place(x, y, auto) {
      const b = spot(x, y); if (!b) return null;
      const live = s.cones.filter(c => !c.gone); if (live.length >= MAX_CONES) live[0].gone = s.t;
      const c = Object.assign(b, { fx: x, fy: y, born: s.t, auto: !!auto, id: ++serial, gone: 0, near: false });
      s.cones.push(c); if (!auto) lastTouch = s.t; return c;
    }

    // 범퍼: 차체 네모가 도로 끝이나 고깔에 0.4칸 안으로 다가가면 0보다 커진다
    function press(x, y, th) {
      const c = Math.cos(th), e = Math.sin(th); let m = -9;
      for (const lx of [-TAIL, NOSE]) for (const ly of [-WID / 2, WID / 2]) m = Math.max(m, Math.abs(locate(x + c * lx - e * ly, y + e * lx + c * ly).d) - HALF + 0.4);
      for (const o of s.cones) {
        if (o.gone) continue; const lx = (o.x - x) * c + (o.y - y) * e, ly = Math.abs((o.y - y) * c - (o.x - x) * e);
        m = Math.max(m, CONE_R + 0.4 - Math.hypot(Math.max(-TAIL - lx, 0, lx - NOSE), Math.max(0, ly - WID / 2)));
      }
      return m;
    }

    function step(dt) {
      s.t += dt; think -= dt;
      if (think <= 0) { think += 1 / 60; sense(); if (!s.back) decide(); }
      if (s.back) { // 왔던 길을 그대로 거슬러 물러난다
        const p = trail[trail.length - 1], ct = Math.cos(car.th), st = Math.sin(car.th), rear = Math.min(...[-6, 0, 6].map(o => cast(car.x - ct * TAIL - st * o, car.y - st * TAIL + ct * o, car.th + Math.PI, 40)));
        s.goal = -26; s.want = p ? p.steer : 0; s.back -= Math.abs(car.v) * dt;
        if (!p || s.back <= 0 || rear < 5) { s.back = 0; s.goal = 0; stuck = 0; lastBack = s.t; }
      } else if (Math.abs(car.v) < 4 && s.goal < 6) {
        stuck += dt;
        if (stuck > 0.35) {
          stuck = 0; tries = s.t - lastBack < 6 ? tries + 1 : 1; s.reversals++;
          s.back = 22 + tries * 8; bias = tries > 1 ? (tries % 2 ? 1 : -1) : 0; lastBack = s.t;
          if (tries > 5) { // 그래도 못 빠져나오면 가장 가까운 고깔을 치운다
            let c = null, far = Infinity; for (const o of s.cones) { const d = Math.hypot(o.x - car.x, o.y - car.y); if (!o.gone && d < far) { far = d; c = o; } }
            if (c) c.gone = s.t; s.memory.length = 0; tries = 0; s.rescues++;
          }
        }
      } else stuck = 0;
      if (bias && s.t - lastBack > 2) bias = 0;

      car.steer += clamp(s.want - car.steer, -SLEW * dt, SLEW * dt);
      car.v += clamp(s.goal - car.v, -BRAKE * dt, ACC * dt * (s.back ? 2 : 1));
      const turn = car.v * Math.tan(car.steer) / BASE * dt, nx = car.x + Math.cos(car.th + turn / 2) * car.v * dt, ny = car.y + Math.sin(car.th + turn / 2) * car.v * dt;
      const now = press(car.x, car.y, car.th), then = press(nx, ny, car.th + turn);
      if (then > 0 && then > now) { // 범퍼가 닿기 직전이면 선다. 앞이면 물러나고, 뒤면 다시 앞으로 간다.
        if (s.back) { s.back = 0; s.goal = 0; lastBack = s.t; } else { s.goal = 0; stuck = 1; }
        car.v = 0; s.bumps++;
      } else { car.x = nx; car.y = ny; car.th += turn; }
      const e = trail[trail.length - 1];
      if (s.back) { if (e && (car.x - e.x) * Math.cos(e.th) + (car.y - e.y) * Math.sin(e.th) < 0) trail.pop(); }
      else if (!e || Math.hypot(car.x - e.x, car.y - e.y) > 1) { trail.push({ x: car.x, y: car.y, th: car.th, steer: car.steer }); if (trail.length > 120) trail.shift(); }

      // 아래는 심판이 하는 일이다. 자동차의 판단에는 쓰지 않는다: 바퀴 수, 피한 고깔 수, 고깔 치우기
      const mid = locate(car.x + Math.cos(car.th) * 7.5, car.y + Math.sin(car.th) * 7.5); let g = mid.i - lastI; if (g > road.N / 2) g -= road.N; if (g < -road.N / 2) g += road.N;
      prog += g; lastI = mid.i; s.prog = prog; s.laps = Math.floor(prog / road.N);
      for (const c of s.cones) {
        if (c.gone) continue;
        let a = mid.i - c.i; if (a > road.N / 2) a -= road.N; if (a < -road.N / 2) a += road.N; a *= road.gap;
        if (a > -40 && a < 0) c.near = true;
        if (c.near && a > 22 && a < 60) { c.near = false; c.passed = s.t; s.avoided++; }
        if (c.auto && c.passed && s.t - c.passed > 4) c.gone = s.t;
      }
      if (s.cones.length && s.cones[0].gone && s.t - s.cones[0].gone > 0.4) s.cones.shift();
      if (s.t > nextAuto) { // 저절로 보여 주는 장면: 놓인 고깔이 없으면 앞길에 하나 놓는다
        nextAuto = s.t + 1;
        if (!s.cones.length && s.t - lastTouch > 6) { const i = (mid.i + Math.round((112 + rand() * 30) / road.gap)) % road.N, d = (rand() < 0.5 ? -1 : 1) * (6 + rand() * 7); place(road.pts[i][0] + road.nor[i][0] * d, road.pts[i][1] + road.nor[i][1] * d, true); nextAuto = s.t + 6 + rand() * 3; }
      }
    }
    return Object.assign(s, { reset, step, place, spot, sense, decide });
  }
  /* [시뮬 끝] */
  // 그림 자리(도로 그림판 칸): 출발선, 시작 위치, 안쪽 글자, 센서 색 설명
  const START = 40, OPEN = 60, SAY = [75, 89], HINT = [75, 121], KEY = [250, 92];

  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const STEP = 1 / 120;

  function mount(cv) {
    const ctx = cv.getContext('2d');
    if (!ctx) return;
    const sim = makeSim(Math.random), ground = document.createElement('canvas');
    let W = 0, H = 0, k = 1, dpr = 1, P = null; // k: 도로 그림판 한 칸이 몇 픽셀인지, P: 계기판 자리
    let visible = !('IntersectionObserver' in window), running = false, last = 0, bank = 0;
    let touched = false, ghost = null, say = ['', ''], sayT = 0, bars = RAYS.map(() => 0), kmh = 0, wheel = 0, shownKmh = 0, shownDeg = 0, numT = 0, meters = RAYS.map(() => 0);

    /* ── 도우미 ── */
    const font = (size, weight) => `${weight} ${size}px ${FONT}`;
    function text(g, s, x, y, size, weight, color, align) { g.font = font(size, weight); g.fillStyle = color; g.textAlign = align || 'left'; g.textBaseline = 'alphabetic'; g.fillText(s, x, y); return g.measureText(s).width; }
    function box(g, x, y, w, h, r) { r = Math.min(r, w / 2, h / 2); g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
    const loop = (g, pts) => { g.beginPath(); pts.forEach((p, i) => i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])); g.closePath(); };

    /* ── 안 움직이는 그림(땅·도로·계기판 바탕)은 한 번만 그려 둔다 ── */
    function paintGround() {
      ground.width = cv.width; ground.height = cv.height;
      const g = ground.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0);
      g.fillStyle = C.paper; g.fillRect(0, 0, W, H);
      g.save(); g.scale(k, k);
      g.lineJoin = 'round';
      // 도로: 가장자리 턱(줄색) → 먹색 길 → 가운데 노랑 점선
      loop(g, road.pts); g.strokeStyle = C.line; g.lineWidth = HALF * 2 + 7; g.stroke();
      g.strokeStyle = C.ink; g.lineWidth = HALF * 2; g.stroke();
      const n = Math.round(road.len / 20), dash = road.len / n;
      g.strokeStyle = C.yellow; g.lineWidth = 2.2; g.setLineDash([dash * 0.5, dash * 0.5]); g.stroke(); g.setLineDash([]);
      // 출발선: 흰 네모 두 줄
      const q = START, p = road.pts[q], a = Math.atan2(road.nor[q][1], road.nor[q][0]);
      g.save(); g.translate(p[0], p[1]); g.rotate(a); g.fillStyle = C.ink; g.fillRect(-HALF + 1, -5, HALF * 2 - 2, 10); g.fillStyle = C.white;
      for (let i = 0; i < 12; i++) g.fillRect(-24 + i * 4, i % 2 ? -4 : 0, 4, 4);
      g.restore();
      g.restore();
      // 센서 색 설명: 도로색 칩 안에 선과 점
      [['가까움', C.yellow], ['멂', C.blue]].forEach(([word, color], i) => {
        const f = Math.max(11, 11.5 * k), h = f * 1.15, w = f * 2.1, x = KEY[0] * k, y = KEY[1] * k + i * f * 1.65;
        g.fillStyle = C.ink; box(g, x, y, w, h, h / 2); g.fill();
        g.strokeStyle = g.fillStyle = color; g.lineWidth = 2; g.beginPath(); g.moveTo(x + h * 0.5, y + h / 2); g.lineTo(x + w - h * 0.6, y + h / 2); g.stroke();
        g.beginPath(); g.arc(x + w - h * 0.55, y + h / 2, h * 0.22, 0, TAU); g.fill();
        text(g, word, x + w + f * 0.45, y + h * 0.84, f, 700, C.dark);
      });
      // 계기판 바탕과 바뀌지 않는 글자
      g.fillStyle = C.ink; box(g, P.x, P.y, P.w, P.h, P.r); g.fill();
      const soft = C.line;
      text(g, '속도', P.left, P.label, P.small, 700, soft);
      text(g, P.roomy ? '앞까지 거리' : '거리', P.mid, P.label, P.small, 700, soft); if (P.roomy) text(g, 'm', P.barX + P.pitch * 7 - (P.pitch - P.barW), P.label, P.small, 700, soft, 'right');
      text(g, '핸들', P.wordX, P.label, P.small, 700, soft);
      g.fillStyle = C.dark; for (let i = 0; i < 7; i++) { box(g, P.barX + P.pitch * i, P.barY, P.barW, P.barH, 2.5); g.fill(); }
      g.fillRect(P.line1, P.y + P.h * 0.2, 1, P.h * 0.6); g.fillRect(P.line2, P.y + P.h * 0.2, 1, P.h * 0.6);
    }
    function resize() {
      const r = cv.getBoundingClientRect(); if (!r.width || !r.height) return false;
      dpr = Math.min(2, window.devicePixelRatio || 1); W = r.width; H = r.height; k = W / 416;
      cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
      const u = v => v * k, roomy = W > 330, small = Math.max(11, u(11.5)), x = u(8), y = u(228), w = W - x * 2, h = H - y - x;
      const pitch = roomy ? u(23) : u(20), barW = roomy ? u(16) : u(14);
      P = { x, y, w, h, r: u(12), roomy, small, left: x + u(14), label: y + u(8) + small * 0.86, pitch, barW };
      P.line1 = x + u(roomy ? 104 : 106); P.mid = P.barX = P.line1 + u(13); P.line2 = P.barX + pitch * 7 + u(8);
      P.barY = P.label + (roomy ? small * 0.86 + u(9) : u(7)); P.barH = y + h - u(10) - P.barY;
      P.base = y + h - u(12); P.big = Math.max(20, u(34)); P.unit = Math.max(11, u(12));
      P.wheelR = u(roomy ? 19 : 17); P.wheelX = P.line2 + u(10) + P.wheelR; P.wheelY = y + h / 2; P.wordX = P.wheelX + P.wheelR + u(8); P.num = Math.max(12, u(17));
      paintGround(); return true;
    }

    /* ── 도로 위 ── */
    const near = d => d < 38; // 가까움의 기준: 약 7m
    function sensors() {
      const now = sim.t, ox = sim.car.x + Math.cos(sim.car.th) * NOSE, oy = sim.car.y + Math.sin(sim.car.th) * NOSE;
      for (const fade of [0.45, 0.9]) { // 방금 닿았던 점들
        ctx.fillStyle = C.sky; ctx.globalAlpha = fade; ctx.beginPath();
        for (const m of sim.memory) { const a = now - m.t; if (a < 1.5 && (a > 0.7) === (fade < 0.5)) { ctx.moveTo(m.x + 1.4, m.y); ctx.arc(m.x, m.y, 1.4, 0, TAU); } }
        ctx.fill();
      }
      ctx.globalAlpha = 1; ctx.lineCap = 'round';
      for (const hot of [false, true]) {
        ctx.strokeStyle = ctx.fillStyle = hot ? C.yellow : C.blue; ctx.lineWidth = 2.2; ctx.beginPath();
        for (const h of sim.hits) if (near(h.d) === hot) { ctx.moveTo(ox, oy); ctx.lineTo(h.x, h.y); } ctx.stroke();
        for (const h of sim.hits) if (h.on && near(h.d) === hot) { ctx.fillStyle = C.white; ctx.beginPath(); ctx.arc(h.x, h.y, 3.6, 0, TAU); ctx.fill(); ctx.fillStyle = hot ? C.yellow : C.blue; ctx.beginPath(); ctx.arc(h.x, h.y, 2.5, 0, TAU); ctx.fill(); }
      }
      ctx.lineCap = 'butt';
    }
    function drawCar() {
      const c = sim.car, slowing = sim.goal < c.v - 6 || sim.back; ctx.save(); ctx.translate(c.x, c.y); ctx.rotate(c.th);
      ctx.fillStyle = C.stone; // 바퀴: 앞바퀴는 실제 각도만큼 돈다
      for (const y of [-6.6, 6.6]) { ctx.fillRect(-3, y - 1.4, 6, 2.8); ctx.save(); ctx.translate(BASE, y); ctx.rotate(c.steer); ctx.fillRect(-3, -1.4, 6, 2.8); ctx.restore(); }
      ctx.fillStyle = C.white; box(ctx, -TAIL - 1, -WID / 2 - 1, LEN + 2, WID + 2, 5); ctx.fill();
      ctx.fillStyle = C.blue; box(ctx, -TAIL, -WID / 2, LEN, WID, 4.2); ctx.fill();
      ctx.fillStyle = C.ink; box(ctx, 9.4, -4.9, 4.2, 9.8, 1.6); ctx.fill(); box(ctx, -1.8, -4.4, 2.6, 8.8, 1.2); ctx.fill();
      ctx.fillStyle = C.sky; box(ctx, 1.6, -4.6, 7, 9.2, 1.8); ctx.fill();
      ctx.fillStyle = C.yellow; ctx.fillRect(NOSE - 1.9, -5.2, 1.9, 2.7); ctx.fillRect(NOSE - 1.9, 2.5, 1.9, 2.7);
      if (slowing) { ctx.fillStyle = C.yellow; ctx.fillRect(-TAIL, -5.4, 1.6, 3.4); ctx.fillRect(-TAIL, 2, 1.6, 3.4); }
      ctx.beginPath(); ctx.arc(5.1, 0, 2.1, 0, TAU); ctx.fillStyle = C.yellow; ctx.fill();
      ctx.restore();
    }
    // 고깔: 밑판 + 노랑·흰 줄무늬. (x, y)는 밑판 가운데
    function cone(g, x, y, size, alpha) {
      g.save(); g.globalAlpha *= alpha; g.translate(x, y); g.scale(size, size);
      const half = t => lerp(1.3, 5.2, t), top = -10.5, h = 11.5; // t: 0 꼭대기 → 1 아래
      const band = (a, b, color) => { g.fillStyle = color; g.beginPath(); g.moveTo(-half(a), top + h * a); g.lineTo(half(a), top + h * a); g.lineTo(half(b), top + h * b); g.lineTo(-half(b), top + h * b); g.closePath(); g.fill(); };
      g.fillStyle = C.stone; box(g, -7.4, -0.4, 14.8, 5, 2); g.fill(); g.fillStyle = C.yellow; box(g, -7.4, -1.4, 14.8, 4.6, 2); g.fill();
      g.strokeStyle = C.ink; g.lineWidth = 0.9; g.beginPath(); g.moveTo(-half(1), top + h); g.lineTo(half(1), top + h); g.stroke();
      band(0, 1, C.yellow); band(0.26, 0.48, C.white); band(0.7, 0.9, C.white);
      g.restore();
    }
    function cones(front) { // 자동차보다 위쪽(먼 쪽) 고깔을 먼저, 아래쪽 고깔을 나중에
      const cy = sim.car.y + Math.sin(sim.car.th) * 7.5;
      for (const c of sim.cones) {
        if ((c.y > cy) !== front) continue;
        const a = sim.t - c.born, inn = clamp(a / 0.28, 0, 1), out = c.gone ? 1 - clamp((sim.t - c.gone) / 0.35, 0, 1) : 1, e = 1 - Math.pow(1 - inn, 3);
        if (!reduce && a < 0.7) { ctx.strokeStyle = C.yellow; ctx.lineWidth = 1.6; ctx.globalAlpha = 1 - a / 0.7; ctx.beginPath(); ctx.arc(c.x, c.y, 6 + 18 * (1 - Math.pow(1 - a / 0.7, 3)), 0, TAU); ctx.stroke(); ctx.globalAlpha = 1; }
        const x = lerp(c.fx, c.x, e), y = lerp(c.fy, c.y, e) - (1 - e) * 16; // 막히는 자리였다면 옆으로 미끄러져 들어간다
        cone(ctx, reduce ? c.x : x, reduce ? c.y : y, 1.12 * out, out);
      }
    }

    /* ── 지금 무슨 생각을 하는지: 센서 값과 고른 핸들 그대로 말로 바꾼다 ── */
    function thought() {
      const d = sim.hits.map(h => h.d), front = Math.min(d[2], d[3], d[4]), L = Math.min(d[0], d[1]), R = Math.min(d[5], d[6]), deg = sim.car.steer * DEG;
      if (sim.back) return ['너무 가까워요', '뒤로 물러나기'];
      if (Math.abs(deg) > 3.5) { const right = deg > 0; return [front < 48 ? '앞이 가까워요' : (right ? L < R : R < L) ? (right ? '왼쪽이 가까워요' : '오른쪽이 가까워요') : '길이 굽었어요', right ? '오른쪽으로 돌리기' : '왼쪽으로 돌리기']; }
      if (sim.goal < sim.car.v - 4) return ['앞이 가까워요', '속도 줄이기'];
      return ['앞이 넓어요', sim.goal > sim.car.v + 6 ? '속도 올리기' : '똑바로 가기'];
    }
    function infield(dt) {
      sayT -= dt; const deg = sim.car.steer * DEG, wrong = (say[1] === '오른쪽으로 돌리기' && deg < 0) || (say[1] === '왼쪽으로 돌리기' && deg > 0) || (say[1] === '똑바로 가기' && Math.abs(deg) > 5) || (sim.back > 0) !== (say[1] === '뒤로 물러나기'); // 핸들과 어긋난 말은 바로 고친다
      if (sayT <= 0 || wrong) { const t = thought(); if (t[1] !== say[1] || t[0] !== say[0]) { say = t; sayT = 0.75; } }
      const a = Math.max(11, 11.5 * k), b = Math.max(13, 17 * k), x = SAY[0] * k, y = SAY[1] * k;
      text(ctx, say[0], x, y, a, 600, C.stone); text(ctx, say[1], x, y + b * 1.16, b, 800, C.ink);
      const s = Math.max(11, 12 * k), msg = touched ? (reduce ? '놓은 고깔 ' + sim.cones.length : '피한 고깔 ' + sim.avoided) + '개' : '눌러서 고깔 놓기', hx = HINT[0] * k, hy = HINT[1] * k;
      ctx.font = font(s, 800); const w = ctx.measureText(msg).width, ic = 0.78 * Math.max(k, 0.8), h = s * 1.95;
      if (!touched) { ctx.fillStyle = C.yellow; box(ctx, hx, hy, w + s * 1.7, h, h / 2); ctx.fill(); text(ctx, msg, hx + s * 0.85, hy + h * 0.68, s, 800, C.ink); }
      else { cone(ctx, hx + 7 * ic, hy + h * 0.66, ic, 1); text(ctx, msg, hx + 19 * ic, hy + h * 0.68, s, 800, C.ink); }
    }

    /* ── 계기판 ── */
    function dash(dt) {
      const e = dt ? 1 - Math.exp(-dt * 16) : 1;
      kmh = Math.abs(sim.car.v) * METER * 3.6; wheel = sim.car.steer * 3 * DEG;
      numT -= dt; if (numT <= 0 || !dt) { numT = 0.12; shownKmh = Math.round(kmh); shownDeg = Math.round(wheel); meters = sim.hits.map(h => Math.round(h.d * METER)); } // 숫자는 읽을 수 있게 1초에 8번만 바꾼다
      const w = text(ctx, String(shownKmh), P.left - P.big * 0.03, P.base, P.big, 800, C.white);
      text(ctx, sim.back ? '뒤로' : 'km/h', P.left + w + 4 * k, P.base, P.unit, 700, sim.back ? C.yellow : C.line);
      sim.hits.forEach((h, i) => {
        bars[i] += (h.d / RANGE - bars[i]) * e; const x = P.barX + P.pitch * i, full = P.barH * clamp(bars[i], 0.06, 1), hot = near(h.d);
        ctx.fillStyle = hot ? C.yellow : C.blue; box(ctx, x, P.barY + P.barH - full, P.barW, full, 2.5); ctx.fill();
        if (P.roomy) text(ctx, String(meters[i]), x + P.barW / 2, P.barY - 4 * k, P.small, 800, hot ? C.yellow : C.white, 'center');
      });
      const r = P.wheelR; ctx.save(); ctx.translate(P.wheelX, P.wheelY); ctx.rotate(wheel / DEG);
      ctx.strokeStyle = C.white; ctx.lineWidth = r * 0.24; ctx.beginPath(); ctx.arc(0, 0, r * 0.88, 0, TAU); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-r * 0.8, 0); ctx.lineTo(r * 0.8, 0); ctx.moveTo(0, 0); ctx.lineTo(0, r * 0.8); ctx.stroke();
      ctx.strokeStyle = C.yellow; ctx.beginPath(); ctx.arc(0, 0, r * 0.88, -Math.PI / 2 - 0.26, -Math.PI / 2 + 0.26); ctx.stroke(); // 핸들 맨 위 표시
      ctx.fillStyle = C.white; ctx.beginPath(); ctx.arc(0, 0, r * 0.3, 0, TAU); ctx.fill(); ctx.restore();
      const side = shownDeg > 1 ? '오른쪽' : shownDeg < -1 ? '왼쪽' : '가운데';
      text(ctx, side, P.wordX, P.base - P.num * (P.roomy ? 1.12 : 1.16), P.small, 700, C.white); text(ctx, Math.abs(shownDeg) + '°', P.wordX, P.base, P.num, 800, C.white);
    }
    function draw(dt) {
      ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.drawImage(ground, 0, 0); ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.save(); ctx.scale(k, k);
      if (ghost) cone(ctx, ghost.x, ghost.y, 1.12, 0.45);
      sensors(); cones(false); drawCar(); cones(true); ctx.restore();
      infield(dt); dash(dt);
    }

    /* ── 돌리기 ── */
    function frame(now) {
      if (!visible || document.hidden) { running = false; return; }
      requestAnimationFrame(frame);
      const dt = Math.min(0.05, (now - (last || now)) / 1000); last = now; bank += dt;
      while (bank >= STEP) { sim.step(STEP); bank -= STEP; }
      draw(dt);
    }
    function wake() { if (!W || reduce || running || !visible || document.hidden) return; running = true; last = 0; requestAnimationFrame(frame); }

    /* ── 만지기: 살짝 누르면 고깔, 위아래로 밀면 페이지 스크롤 ── */
    const spot = e => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) / k * W / r.width, (e.clientY - r.top) / k * H / r.height]; };
    const onRoad = (x, y) => y < 226 && locate(x, y).far < HALF + 14;
    let down = null;
    cv.style.touchAction = 'pan-y'; cv.style.webkitUserSelect = cv.style.userSelect = 'none'; cv.style.webkitTapHighlightColor = 'transparent';
    cv.addEventListener('pointerdown', e => { if (!e.button && !down) down = { id: e.pointerId, x: e.clientX, y: e.clientY }; });
    cv.addEventListener('pointermove', e => {
      if (e.pointerType !== 'mouse' || !W) return;
      const [x, y] = spot(e), ok = onRoad(x, y); cv.style.cursor = ok ? 'pointer' : 'default'; ghost = ok && !reduce ? { x, y } : null;
    });
    cv.addEventListener('pointerleave', () => { ghost = null; });
    cv.addEventListener('pointercancel', () => { down = null; });
    window.addEventListener('pointerup', e => {
      if (!down || e.pointerId !== down.id) return; const d = down; down = null;
      if (!W || e.target !== cv || Math.hypot(e.clientX - d.x, e.clientY - d.y) > 10) return;
      const [x, y] = spot(e); if (!onRoad(x, y) || !sim.place(x, y)) return;
      touched = true; ghost = null;
      if (reduce) { sim.sense(); sim.decide(); sim.cones = sim.cones.filter(c => !c.gone); sayT = 0; draw(0); }
    });

    function start() {
      const first = !W; if (!resize()) return;
      if (first) { // 고깔을 막 피하는 장면에서 시작한다
        sim.reset(OPEN); const i = (OPEN + Math.round(118 / road.gap)) % road.N; sim.place(road.pts[i][0] + road.nor[i][0] * 7, road.pts[i][1] + road.nor[i][1] * 7, true);
        for (let i = 0; i < (reduce ? 1.35 : 0.7) / STEP; i++) sim.step(STEP);
      }
      draw(0); wake();
    }
    if ('ResizeObserver' in window) new ResizeObserver(start).observe(cv); else window.addEventListener('resize', start);
    if ('IntersectionObserver' in window) new IntersectionObserver(es => { visible = es[es.length - 1].isIntersecting; wake(); }, { threshold: 0 }).observe(cv);
    document.addEventListener('visibilitychange', wake);
    if (document.fonts && document.fonts.addEventListener) document.fonts.addEventListener('loadingdone', () => { if (W) { paintGround(); if (!running) draw(0); } }); // 글꼴이 늦게 오면 다시 그린다
    start();
  }
  document.querySelectorAll('canvas[data-car-app]').forEach(mount);
})();
