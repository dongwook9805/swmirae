// 숫자 읽는 AI: 첫 화면 모니터 앞 태블릿에서 돌아가는 수업 예시 작품. data-digit-app 캔버스마다 따로 돌아간다.
// 손으로 쓴 숫자를 작은 인공신경망(입력 196칸 → 숨은 뉴런 48개 → 숫자 10개)이 읽는다.
// 계산은 모두 이 파일 안에서 그때그때 한다. 저절로 쓰는 장면도 같은 계산을 거치고, 틀리면 틀린 대로 보여 준다.
// 쓴 글씨는 저장하지도 보내지도 않는다. 실행 중에 내려받는 것도 없다.
//
// [학습 자료] E. Alpaydin, F. Alimoglu, "Pen-Based Recognition of Handwritten Digits",
//   UCI Machine Learning Repository, https://doi.org/10.24432/C5MG6K
//   이용 조건: CC BY 4.0 (https://creativecommons.org/licenses/by/4.0/), 2026-12-25 확인.
//   사람 30명이 태블릿에 쓴 숫자 7,494개를 기울기·크기·굵기를 바꿔 가며 학습했고, 아래 글씨본과 숫자가 아닌 낙서도 함께 섞었다.
//   여기에는 학습으로 얻은 가중치 숫자만 들어 있고 원래 글씨는 들어 있지 않다.
// [시험] 학습에 없던 다른 사람 14명의 글씨 3,498개로 확인한 정확도 98.3%.
(function () {
  'use strict';
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const coarse = window.matchMedia('(pointer: coarse)').matches;
  const FONT = '"Pretendard Variable", Pretendard, -apple-system, BlinkMacSystemFont, "Apple SD Gothic Neo", "Malgun Gothic", sans-serif';
  const C = { blue: '#2D62D3', yellow: '#FFC21F', ink: '#14161A', paper: '#F7F3EA', sky: '#DDE7FB', gray: '#3C3F47', stone: '#6A6E77', line: '#D6CFBE', white: '#FFFFFF' };
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const rnd = (a, b) => a + Math.random() * (b - a);

  /* ── 신경망 시작 ── */
  // w1·w2는 부호 있는 8비트 정수(-127~127), r1·r2는 뉴런마다 곱하는 배율, b1·b2는 더하는 값.
  const NET = {"w1":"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","r1":[0.001255,0.004415,0.00287,0.003718,0.008551,0.004368,0.003176,0.001908,0.003213,0.004563,0.00231,0.00478,0.005849,0.00231,0.005837,0.00511,0.003255,0.003953,0.00426,0.005377,0.00204,0.00213,0.001606,0.002311,0.00252,0.003573,0.003765,0.002311,0.001616,0.006424,0.003343,0.002607,0.00296,0.003825,0.003994,0.004765,0.007824,0.006342,0.003281,0.004114,0.002866,0.001025,0.002892,0.005623,0.005847,0.003516,0.00435,0.006153],"b1":[0.1219,0.3045,0.1726,0.1201,0.7151,0.3947,0.1768,0.06963,0.1188,0.2742,0.07489,0.3311,0.3654,0.03844,0.1735,0.3078,0.1743,0.03857,0.1758,0.2761,0.1145,0.2065,0.03193,0.1728,0.07128,0.4281,0.1591,0.1091,-0.06242,0.8192,0.2148,0.3031,0.02402,0.02379,0.3317,0.2893,0.4862,0.2726,0.2095,0.1195,0.01099,0.12,-0.1598,0.07236,0.2669,0.2232,-0.05323,0.4494],"w2":"RH+66PkQgey2KgQD6h0k3fbvDSDPD5gR+OP1GRQC0DH52+YQLebuQsQrKcC1sT3wIm5WK3RAdgkWgZMFYJiBUn+6gevVnzL+3FB/tbkFH4ETCDW0/jDogRxS+K3Tn1scLMCBJnjZKUVJcDXm5t8xCMYWJho3JYGBNHrWsoHZDtv48wD1MPiBTxoLFua3p/th88GBG4PAxAnl4RIqfxdFHvwJzujgiiDi5S694zLegSsRGy/mEBUfBgXgNC48Q6yB/JNA/bAuSteBCRMnioHKYkxsRzFbf1xvgakLDsaB60eBJsYegc8JpBSBgSkwyifZ6tVFgeDWEPcko8UVjP7Q7+bj1g6BLxMHNmRBPCteE9w4oIE1IP4q+OftFjFTlYGO/rBSi/GnNR/9l+Lkvg9CyeYNEYEQHrbvJC3e9xbsPmVAfxgpXSon6+nE2uibPv7q+SfOB4v5DYE6D68DFCni6bxO1hEMujUMy4FmgQ5i6+YTAQcxu1okJBxHtbTZPv8WgR/sKYGB8zi23QuB7B8+4ufUPv8aPSPV/JqgFCrkGo8buNn4PskNI1pONOCBBdiwAEDi5GRRnxwKsn8W/R+SgfKBDAcC1S8PKqaYGBOeIPrGUSqBx4EYB4GWDH9tfzxq","r2":[0.03896,0.01039,0.01711,0.02546,0.008561,0.01576,0.009927,0.03959,0.02662,0.01325,0.02101,0.05046,0.01318,0.03045,0.009982,0.01854,0.02241,0.01493,0.01219,0.0143,0.02148,0.01534,0.009724,0.02268,0.03129,0.01708,0.02347,0.02546,0.03315,0.01385,0.02733,0.01761,0.01079,0.007857,0.02538,0.02021,0.003809,0.02017,0.03032,0.02487,0.02137,0.02882,0.01386,0.02142,0.02144,0.0128,0.01146,0.007795],"b2":[0.2103,-0.01033,0.08552,-0.2187,0.2726,0.09825,-0.03589,-0.1903,0.03636,-0.232]};
  const HID = 48;
  const bytes = s => Int8Array.from(atob(s), c => c.charCodeAt(0));
  const w1 = bytes(NET.w1), w2 = bytes(NET.w2);
  const grid = new Float32Array(784), input = new Float32Array(196);

  // 획 좌표를 학습 자료와 같은 모양으로 다듬는다: 긴 쪽 20칸, 무게중심을 28×28칸 한가운데로, 굵기 2.4칸 → 2×2씩 평균 내 14×14.
  // 화면 그림을 줄이는 것이 아니라 좌표로 다시 그리므로 칸 크기나 글씨 굵기가 달라도 답이 같다.
  function shape(strokes) {
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9, len = 0, cx = 0, cy = 0;
    for (const s of strokes) for (let i = 0; i < s.length; i += 2) {
      x0 = Math.min(x0, s[i]); x1 = Math.max(x1, s[i]); y0 = Math.min(y0, s[i + 1]); y1 = Math.max(y1, s[i + 1]);
      if (i) { const l = Math.hypot(s[i] - s[i - 2], s[i + 1] - s[i - 1]); len += l; cx += l * (s[i] + s[i - 2]) / 2; cy += l * (s[i + 1] + s[i - 1]) / 2; }
    }
    if (len < 1e-6) return false;
    const k = 20 / Math.max(x1 - x0, y1 - y0), ox = 14 - cx / len * k, oy = 14 - cy / len * k, R = 1.7;
    grid.fill(1e6);
    for (const s of strokes) for (let i = 2; i < s.length; i += 2) {
      const ax = s[i - 2] * k + ox, ay = s[i - 1] * k + oy, dx = s[i] * k + ox - ax, dy = s[i + 1] * k + oy - ay, q = Math.max(1e-9, dx * dx + dy * dy);
      const c0 = Math.max(0, Math.floor(Math.min(ax, ax + dx) - R)), c1 = Math.min(27, Math.ceil(Math.max(ax, ax + dx) + R));
      const r0 = Math.max(0, Math.floor(Math.min(ay, ay + dy) - R)), r1 = Math.min(27, Math.ceil(Math.max(ay, ay + dy) + R));
      for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) {
        const px = c + 0.5 - ax, py = r + 0.5 - ay, t = clamp((px * dx + py * dy) / q, 0, 1), ex = px - t * dx, ey = py - t * dy, d = ex * ex + ey * ey;
        if (d < grid[r * 28 + c]) grid[r * 28 + c] = d;
      }
    }
    for (let i = 0; i < 784; i++) grid[i] = clamp(R - Math.sqrt(grid[i]), 0, 1);
    for (let r = 0; r < 14; r++) for (let c = 0; c < 14; c++) { const i = r * 56 + c * 2; input[r * 14 + c] = (grid[i] + grid[i + 1] + grid[i + 28] + grid[i + 29]) / 4; }
    return true;
  }
  // 곱하고 더하기를 두 번 쌓은 것이 신경망의 전부다. h는 뉴런이 켜진 정도, p는 숫자마다의 확률.
  function read(strokes) {
    const h = new Float32Array(HID), p = new Float32Array(10);
    if (!shape(strokes)) return { h, p };
    for (let j = 0; j < HID; j++) { let v = 0; for (let i = 0; i < 196; i++) v += w1[j * 196 + i] * input[i]; h[j] = Math.max(0, v * NET.r1[j] + NET.b1[j]); }
    let top = -1e9, sum = 0;
    for (let d = 0; d < 10; d++) { let v = NET.b2[d]; for (let j = 0; j < HID; j++) v += w2[d * HID + j] * NET.r2[j] * h[j]; p[d] = v; top = Math.max(top, v); }
    for (let d = 0; d < 10; d++) sum += p[d] = Math.exp(p[d] - top);
    for (let d = 0; d < 10; d++) p[d] /= sum;
    return { h, p };
  }
  const best = p => { let b = 0; for (let d = 1; d < 10; d++) if (p[d] > p[b]) b = d; return b; };
  // 답에 가장 크게 기여한 뉴런 n개 (켜진 정도 × 그 숫자로 가는 가중치)
  const helpers = (h, d, n) => Array.from({ length: HID }, (_, j) => [j, h[j] * w2[d * HID + j] * NET.r2[j]]).filter(a => a[1] > 0).sort((a, b) => b[1] - a[1]).slice(0, n).map(a => a[0]);
  /* ── 신경망 끝 ── */

  /* ── 글씨본 시작 ── */
  // 저절로 쓸 때 펜이 따라가는 길. 가로·세로 0~1, 세 번째 값 1은 꺾이는 곳. 쓸 때마다 기울기·크기·흔들림을 새로 준다.
  const FORMS = [[[[[0.52,0.02],[0.28,0.12],[0.14,0.45],[0.22,0.84],[0.48,0.98],[0.74,0.85],[0.85,0.5],[0.75,0.14],[0.52,0.02],[0.4,0.045]]],[[[0.5,0.02],[0.26,0.17],[0.17,0.54],[0.29,0.88],[0.52,0.98],[0.76,0.8],[0.82,0.44],[0.72,0.12],[0.5,0.02],[0.4,0.05]]]],[[[[0.5,0.02],[0.5,0.98]]],[[[0.56,0.02],[0.51,0.5],[0.48,0.98]]]],[[[[0.16,0.26],[0.28,0.07],[0.54,0.02],[0.77,0.17],[0.74,0.4],[0.5,0.66],[0.13,0.96,1],[0.86,0.95]]],[[[0.2,0.2],[0.48,0.02],[0.76,0.2],[0.64,0.5],[0.38,0.76],[0.14,0.95,1],[0.48,0.92],[0.88,0.97]]]],[[[[0.18,0.15],[0.44,0.02],[0.73,0.16],[0.67,0.38],[0.4,0.46,1],[0.71,0.54],[0.82,0.75],[0.6,0.95],[0.32,0.97],[0.12,0.84]]],[[[0.2,0.1],[0.5,0.03],[0.72,0.2],[0.6,0.41],[0.42,0.47,1],[0.68,0.52],[0.8,0.72],[0.66,0.92],[0.36,0.98],[0.14,0.88]]]],[[[[0.36,0.03],[0.26,0.32],[0.12,0.62,1],[0.88,0.6]],[[0.63,0.3],[0.61,0.98]]],[[[0.32,0.05],[0.18,0.58,1],[0.86,0.56]],[[0.66,0.08],[0.62,0.98]]]],[[[[0.28,0.05],[0.21,0.45,1],[0.5,0.37],[0.78,0.54],[0.77,0.8],[0.5,0.97],[0.16,0.88]],[[0.28,0.05],[0.8,0.04]]],[[[0.78,0.04],[0.29,0.05,1],[0.22,0.45,1],[0.5,0.37],[0.78,0.54],[0.76,0.8],[0.5,0.97],[0.18,0.9]]]],[[[[0.66,0.02],[0.36,0.25],[0.17,0.6],[0.25,0.89],[0.5,0.98],[0.76,0.84],[0.73,0.6],[0.48,0.51],[0.2,0.7]]],[[[0.56,0.02],[0.3,0.32],[0.18,0.66],[0.28,0.91],[0.52,0.98],[0.77,0.82],[0.7,0.59],[0.45,0.53],[0.21,0.72]]]],[[[[0.14,0.06],[0.85,0.05,1],[0.58,0.48],[0.42,0.98]]],[[[0.15,0.3],[0.17,0.06,1],[0.84,0.05,1],[0.62,0.48],[0.5,0.98]]]],[[[[0.67,0.08],[0.48,0.02],[0.27,0.11],[0.27,0.31],[0.5,0.47],[0.74,0.62],[0.79,0.8],[0.66,0.94],[0.48,0.98],[0.28,0.93],[0.2,0.77],[0.29,0.6],[0.52,0.46],[0.72,0.32],[0.755,0.18],[0.67,0.08],[0.57,0.035]]]],[[[[0.75,0.22],[0.5,0.03],[0.22,0.2],[0.28,0.45],[0.54,0.5],[0.76,0.24,1],[0.73,0.6],[0.64,0.98]]],[[[0.76,0.2],[0.52,0.03],[0.24,0.17],[0.26,0.43],[0.52,0.5],[0.77,0.22,1],[0.76,0.62],[0.62,0.9],[0.3,0.95]]]]];
  function curve(pts) {
    const out = [], pieces = []; let piece = [];
    for (const p of pts) { piece.push(p); if (p[2]) { pieces.push(piece); piece = [p]; } }
    if (piece.length > 1) pieces.push(piece);
    for (const q of pieces) for (let i = 0; i < q.length - 1; i++) {
      const b = q[i], c = q[i + 1], a = q[i - 1] || b, d = q[i + 2] || c;
      for (let n = 0; n < 8; n++) { const t = n / 8; for (let m = 0; m < 2; m++) out.push(0.5 * (2 * b[m] + (c[m] - a[m]) * t + (2 * a[m] - 5 * b[m] + 4 * c[m] - d[m]) * t * t + (3 * b[m] - a[m] - 3 * c[m] + d[m]) * t * t * t)); }
    }
    const e = pts[pts.length - 1]; out.push(e[0], e[1]);
    return out;
  }
  function handwrite(d) {
    const forms = FORMS[d], a = rnd(-8, 8) * Math.PI / 180, z = rnd(0.9, 1.1), cos = Math.cos(a) * z, sin = Math.sin(a) * z;
    const f = [rnd(3, 6), rnd(3, 6)], ph = [rnd(0, 6), rnd(0, 6)], sx = rnd(0.94, 1.1);
    return forms[Math.floor(Math.random() * forms.length)].map(st => {
      const s = curve(st);
      for (let i = 0; i < s.length; i += 2) {
        const x = (s[i] - 0.5) * sx + 0.014 * Math.sin(f[0] * s[i + 1] + ph[0]), y = s[i + 1] - 0.5 + 0.014 * Math.sin(f[1] * s[i] + ph[1]);
        s[i] = x * cos - y * sin; s[i + 1] = x * sin + y * cos;
      }
      return s;
    });
  }
  /* ── 글씨본 끝 ── */

  const length = s => { let l = 0; for (let i = 2; i < s.length; i += 2) l += Math.hypot(s[i] - s[i - 2], s[i + 1] - s[i - 1]); return l; };
  // 획을 앞에서부터 l만큼만 잘라 낸다 (쓰는 중인 글씨)
  function cut(s, l) {
    const out = [s[0], s[1]];
    for (let i = 2; i < s.length; i += 2) {
      const d = Math.hypot(s[i] - s[i - 2], s[i + 1] - s[i - 1]);
      if (d >= l) { const t = d ? l / d : 0; out.push(s[i - 2] + (s[i] - s[i - 2]) * t, s[i - 1] + (s[i + 1] - s[i - 1]) * t); break; }
      out.push(s[i], s[i + 1]); l -= d;
    }
    return out;
  }
  const mix = (() => { const a = [221, 231, 251], b = [45, 98, 211]; return t => `rgb(${a.map((v, i) => Math.round(v + (b[i] - v) * t)).join()})`; })();

  // 두 가지 배치. 숫자는 기준 크기(세로형 218×280, 가로형 330×159)에서의 자리.
  const TALL = { w: 218, h: 280, pad: [12, 12, 194, 136], digit: 90, nx: 19, ny: 164, dx: 12, dy: 11, nr: 3.4, tx: 12, ty: 202, td: 19.6, tw: 17.2, th: 24, tf: 12, box: [12, 236, 34], bf: 24, lx: 54, l1: 249, l2: 267, cf: 16 };
  const WIDE = { w: 330, h: 159, pad: [12, 12, 135, 135], digit: 88, nx: 163, ny: 76, dx: 10, dy: 10, nr: 3, tx: 159, ty: 121, td: 16, tw: 14, th: 25, tf: 11, box: [159, 12, 46], bf: 32, lx: 215, l1: 30, l2: 53, cf: 19 };

  function mount(cv) {
    const ctx = cv.getContext('2d');
    if (!ctx) return;
    let k = 0, ox = 0, oy = 0, L = TALL;
    let visible = !('IntersectionObserver' in window), running = false, last = 0;
    // auto: 저절로 쓰기 · user: 직접 쓰기. t는 지금 단계에서 흐른 시간(초), done은 확정한 뒤 흐른 시간(-1이면 아직).
    let mode = 'auto', t = 0, done = -1, ink = [], fade = 1, dirty = false;
    let script = null, order = [], now = { h: new Float32Array(HID), p: new Float32Array(10) }, links = [], pen = null;
    const show = { h: new Float32Array(HID), p: new Float32Array(10), lift: 0 };
    let drawing = false, touchOn = false, idle = 0, tap = null;

    function resize() {
      const r = cv.getBoundingClientRect();
      if (!r.width || !r.height) return false;
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      L = r.width / r.height > 1.3 ? WIDE : TALL;
      k = Math.min(r.width / L.w, r.height / L.h); ox = (r.width / k - L.w) / 2; oy = (r.height / k - L.h) / 2;
      cv.width = Math.round(r.width * dpr); cv.height = Math.round(r.height * dpr);
      ctx.setTransform(dpr * k, 0, 0, dpr * k, ox * k * dpr, oy * k * dpr);
      return true;
    }

    /* 저절로 쓰기 */
    const T0 = 0.3, WRITE = 1.2, LIFT = 0.12, HOLD = 2.3, CLEAR = 0.6;
    function next() {
      if (!order.length) {
        const opening = !script;
        order = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9]; for (let i = 9; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }
        if (opening) { const i = order.indexOf([2, 3, 5, 8][Math.floor(Math.random() * 4)]); order.push(order.splice(i, 1)[0]); } // 맨 처음은 모양이 뚜렷한 숫자로
      }
      const [px, py, pw, ph] = L.pad, st = handwrite(order.pop()), all = st.flat(), xs = all.filter((_, i) => !(i % 2)), ys = all.filter((_, i) => i % 2);
      const mx = (Math.min(...xs) + Math.max(...xs)) / 2, my = (Math.min(...ys) + Math.max(...ys)) / 2;
      const z = L.digit * (k < 0.85 ? 0.92 : 1), s = st.map(q => q.map((v, i) => i % 2 ? (v - my) * z + py + ph / 2 - (k < 0.85 ? 9 : 6) : (v - mx) * z + px + pw / 2)); // 작은 칸에서는 안내 글자와 겹치지 않게 조금 작고 높게
      script = { s, len: s.map(length) }; script.sum = script.len.reduce((a, b) => a + b, 0); script.pad = L.pad;
      mode = 'auto'; t = 0; done = -1; ink = []; pen = null; fade = 1; links = []; now = read([]);
    }
    function follow(time) { // time초 동안 쓴 만큼의 글씨와 펜 끝 자리
      const speed = script.sum / (WRITE - LIFT * (script.s.length - 1)); let left = time;
      ink = []; pen = null;
      for (let i = 0; i < script.s.length; i++) {
        const s = script.s[i], need = script.len[i] / speed;
        if (left < need) { const c = cut(s, left * speed); ink.push(c); pen = [c[c.length - 2], c[c.length - 1], 1]; return false; }
        ink.push(s); left -= need;
        const n = script.s[i + 1];
        if (n && left < LIFT) { const q = left / LIFT, e = s.length; pen = [s[e - 2] + (n[0] - s[e - 2]) * q, s[e - 1] + (n[1] - s[e - 1]) * q, 0.4]; return false; }
        left -= LIFT;
      }
      return true;
    }
    function settle() { done = 0; pen = null; now = enough() ? read(ink) : read([]); links = now.p[best(now.p)] >= 0.5 ? helpers(now.h, best(now.p), 6) : []; }

    /* 직접 쓰기 */
    const enough = () => ink.reduce((a, s) => a + length(s), 0) * k >= 12;
    function clear() { ink = []; fade = 1; done = -1; links = []; pen = null; now = read([]); }
    function setTouch(on) { touchOn = on; cv.style.touchAction = on ? 'none' : 'pan-y'; idle = 0; }
    function at(e) { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) / k - ox, (e.clientY - r.top) / k - oy]; }
    function inPad(x, y) { const [a, b, w, h] = L.pad; return x >= a && x <= a + w && y >= b && y <= b + h; }
    function begin(e, x, y) {
      if (mode !== 'user' || done >= 0) { mode = 'user'; clear(); }
      drawing = true; t = 0; idle = 0; ink.push([x, y]); pen = [x, y, 1];
      try { cv.setPointerCapture(e.pointerId); } catch (_) { /* 이미 뗀 손가락 */ }
      wake();
    }
    cv.style.touchAction = 'pan-y'; cv.style.userSelect = cv.style.webkitUserSelect = 'none'; cv.style.webkitTouchCallout = 'none'; cv.style.webkitTapHighlightColor = 'transparent';
    cv.addEventListener('pointerdown', e => {
      if (!e.isPrimary || e.button > 0 || !k) return;
      const [x, y] = at(e); if (!inPad(x, y)) return;
      if (e.pointerType === 'touch' && !touchOn) { tap = { x: e.clientX, y: e.clientY, at: e.timeStamp }; return; } // 톡 눌렀는지 쓸어 넘기는지 먼저 본다
      e.preventDefault(); begin(e, x, y);
    });
    cv.addEventListener('pointermove', e => {
      if (!k) return;
      if (!drawing) { if (e.pointerType !== 'touch') cv.style.cursor = inPad(...at(e)) ? 'crosshair' : 'default'; return; }
      if (!e.isPrimary) return;
      const s = ink[ink.length - 1], [a, b, w, h] = L.pad, list = e.getCoalescedEvents ? e.getCoalescedEvents() : [];
      for (const m of list.length ? list : [e]) {
        const [x, y] = at(m), qx = clamp(x, a + 5, a + w - 5), qy = clamp(y, b + 5, b + h - 5), n = s.length;
        if (Math.hypot(qx - s[n - 2], qy - s[n - 1]) >= 1.2) { s.push(qx, qy); dirty = true; }
      }
      pen = [s[s.length - 2], s[s.length - 1], 1]; t = 0; idle = 0; wake();
    });
    function up(e) {
      if (tap && e.type === 'pointerup' && Math.hypot(e.clientX - tap.x, e.clientY - tap.y) < 8 && e.timeStamp - tap.at < 300) { mode = 'user'; clear(); t = 0; setTouch(true); wake(); }
      tap = null;
      if (drawing) { drawing = false; pen = null; t = 0; idle = 0; wake(); }
    }
    cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
    document.addEventListener('pointerdown', e => { if (touchOn && !(e.target === cv && inPad(...at(e)))) { setTouch(false); wake(); } });

    /* 한 걸음 */
    function update(dt) {
      t += dt;
      if (done >= 0) done += dt;
      if (mode === 'auto') {
        if (!script || script.pad !== L.pad) next();
        if (done < 0 && t > T0) { if (follow(t - T0)) settle(); else now = read(ink); }
        if (done > HOLD) { fade = clamp(1 - (done - HOLD) / (CLEAR * 0.7), 0, 1); links = []; now = read([]); }
        if (done > HOLD + CLEAR) next();
      } else {
        if (dirty) { dirty = false; if (enough()) now = read(ink); }
        if (!drawing && done < 0 && ink.length && t > 0.8) settle();
        if (touchOn && !drawing && (idle += dt) > 6) setTouch(false);
        if (!reduce) {
          if (done > 4) { fade = clamp(1 - (done - 4) / 0.4, 0, 1); links = []; now = read([]); }
          if (done > 4.6 || (!ink.length && !touchOn)) { setTouch(false); next(); }
        }
      }
      const q = reduce ? 1 : 1 - Math.pow(0.65, dt * 60);
      for (let j = 0; j < HID; j++) show.h[j] += (now.h[j] - show.h[j]) * q;
      for (let d = 0; d < 10; d++) show.p[d] += (now.p[d] - show.p[d]) * q;
      show.lift += ((done >= 0 && links.length ? 1 : 0) - show.lift) * q;
    }

    /* 그리기 */
    function text(s, x, y, size, weight, color, align) { ctx.font = `${weight} ${size}px ${FONT}`; ctx.fillStyle = color; ctx.textAlign = align || 'left'; ctx.textBaseline = 'alphabetic'; ctx.fillText(s, x, y); }
    function box(x, y, w, h, r) { ctx.beginPath(); if (ctx.roundRect) ctx.roundRect(x, y, w, h, r); else ctx.rect(x, y, w, h); }
    function strokes(list) {
      ctx.lineWidth = 9; ctx.lineCap = ctx.lineJoin = 'round'; ctx.strokeStyle = C.ink;
      for (const s of list) {
        ctx.beginPath(); ctx.moveTo(s[0], s[1]);
        for (let i = 2; i < s.length - 2; i += 2) ctx.quadraticCurveTo(s[i], s[i + 1], (s[i] + s[i + 2]) / 2, (s[i + 1] + s[i + 3]) / 2);
        const n = s.length; ctx.lineTo(s[n - 2], s[n - 1] + (n === 2 ? 0.01 : 0)); ctx.stroke();
      }
    }
    function draw() {
      const min = v => v / k; // 화면에서 v픽셀보다 작아지지 않게 할 때 쓴다
      ctx.fillStyle = C.white; ctx.fillRect(-ox, -oy, L.w + ox * 2, L.h + oy * 2);
      const [px, py, pw, ph] = L.pad, b = best(show.p), sure = show.p[b] >= 0.5, small = k < 0.85;

      // 쓰는 칸
      box(px, py, pw, ph, 8); ctx.fillStyle = C.paper; ctx.fill(); ctx.strokeStyle = touchOn ? C.blue : C.line; ctx.lineWidth = min(touchOn ? 2 : 1); ctx.stroke();
      if (touchOn) { if (!ink.length) text('숫자 하나를 써 보세요', px + pw / 2, py + 22, Math.max(12, min(11)), 700, C.blue, 'center'); }
      else if (mode === 'auto') text(coarse ? '눌러서 직접 쓰기' : '직접 써 보세요', px + pw - 8, py + ph - 8, Math.max(11, min(10)), 600, C.stone, 'right');
      ctx.save(); box(px, py, pw, ph, 8); ctx.clip(); ctx.globalAlpha = fade; strokes(ink); ctx.restore();
      if (pen) { ctx.globalAlpha = pen[2]; ctx.fillStyle = C.blue; ctx.beginPath(); ctx.arc(pen[0], pen[1], 4, 0, 7); ctx.fill();
        ctx.strokeStyle = C.blue; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.arc(pen[0], pen[1], 8.5, 0, 7); ctx.stroke(); ctx.globalAlpha = 1; }

      // 답에 크게 기여한 뉴런에서 숫자 타일로 이어지는 선
      const grow = reduce ? 1 : clamp(done / 0.25, 0, 1), spot = j => [L.nx + L.dx * Math.floor(j / 3), L.ny + L.dy * (j % 3)];
      const tx = d => L.tx + L.td * d, up3 = 3 * show.lift;
      if (links.length && done >= 0) {
        ctx.strokeStyle = C.blue; ctx.globalAlpha = 0.45; ctx.lineWidth = min(1); ctx.beginPath();
        const gx = tx(b) + L.tw / 2, gy = L.ty - up3;
        for (const j of links) { const [x, y] = spot(j); ctx.moveTo(x, y); ctx.lineTo(x + (gx - x) * grow, y + (gy - y) * grow); }
        ctx.stroke(); ctx.globalAlpha = 1;
        // 신호가 뉴런에서 숫자로 내려가는 모습
        const go = (done - 0.25) % 1.15 / 0.6;
        if (!reduce && done > 0.25 && go < 1) { ctx.fillStyle = C.blue; for (const j of links) { const [x, y] = spot(j), e = go * go * (3 - 2 * go); ctx.beginPath(); ctx.arc(x + (gx - x) * e, y + (gy - y) * e, 1.9, 0, 7); ctx.fill(); } }
      }
      for (let j = 0; j < HID; j++) { const [x, y] = spot(j), v = clamp(show.h[j], 0, 1); ctx.fillStyle = mix(v); ctx.beginPath(); ctx.arc(x, y, Math.max(L.nr, min(2.2)) + v * 1.3, 0, 7); ctx.fill(); }

      // 숫자 타일: 확률만큼 아래에서 차오른다
      for (let d = 0; d < 10; d++) {
        const pick = sure && d === b, x = tx(d), y = L.ty - (pick ? up3 : 0);
        ctx.save(); box(x, y, L.tw, L.th, 4); ctx.fillStyle = pick ? C.yellow : C.white; ctx.fill();
        if (!pick && show.p[d] > 0.004) { ctx.save(); ctx.clip(); ctx.fillStyle = C.sky; const f = show.p[d] * L.th; ctx.fillRect(x, y + L.th - f, L.tw, f); ctx.restore(); }
        box(x, y, L.tw, L.th, 4); ctx.strokeStyle = pick ? C.yellow : C.line; ctx.lineWidth = min(1); ctx.stroke(); ctx.restore();
        const f = Math.max(L.tf, min(10)); text(d, x + L.tw / 2, y + L.th / 2 + f * 0.36, f, pick ? 800 : 700, pick ? C.ink : C.gray, 'center');
      }

      // 결과
      const [bx, by, bs] = L.box; let pop = 1;
      if (!reduce && done >= 0 && done < 0.25 && sure) pop = done < 0.12 ? 0.8 + 0.32 * (done / 0.12) : 1.12 - 0.12 * ((done - 0.12) / 0.13);
      ctx.save(); ctx.translate(bx + bs / 2, by + bs / 2); ctx.scale(pop, pop);
      box(-bs / 2, -bs / 2, bs, bs, 8); ctx.fillStyle = sure ? C.yellow : C.sky; ctx.fill();
      text(sure ? b : '?', 0, L.bf * 0.36, L.bf, 800, sure ? C.ink : C.blue, 'center'); ctx.restore();
      const line2 = sure ? `확신 ${Math.floor(show.p[b] * 100)}%` : ink.length && fade === 1 ? '아직 모르겠어요' : '기다리는 중';
      const size = sure ? L.cf : 13;
      if (small && L === TALL) text(line2, L.lx, by + bs / 2 + min(sure ? 15 : 12) * 0.36, min(sure ? 15 : 12), sure ? 800 : 700, sure ? C.blue : C.gray);
      else { text('AI가 읽은 숫자', L.lx, L.l1, 12, 600, C.stone); text(line2, L.lx, L.l2, size, sure ? 800 : 700, sure ? C.blue : C.gray); }
    }

    // 움직임 줄이기에서는 직접 쓰는 동안과 확정될 때까지만 돈다.
    const active = () => !reduce || (mode === 'user' && (drawing || touchOn || (ink.length > 0 && done < 0)));
    function frame(time) {
      if (!visible || document.hidden) { running = false; return; }
      const dt = Math.min(0.05, (time - (last || time)) / 1000); last = time;
      update(dt); draw();
      if (active()) requestAnimationFrame(frame); else running = false;
    }
    function wake() { if (running || !k || !visible || document.hidden || !(active() || mode === 'user')) return; running = true; last = 0; requestAnimationFrame(frame); }
    function still() { next(); follow(99); settle(); show.h.set(now.h); show.p.set(now.p); show.lift = 1; }
    function start() { const first = !k; if (!resize()) return; if (mode === 'auto' && (first || script.pad !== L.pad)) { if (reduce) still(); else next(); } draw(); wake(); }
    if ('ResizeObserver' in window) new ResizeObserver(start).observe(cv); else window.addEventListener('resize', start);
    if ('IntersectionObserver' in window) new IntersectionObserver(es => { visible = es[es.length - 1].isIntersecting; wake(); }).observe(cv);
    document.addEventListener('visibilitychange', wake);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { if (k) draw(); });
    start();
  }
  document.querySelectorAll('canvas[data-digit-app]').forEach(mount);
})();
