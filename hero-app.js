// 지금 지구: 지금 이 순간의 낮과 밤을 점으로 그린 지구본. 첫 화면 모니터 속 「실행 화면」에서 돌아가는 수업 예시 작품이다.
//
// 하는 일
//  - 지금 시각으로 해가 머리 위에 있는 곳(위도·경도)을 계산하고, 땅의 점마다 낮(노랑)인지 밤(파랑)인지 정해 그린다.
//  - 김해의 현재 시각과 오늘 해 뜨는·지는 시각을 같은 식으로 계산한다. 녹화 영상이나 미리 정한 값은 없다.
//  - 실행 중에는 아무것도 내려받거나 보내지 않는다. 위치 권한도 쓰지 않는다(김해 좌표는 아래에 고정).
//
// 자료 출처와 이용 조건
//  - 육지 모양: Natural Earth 1:110m Land (naturalearthdata.com), 퍼블릭 도메인이라 출처 표시 없이도 자유롭게 쓸 수 있다.
//    1.5도 간격 240×120칸의 육지 여부만 남겨 아래 LAND 글자로 넣었다. 나라 경계와 이름은 들어 있지 않다.
//  - 해 위치, 해 뜸·짐: 미국 해양대기청(NOAA) Solar Calculator가 공개한 계산식(Meeus 「Astronomical Algorithms」 바탕).
//    해 뜸·짐은 한국천문연구원과 같은 기준(해 가운데가 지평선 아래 0.833도)으로 잡았다.
(function () {
  'use strict';
  const LAND = 'AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAf4AAf/wAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA//+////54AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAP//n/////gAAAeAAAAAAAPAAAAAAAAAAAAAAAAAGT/4/////+AAAPgAAAAAAAD4AAAAAAAAAAAAAADAAIfwf////+AAADAAAAAAAAAOAAAAAAAAAAAAAAA9jjnAAP///+AAAAAAAAHwAA//8AAPAAAAAAAAAAPAAOYAAD///8AAAAAAAAYAAH//wAAAAAAAAAAAAAf4zs/4AB///4AAAAAAABgDA/////wHAAAAgAEAAAZ/ws//AA///4AAAAAgABwHf/////7/+AAAAB//wPo/8+Hv4A///wAAAAf8AABH/////////+w8wH/////2w3nF4Af/+AAAAD//xj//v////////////B////////+B/A//gAAAAH//5///f///////////OH////////8P5Af4AH4AAP5+H///////////////AA////////FA+AP4ADAAA/n////////////////+AD///////8AOIAHwAAAAD/P////////////////8AD///////4APgADgAAAAH/P//////////////w/gAA/AH////4APzAAAAAAAD/D/////////////5hgAAAFAAf///8AH/gAAAAAMAOD////////////4AHAAAAYAAP////wH/gAAAAAMBsP////////////wAPAAAAAAAH////+f/8AAAAA2Ahf////////////gAPAAAAAAAT////+f/+AAAAA3D//////////////8AMAAAAAAAB/////f/+AAAAAHv///////////////AIAAAAAAAB///////yAAAAAAf//////////////9AAAAAAAAAA//////+HgAAAAH///////////////4AAAAAAAAAAf/////+AgAAAAD///////////////4AAAAAAAAAAf//////wAAAAAB///zfx/////////wAAAAAAAAAAf/////yAAAAAAB/7/gPj/////////jAAAAAAAAAAf/////gAAAAAA/wc/gHx////////8HAAAAAAAAAAf/////AAAAAAA/gGfvn4////////wEAAAAAAAAAAf////+AAAAAAA/BCY//5///////3gGAAAAAAAAAAP////8AAAAAAA/AAM//4///////hwEAAAAAAAAAAH////4AAAAAAAMfgAf/////////4wcAAAAAAAAAAH////4AAAAAAAP/gAA/////////wz4AAAAAAAAAAB////wAAAAAAAf/gAA/////////wGgAAAAAAAAAAA////AAAAAAAA//8MB/////////4EAAAAAAAAAAAA3///AAAAAAAB///f//////////4AAAAAAAAAAAAAX/4BAAAAAAAB//////z///////4AAAAAAAAAAAAAL/gBAAAAAAAH////+/5///////4AAAAAAAAAAAAAF/gBgAAAAAAP////+/4P//////wAAAAAAAAAAAAAE/gAAAAAAAAP////+f8wH/////gAAAAAAAAAAAAAAfgBAAAAAAAf/////P/4D/////IAAAAAAAAAAAAAAPgAYAAAAAAf/////v/8D/+f/4AAAAAAAAAAAAAAAPgwMAAAAAAf/////n/4A/8P+QAAAAAAAAAAAAAAAHxwBwAAAAAf/////n/wAfwH+QAAAAAAAAAAAAAAAB/gAAAAAAAf/////z/gAfgH+AMAAAAAAAAAAAAAAAT8AAAAAAAf/////z+AAfAB/AIAAAAAAAAAAAAAAAB8AAAAAAAf/////94AAPAB/gIAAAAAAAAAAAAAAAAMAAAAAAAf//////AAAOAAvgAAAAAAAAAAAAAAAAAEDwAAAAAP/////+MAAOAAHAEAAAAAAAAAAAAAAAAGH/gAAAAH//////8AAGAACAAAAAAAAAAAAAAAAAABv/wAAAAH//////4AABAAgADAAAAAAAAAAAAAAAAAP/4AAAAD//////4AABAAQABAAAAAAAAAAAAAAAAAP//gAAAA/H////wAAAACYBgAAAAAAAAAAAAAAAAAP//wAAAAAA////wAAAADYDAAAAAAAAAAAAAAAAAAP//wAAAAAA////gAAAAB4PgAAAAAAAAAAAAAAAAAf//4AAAAAA///+AAAAAA4fgQAAAAAAAAAAAAAAAA///+AAAAAA///8AAAAAAYfACAAAAAAAAAAAAAAAA////AAAAAA///4AAAAAAcfYDYAAAAAAAAAAAAAAA////8AAAAAf//4AAAAAAOCMB/AAAAAAAAAAAAAAA/////AAAAAP//wAAAAAAGAAAPiAAAAAAAAAAAAAA/////gAAAAP//wAAAAAAB4AAPwAAAAAAAAAAAAAAf////gAAAAH//wAAAAAAAMAAPYAAAAAAAAAAAAAAP////AAAAAH//4AAAAAAAAAAAMAAAAAAAAAAAAAAP///+AAAAAH//4AAAAAAAAAAAAAAAAAAAAAAAAAAH///+AAAAAH//4AAAAAAAAAHjAAAAAAAAAAAAAAAH///8AAAAAP//4MAAAAAAAAvjAAAAAAAAAAAAAAAD///8AAAAAP//4YAAAAAAAB/jgAAAAAAAAAAAAAAA///8AAAAAP//x4AAAAAAAD/7gAAAAAAAAAAAAAAAf//8AAAAAP//B4AAAAAAAH//wAAAAAAAAAAAAAAAf//4AAAAAH/+BwAAAAAAAf//4AAAAAAAAAAAAAAAf//4AAAAAH//BwAAAAAAB///8AAAAAAAAAAAAAAAf//gAAAAAH//BwAAAAAAD///+AAAAAAAAAAAAAAAf/8AAAAAAD/+BgAAAAAAD////AAAAAAAAAAAAAAAf/8AAAAAAD/8AAAAAAAAD////AAAAAAAAAAAAAAAf/8AAAAAAD/8AAAAAAAAD////AAAAAAAAAAAAAAA//4AAAAAAB/4AAAAAAAAB////AAAAAAAAAAAAAAA//wAAAAAAA/wAAAAAAAAB////AAAAAAAAAAAAAAA//gAAAAAAA/gAAAAAAAAB/h//AAAAAAAAAAAAAAA//AAAAAAAA+AAAAAAAAAB8Av+AAAAAAAAAAAAAAA/8AAAAAAAAAAAAAAAAAAAAAP8AAAAAAAAAAAAAAB/8AAAAAAAAAAAAAAAAAAAAAH8AAAAAAAAAAAAAAB/4AAAAAAAAAAAAAAAAAAAAADQAAOAAAAAAAAAAAB/gAAAAAAAAAAAAAAAAAAAAAAAAAMAAAAAAAAAAAB+AAAAAAAAAAAAAAAAAAAAAAAYAAQAAAAAAAAAAAB+AAAAAAAAAAAAAAAAAAAAAAAYAAwAAAAAAAAAAAB8AAAAAAAAAAAAAAAAAAAAAAAAADgAAAAAAAAAAAD4AAAAAAAAAAAAAAAAAAAAAAAAAHAAAAAAAAAAAAD8AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAD4AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAADwAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAADwAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAB4AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA8AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAABAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAGAAAAAAAAAAAADwAACAefH/vgAAAAAAAAAAAAAAAGAAAAAAAAAAAB//8B///////4AAAAAAAAAAAAAAA/AAAAAAAAAgP///8P////////8AAAAAAAAAAAAAB/gAAAABaf//////8//////////+AAAAAAAAAHAAA3gAAAAH////////////////////AAAAAAyH4D////gAAAAf///////////////////4AAAAB////////8AAAAD////////////////////gAAAHf///////8AAAAH/////////////////////gAABj////////wAAHg//////////////////////wAAAAD///////+Bw/gD////////////////////+AAAAB//////////APP//////////////////////AAAAA///////////////////////////////////8A/+AB////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////';
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const FONT = '"Pretendard Variable", Pretendard, -apple-system, BlinkMacSystemFont, "Apple SD Gothic Neo", "Malgun Gothic", sans-serif';
  const C = { ink: '#14161A', disc: '#1B1E24', yellow: '#FFC21F', blue: '#2D62D3' };
  const DAY = [255, 194, 31], NIGHT = [79, 127, 232]; // 밤색은 파랑 #2D62D3을 먹색 위에서 보이게 한 단계 밝힌 것
  const HOME = { lat: 35.18, lon: 128.81 }; // 김해
  const VIEW_LAT = 16;                      // 지구본을 내려다보는 위도
  const TAU = Math.PI * 2, RAD = Math.PI / 180;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const wrap = d => ((d + 180) % 360 + 360) % 360 - 180;
  const lerp = (a, b, t) => a + (b - a) * t;
  const easeOut = t => 1 - Math.pow(1 - t, 3);
  const easeInOut = t => t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;

  /* ── 해 계산 ── */
  // 세계시(ms)를 받아 해의 적위(도)와 균시차(분)를 돌려준다.
  function sunAt(ms) {
    const T = (ms / 86400000 + 2440587.5 - 2451545) / 36525;
    const L0 = 280.46646 + T * (36000.76983 + T * 0.0003032), M = 357.52911 + T * (35999.05029 - 0.0001537 * T);
    const e = 0.016708634 - T * (0.000042037 + 0.0000001267 * T), l = L0 * RAD, m = M * RAD, om = (125.04 - 1934.136 * T) * RAD;
    const c = Math.sin(m) * (1.914602 - T * (0.004817 + 0.000014 * T)) + Math.sin(2 * m) * (0.019993 - 0.000101 * T) + Math.sin(3 * m) * 0.000289;
    const lam = (L0 + c - 0.00569 - 0.00478 * Math.sin(om)) * RAD;
    const eps = (23 + (26 + (21.448 - T * (46.815 + T * (0.00059 - T * 0.001813))) / 60) / 60 + 0.00256 * Math.cos(om)) * RAD;
    const y = Math.pow(Math.tan(eps / 2), 2);
    const eot = 4 / RAD * (y * Math.sin(2 * l) - 2 * e * Math.sin(m) + 4 * e * y * Math.sin(m) * Math.cos(2 * l) - 0.5 * y * y * Math.sin(4 * l) - 1.25 * e * e * Math.sin(2 * m));
    return { dec: Math.asin(Math.sin(eps) * Math.sin(lam)) / RAD, eot };
  }
  // 해가 머리 위에 있는 곳
  function subsolar(ms) { const s = sunAt(ms), min = (ms / 60000) % 1440; return { lat: s.dec, lon: wrap(-(min + s.eot - 720) / 4) }; }
  // 한국 날짜(1970년부터 센 날 수)의 해 뜨는·지는 순간(세계시 ms). 뜨고 지는 순간의 해 위치로 한 번 더 고쳐 계산한다.
  function riseSet(day) {
    const zero = day * 86400000 - 32400000; // 한국 0시
    const at = side => {
      let ms = zero + 43200000;
      for (let i = 0; i < 3; i++) {
        const s = sunAt(ms), p = HOME.lat * RAD, d = s.dec * RAD;
        const ha = Math.acos((Math.cos(90.833 * RAD) - Math.sin(p) * Math.sin(d)) / (Math.cos(p) * Math.cos(d))) / RAD;
        ms = zero + (720 - 4 * (HOME.lon + side * ha) - s.eot + 540) * 60000;
      }
      return ms;
    };
    return { rise: at(1), set: at(-1) };
  }
  const two = n => String(n).padStart(2, '0');
  // 기기의 시간대 설정과 상관없이 늘 한국 시각으로 읽는다.
  function korea(ms) { const d = new Date(ms + 32400000); return { h: d.getUTCHours(), m: d.getUTCMinutes(), s: d.getUTCSeconds(), day: Math.floor((ms + 32400000) / 86400000) }; }
  function hm(ms) { const k = korea(ms); return two(k.h) + ':' + two(k.m); } // 한국천문연구원 표기처럼 초는 버린다

  const bits = atob(LAND);
  function isLand(lat, lon) {
    const j = clamp(Math.floor((90 - lat) / 1.5), 0, 119), i = Math.floor((lon + 180) / 1.5) % 240, n = j * 240 + i;
    return bits.charCodeAt(n >> 3) >> (7 - (n & 7)) & 1;
  }
  const unit = (lat, lon) => [Math.cos(lat * RAD) * Math.cos(lon * RAD), Math.cos(lat * RAD) * Math.sin(lon * RAD), Math.sin(lat * RAD)];

  // 색 7단계 × 흐림 4단계. 같은 색끼리 모아 한 번에 칠해야 휴대폰에서도 빠르다.
  const TONES = 7, FADES = 4, PAINT = [];
  for (let t = 0; t < TONES; t++) for (let f = 0; f < FADES; f++) {
    const u = t / (TONES - 1), a = [0.3, 0.58, 0.8, 1][f];
    PAINT.push(`rgba(${DAY.map((d, i) => Math.round(lerp(NIGHT[i], d, u))).join(',')},${a})`);
  }

  function mount(cv) {
    const ctx = cv.getContext('2d');
    if (!ctx) return;
    let W = 0, H = 0, k = 1, L = null; // L: 자리 배치
    let n = 0, px, py, pz, tone, seed;  // 육지 점
    const bins = PAINT.map(() => []);
    let sun = null, sunV = null, clock = null, today = -1, rs = null, isDay = false;
    let lon = 0, lat = VIEW_LAT, base = 0, home = 0, dir = 1;
    let mode = reduce ? 'still' : 'wait', mt = 0, from = null, idleT = 0, ringT = 0, burst = 9, hint = 1, side = 0, sideTo = 0;
    let vx = 0, vy = 0, drag = null;
    let visible = !('IntersectionObserver' in window), seen = visible, running = false, last = 0, drawn = 0, minuteTimer = 0;

    /* ── 시각 ── */
    function tick() {
      const ms = Date.now();
      clock = korea(ms);
      if (clock.day !== today) { today = clock.day; rs = riseSet(today); }
      isDay = ms >= rs.rise && ms < rs.set;
      sun = subsolar(ms); sunV = unit(sun.lat, sun.lon);
      // 보는 방향: 아시아 땅이 넉넉히 보이는 쪽(김해에서 서쪽 42도)을 좋아하되, 낮이나 밤이 너무 얇아지면 옆으로 비켜 선다.
      let t = -42, best = Infinity;
      for (let q = -60; q <= 12; q++) {
        const day = (1 + Math.sin(VIEW_LAT * RAD) * Math.sin(sun.lat * RAD) + Math.cos(VIEW_LAT * RAD) * Math.cos(sun.lat * RAD) * Math.cos((HOME.lon + q - sun.lon) * RAD)) / 2;
        const cost = Math.abs(q + 42) / 60 + Math.max(0, 0.17 - Math.min(day, 1 - day)) * 12; // day: 보이는 원판에서 낮이 차지하는 넓이
        if (cost < best) { best = cost; t = q; }
      }
      home = HOME.lon + t; dir = t < 0 ? 1 : -1;
      for (let i = 0; i < n; i++) {
        const v = px[i] * sunV[0] + py[i] * sunV[1] + pz[i] * sunV[2];
        tone[i] = Math.round(clamp((v + 0.1) / 0.2, 0, 1) * (TONES - 1));
      }
    }

    /* ── 자리 배치와 점 만들기 ── */
    function resize() {
      const r = cv.getBoundingClientRect();
      if (!r.width || !r.height) return false;
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      W = r.width; H = r.height;
      cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const wide = W / H > 1.3, oldR = L ? L.R : 0;
      k = wide ? Math.min(W / 330, H / 159) : Math.min(W / 218, H / 280);
      const ox = (W - (wide ? 330 : 218) * k) / 2, oy = (H - (wide ? 159 : 280) * k) / 2;
      const X = v => ox + v * k, Y = v => oy + v * k, F = (v, min) => Math.max(min, v * k);
      L = wide
        ? { wide, cx: X(246), cy: Y(79.5), R: 68 * k, left: X(16), right: X(148), name: Y(30), clock: Y(67), big: F(34, 22), sec: F(15, 11), rule: Y(84), row1: Y(108), row2: Y(132), word: F(12, 11), time: F(15, 12), title: F(12, 11), pillH: F(18, 15) }
        : { wide, cx: X(109), cy: Y(152), R: 82 * k, left: X(12), right: X(206), name: Y(22), clock: Y(52), big: F(30, 20), sec: F(15, 11), rule: Y(243), row1: Y(263), row2: Y(263), word: F(11, 10), time: F(14, 12), title: F(12, 10.5), pillH: F(18, 15) };
      if (!wide) { // 아주 작은 칸에서는 글자가 비율대로 줄지 않으므로 줄 사이를 따로 지킨다
        L.clock = Math.max(L.clock, L.name + L.big * 0.74 + 6);
        L.row1 = L.row2 = Math.max(L.row1, L.rule + L.time * 0.74 + 7.5);
      }
      if (Math.abs(oldR - L.R) > 0.5) sprinkle();
      return true;
    }
    // 피보나치 격자: 황금각만큼 돌려 가며 찍으면 공 위에 점이 고르게 퍼진다. 점 사이가 늘 3.3픽셀쯤 되게 개수를 정한다.
    function sprinkle() {
      const N = Math.round(4 * Math.PI * L.R * L.R / 10.9), gold = Math.PI * (3 - Math.sqrt(5));
      const a = [];
      for (let i = 0; i < N; i++) {
        const z = 1 - 2 * (i + 0.5) / N, la = Math.asin(z) / RAD, lo = wrap(i * gold / RAD);
        if (isLand(la, lo)) a.push(unit(la, lo));
      }
      n = a.length;
      px = Float32Array.from(a, v => v[0]); py = Float32Array.from(a, v => v[1]); pz = Float32Array.from(a, v => v[2]);
      tone = new Uint8Array(n); seed = Float32Array.from(a, () => Math.random());
    }

    /* ── 그리기 ── */
    function text(s, x, y, size, weight, color, align) {
      ctx.font = `${weight} ${size}px ${FONT}`; ctx.fillStyle = color; ctx.textAlign = align || 'left'; ctx.textBaseline = 'alphabetic'; ctx.fillText(s, x, y);
      return ctx.measureText(s).width;
    }
    // 숫자마다 같은 폭을 줘서 초가 바뀌어도 글자가 흔들리지 않게 한다. right면 x가 오른쪽 끝.
    function digits(s, x, y, size, weight, color, right) {
      ctx.font = `${weight} ${size}px ${FONT}`; ctx.fillStyle = color; ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
      const dw = ctx.measureText('0').width * 0.945, cw = ctx.measureText(':').width * 1.02;
      let w = 0; for (const c of s) w += c === ':' ? cw : dw;
      if (x === null) return w;
      let at = right ? x - w : x;
      for (const c of s) { const q = c === ':' ? cw : dw; ctx.fillText(c, at + q / 2, c === ':' ? y - size * 0.045 : y); at += q; }
      return w;
    }
    function pill(x, cy, h) {
      const s = isDay ? '낮' : '밤', w = h * 1.5;
      ctx.fillStyle = isDay ? C.yellow : C.blue;
      ctx.beginPath(); ctx.arc(x + h / 2, cy, h / 2, Math.PI / 2, -Math.PI / 2); ctx.arc(x + w - h / 2, cy, h / 2, -Math.PI / 2, Math.PI / 2); ctx.closePath(); ctx.fill();
      text(s, x + w / 2, cy + h * 0.225, Math.max(10, h * 0.62), 800, isDay ? C.ink : '#fff', 'center');
    }
    function words() {
      const dim = 'rgba(255,255,255,.72)', soft = 'rgba(255,255,255,.62)';
      const w = text('지금 김해', L.left, L.name, L.title, 600, dim), mid = L.name - L.title * 0.36;
      if (L.wide) pill(L.left + w + 8 * k, mid, L.pillH); else pill(L.right - L.pillH * 1.5, mid, L.pillH);
      const cw = digits(two(clock.h) + ':' + two(clock.m), L.left - L.big * 0.03, L.clock, L.big, 800, '#fff');
      if (!reduce) digits(':' + two(clock.s), L.left + cw + 1, L.clock, L.sec, 700, C.yellow);
      ctx.fillStyle = 'rgba(255,255,255,.14)'; ctx.fillRect(L.left, Math.round(L.rule), L.right - L.left, 1);
      const up = hm(rs.rise), down = hm(rs.set);
      if (L.wide) {
        const at = L.left + 42 * k;
        text('해 뜸', L.left, L.row1, L.word, 600, soft); digits(up, at, L.row1, L.time, 800, '#fff');
        text('해 짐', L.left, L.row2, L.word, 600, soft); digits(down, at, L.row2, L.time, 800, '#fff');
      } else {
        const t = digits(up, null, 0, L.time, 800, '#fff'); ctx.font = `600 ${L.word}px ${FONT}`;
        const gap = 5 * k, full = ctx.measureText('해 뜸').width, room = (L.right - L.left) / 2 - 5;
        const short = full + gap + t > room, q = short ? ctx.measureText('뜸').width : full; // 아주 좁은 칸에서는 「해」를 뺀다
        text(short ? '뜸' : '해 뜸', L.left, L.row1, L.word, 600, soft); digits(up, L.left + q + gap, L.row1, L.time, 800, '#fff');
        text(short ? '짐' : '해 짐', L.right - t - gap, L.row1, L.word, 600, soft, 'right'); digits(down, L.right, L.row1, L.time, 800, '#fff', true);
      }
    }
    function globe(show, gather) {
      const { cx, cy, R } = L, a = lon * RAD, b = lat * RAD, ca = Math.cos(a), sa = Math.sin(a), cb = Math.cos(b), sb = Math.sin(b);
      // 보는 방향으로 돌린다: x는 오른쪽(동쪽), y는 위, z는 보는 사람 쪽
      const see = v => { const q = v[0] * ca + v[1] * sa; return [v[1] * ca - v[0] * sa, v[2] * cb - q * sb, q * cb + v[2] * sb]; };
      const s = see(sunV), flat = Math.hypot(s[0], s[1]) || 1e-6;
      ctx.fillStyle = C.disc; ctx.beginPath(); ctx.arc(cx, cy, R, 0, TAU); ctx.fill();

      // 낮밤 경계: 해와 직각인 큰 원에서 앞쪽 절반
      const u = [-s[1] / flat, s[0] / flat], v = [-s[2] * u[1], s[2] * u[0], s[0] * u[1] - s[1] * u[0]], up = v[2] < 0 ? -1 : 1;
      const line = () => { for (let i = 0; i <= 48; i++) { const t = i / 48 * Math.PI, c = Math.cos(t), d = Math.sin(t) * up; ctx.lineTo(cx + R * (c * u[0] + d * v[0]), cy - R * (c * u[1] + d * v[1])); } };
      const limb = Math.atan2(-s[1], s[0]);
      ctx.globalAlpha = show;
      ctx.beginPath(); line(); ctx.arc(cx, cy, R, Math.atan2(u[1], -u[0]), Math.atan2(-u[1], u[0]), !(Math.sin(Math.atan2(u[1], -u[0]) - limb) < 0)); ctx.closePath();
      ctx.fillStyle = 'rgba(255,194,31,.075)'; ctx.fill();

      // 육지 점
      for (const q of bins) q.length = 0;
      const lift = 1 - gather;
      for (let i = 0; i < n; i++) {
        const X = px[i], Y = py[i], Z = pz[i], q = X * ca + Y * sa, z = q * cb + Z * sb;
        if (z <= 0.02) continue; // 뒷면은 그리지 않는다
        const e = R * (1 + lift * (0.15 + seed[i] * 0.75));
        bins[tone[i] * FADES + (z < 0.16 ? 0 : z < 0.38 ? 1 : z < 0.66 ? 2 : 3)].push(cx + e * (Y * ca - X * sa), cy - e * (Z * cb - q * sb));
      }
      const r = clamp(1.05 * Math.sqrt(k), 0.95, 1.25);
      for (let j = 0; j < bins.length; j++) {
        const q = bins[j]; if (!q.length) continue;
        ctx.fillStyle = PAINT[j]; ctx.beginPath();
        for (let i = 0; i < q.length; i += 2) { ctx.moveTo(q[i] + r, q[i + 1]); ctx.arc(q[i], q[i + 1], r, 0, TAU); }
        ctx.fill();
      }

      // 테두리: 낮 쪽은 노랑, 밤 쪽은 파랑
      const p0 = Math.atan2(-u[1], u[0]), p1 = Math.atan2(u[1], -u[0]), ccw = Math.sin(p0 - limb) > 0;
      ctx.lineWidth = 1.25;
      ctx.strokeStyle = 'rgba(79,127,232,.6)'; ctx.beginPath(); ctx.arc(cx, cy, R, p0, p1, !ccw); ctx.stroke();
      ctx.strokeStyle = 'rgba(255,194,31,.75)'; ctx.beginPath(); ctx.arc(cx, cy, R, p0, p1, ccw); ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,255,.6)'; ctx.lineWidth = 1; ctx.setLineDash([3, 3]); ctx.beginPath(); line(); ctx.stroke(); ctx.setLineDash([]);

      if (s[2] > 0) { // 해가 머리 위에 있는 곳
        const x = cx + R * s[0], y = cy - R * s[1], q = Math.max(0.85, k); ctx.globalAlpha = show * clamp(s[2] / 0.2, 0, 1);
        ctx.fillStyle = C.disc; ctx.beginPath(); ctx.arc(x, y, 9.5 * q, 0, TAU); ctx.fill();
        ctx.fillStyle = C.yellow; ctx.beginPath(); ctx.arc(x, y, 3.6 * q, 0, TAU); ctx.fill();
        ctx.strokeStyle = C.yellow; ctx.lineWidth = 1.4; ctx.lineCap = 'round'; ctx.beginPath();
        for (let i = 0; i < 8; i++) { const c = Math.cos(i * TAU / 8), d = Math.sin(i * TAU / 8); ctx.moveTo(x + c * 5.6 * q, y + d * 5.6 * q); ctx.lineTo(x + c * 7.6 * q, y + d * 7.6 * q); }
        ctx.stroke(); ctx.lineCap = 'butt';
      }
      ctx.globalAlpha = 1;
      return see;
    }
    function gimhae(see, show, dt) {
      const g = see(unit(HOME.lat, HOME.lon)), al = clamp(g[2] / 0.15, 0, 1) * show; if (!al) return;
      const x = L.cx + L.R * g[0], y = L.cy - L.R * g[1], q = Math.max(0.85, k);
      if (g[0] > 0.5) sideTo = 1; else if (g[0] < 0.3) sideTo = 0;
      side = reduce || !dt ? sideTo : clamp(side + Math.sign(sideTo - side) * dt / 0.35, 0, 1);
      ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.5;
      const ring = (r, o) => { if (o <= 0) return; ctx.globalAlpha = al * o; ctx.beginPath(); ctx.arc(x, y, r * q, 0, TAU); ctx.stroke(); };
      if (reduce) ring(7, 0.6);
      else { const t = (ringT % 1.6) / 1.6; if (ringT > 0) ring(3 + 10 * easeOut(t), 0.9 * (1 - t)); if (burst < 0.9) ring(3 + 24 * easeOut(burst / 0.9), 1 - burst / 0.9); }
      ctx.globalAlpha = al;
      ctx.fillStyle = C.ink; ctx.beginPath(); ctx.arc(x, y, 4 * q, 0, TAU); ctx.fill();
      ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(x, y, 2.7 * q, 0, TAU); ctx.fill();
      const size = Math.max(11, 12 * k), left = side > 0.5;
      ctx.globalAlpha = al * Math.abs(2 * side - 1);
      ctx.font = `800 ${size}px ${FONT}`; ctx.textAlign = left ? 'right' : 'left'; ctx.textBaseline = 'alphabetic'; ctx.lineJoin = 'round'; ctx.lineWidth = 4; ctx.strokeStyle = C.ink;
      const tx = x + (left ? -7.5 : 7.5) * q, ty = y + size * 0.36;
      ctx.strokeText('김해', tx, ty); ctx.fillStyle = '#fff'; ctx.fillText('김해', tx, ty); ctx.globalAlpha = 1;
    }
    // 지구 양옆의 작은 꺾쇠. 돌려 볼 수 있다는 표시이고, 한 번 돌리면 사라진다.
    function arrows(show) {
      const o = hint * show; if (o < 0.02) return;
      const push = reduce ? 0 : Math.max(0, Math.sin(idleT * 2.2)) * 1.6, h = 4 * Math.max(0.8, k), d = L.R + 6.5 * Math.max(0.8, k) + push;
      ctx.strokeStyle = `rgba(255,255,255,${0.6 * o})`; ctx.lineWidth = 1.6; ctx.lineCap = ctx.lineJoin = 'round';
      for (const m of [-1, 1]) { ctx.beginPath(); ctx.moveTo(L.cx + m * d, L.cy - h); ctx.lineTo(L.cx + m * (d + h * 0.7), L.cy); ctx.lineTo(L.cx + m * d, L.cy + h); ctx.stroke(); }
      ctx.lineCap = 'butt';
    }
    function draw(dt) {
      ctx.fillStyle = C.ink; ctx.fillRect(0, 0, W, H);
      const intro = mode === 'wait' ? 0 : mode === 'intro' ? mt : 9;
      const show = clamp(intro / 0.5, 0, 1), see = globe(show, easeOut(clamp(intro / 1.05, 0, 1)));
      arrows(clamp((intro - 1.4) / 0.6, 0, 1) * (intro === 9 && mode === 'idle' ? clamp(idleT / 0.8, 0, 1) : reduce ? 1 : 0));
      gimhae(see, clamp((intro - 0.9) / 0.4, 0, 1), dt || 0);
      words();
    }

    /* ── 움직임 ── */
    function go(m) { mode = m; mt = 0; from = { lon, lat }; }
    const sway = () => { const q = easeInOut(clamp(idleT / 4, 0, 1)); return [dir * 14 * q * Math.sin(idleT * TAU / 18), 5 * q * Math.sin(idleT * TAU / 26)]; };
    function step(dt) {
      mt += dt; ringT += mode === 'wait' || mode === 'intro' ? 0 : dt; burst += dt;
      if (drag || mode === 'fling') hint = Math.max(0, hint - (drag && !drag.moved ? 0 : dt * 3));
      base += wrap(home - base) * (1 - Math.exp(-dt * 1.5));
      if (mode === 'wait') { lon = base - 120; lat = VIEW_LAT; if (seen) mode = 'intro', mt = 0; }
      else if (mode === 'intro') { lon = base - 120 * (1 - easeOut(clamp(mt / 1.4, 0, 1))); lat = VIEW_LAT; if (mt >= 1.4) { go('idle'); idleT = 0; } }
      else if (mode === 'idle') { idleT += dt; const s = sway(); lon = base + s[0]; lat = VIEW_LAT + s[1]; }
      else if (mode === 'fling') {
        const f = Math.pow(0.92, dt * 60); lon += vx * dt; lat = clamp(lat + vy * dt, -30, 60); vx *= f; vy *= f;
        if (Math.abs(vx) + Math.abs(vy) < 2) go('rest');
      }
      else if (mode === 'focus') { const t = easeInOut(clamp(mt / 0.7, 0, 1)); lon = from.lon + wrap(HOME.lon - from.lon) * t; lat = lerp(from.lat, 24, t); if (mt >= 0.7) go('rest'); }
      else if (mode === 'rest') { if (mt >= 3) go('return'); }
      else if (mode === 'return') { const t = easeInOut(clamp(mt / 1.2, 0, 1)); lon = from.lon + wrap(base - from.lon) * t; lat = lerp(from.lat, VIEW_LAT, t); if (mt >= 1.2) { go('idle'); idleT = 0; } }
    }
    let shownSec = -1;
    function second(force) { const s = Math.floor(Date.now() / 1000); if (force || s !== shownSec) { shownSec = s; tick(); } }
    function frame(now) {
      if (!visible || document.hidden) { running = false; return; }
      requestAnimationFrame(frame);
      if (last && (mode === 'idle' || mode === 'rest') && burst > 1 && now - last < 28) return; // 느린 흔들림은 1초에 30장이면 충분하다
      const dt = Math.min(0.05, (now - (last || now)) / 1000); last = now;
      second(); step(dt); draw(dt);
    }
    function wake() {
      if (!W || !visible || document.hidden) return;
      if (reduce) return still();
      if (running) return; running = true; last = 0; requestAnimationFrame(frame);
    }
    // 움직임 줄이기: 멈춘 장면 하나. 분이 바뀔 때만 조용히 고친다.
    function still() {
      clearTimeout(minuteTimer); if (!W) return;
      second(true); if (!still.touched) { base = lon = home; lat = VIEW_LAT; } draw(0);
      if (visible && !document.hidden) minuteTimer = setTimeout(still, 60050 - Date.now() % 60000);
    }

    /* ── 만지기: 손가락은 좌우로만 돌리고 위아래는 페이지 스크롤에 맡긴다 ── */
    cv.style.touchAction = 'pan-y'; cv.style.cursor = 'grab'; cv.style.webkitUserSelect = cv.style.userSelect = 'none';
    cv.addEventListener('pointerdown', e => {
      if (e.button || drag || !W) return;
      drag = { id: e.pointerId, x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, t: e.timeStamp, moved: false, mouse: e.pointerType === 'mouse' };
      try { cv.setPointerCapture(e.pointerId); } catch (_) { /* 이미 끝난 손가락 */ }
      cv.style.cursor = 'grabbing'; vx = vy = 0;
      if (mode === 'fling' || mode === 'return' || mode === 'focus') go('hold'); // 돌고 있던 지구는 잡으면 멈춘다
    });
    cv.addEventListener('pointermove', e => {
      if (!drag || e.pointerId !== drag.id) return;
      if (!drag.moved && Math.hypot(e.clientX - drag.x0, drag.mouse ? e.clientY - drag.y0 : 0) < 4) return;
      if (!drag.moved) { drag.moved = true; if (!reduce) go('hold'); }
      const turn = 1 / (L.R * RAD), dx = -(e.clientX - drag.x) * turn, dy = drag.mouse ? (e.clientY - drag.y) * turn : 0, dt = Math.max(0.004, (e.timeStamp - drag.t) / 1000);
      lon += dx; lat = clamp(lat + dy, -30, 60);
      vx = lerp(vx, clamp(dx / dt, -400, 400), 0.4); vy = lerp(vy, clamp(dy / dt, -200, 200), 0.4);
      drag.x = e.clientX; drag.y = e.clientY; drag.t = e.timeStamp;
      if (reduce) { still.touched = true; hint = 0; draw(0); }
    });
    const drop = (e, tap) => {
      if (!drag || e.pointerId !== drag.id) return;
      const d = drag; drag = null; cv.style.cursor = 'grab';
      if (reduce) { if (tap && !d.moved) { still.touched = false; still(); } return; }
      if (mode === 'wait' || mode === 'intro') return;
      if (d.moved) { if (e.timeStamp - d.t > 90) vx = vy = 0; go('fling'); }
      else if (tap) { burst = 0; go('focus'); }
      else if (mode === 'hold') go('rest'); // 세로 스크롤로 넘어간 손가락은 그대로 둔다
    };
    cv.addEventListener('pointerup', e => drop(e, true));
    cv.addEventListener('pointercancel', e => drop(e, false));

    function start() {
      const first = !W; if (!resize()) return;
      second(true); if (first) { base = home; lon = reduce ? base : base - 120; sideTo = side = 0; }
      if (reduce) still(); else { draw(0); wake(); }
    }
    if ('ResizeObserver' in window) new ResizeObserver(start).observe(cv); else window.addEventListener('resize', start);
    if ('IntersectionObserver' in window) new IntersectionObserver(es => { const e = es[es.length - 1]; visible = e.isIntersecting; if (e.intersectionRatio >= 0.3) seen = true; wake(); }, { threshold: [0, 0.3] }).observe(cv);
    document.addEventListener('visibilitychange', wake);
    if (document.fonts && document.fonts.addEventListener) document.fonts.addEventListener('loadingdone', () => { if (W && !running) draw(0); }); // 글꼴이 늦게 오면 다시 그린다
    start();
  }
  document.querySelectorAll('canvas[data-hero-app]').forEach(mount);
})();
