// 우주 토끼: 강사가 만든 수업 예시 게임. data-rabbit 캔버스마다 따로 돌아간다.
// data-rabbit="play" 는 마우스·손가락·좌우 방향키로 직접 움직일 수 있다. 그 밖에는 토끼가 혼자 논다.
(function () {
  'use strict';
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const FONT = '"Pretendard Variable", Pretendard, -apple-system, BlinkMacSystemFont, "Apple SD Gothic Neo", "Malgun Gothic", sans-serif';
  const C = { ink: '#14161A', yellow: '#FFC93C', sky: '#7DB4FF', pink: '#FF7AB6' };
  const rnd = (a, b) => a + Math.random() * (b - a);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  function mount(cv) {
    const ctx = cv.getContext('2d');
    if (!ctx) return;
    const play = cv.dataset.rabbit === 'play';
    let W = 0, H = 0; // 화면 크기를 k로 나눈 게임 안쪽 크기. 큰 칸에서도 별과 토끼가 작아 보이지 않게 한다.
    let items = [], parts = [], pops = [], score = 0, lives = 3, spawn = 0, hurt = 0, x = 0, held = 0;
    let visible = !('IntersectionObserver' in window), last = 0, running = false;
    let on = !reduce; // 움직임 줄이기를 켠 기기에서는 멈춘 장면만 보여 주고, 직접 누르면 시작한다.
    const sky = Array.from({ length: 60 }, () => ({ x: Math.random(), y: Math.random(), z: rnd(0.3, 1) }));
    const user = { x: 0, until: 0 };

    function resize() {
      const r = cv.getBoundingClientRect();
      if (!r.width || !r.height) return false;
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const k = clamp(Math.min(r.width / 300, r.height / 210), 0.6, 2);
      const before = W;
      W = r.width / k; H = r.height / k;
      cv.width = Math.round(r.width * dpr); cv.height = Math.round(r.height * dpr);
      ctx.setTransform(dpr * k, 0, 0, dpr * k, 0, 0);
      cv._k = k;
      x = before ? x * W / before : W / 2;
      return true;
    }
    function burst(px, py, c, n) { for (let i = 0; i < n; i++) parts.push({ x: px, y: py, vx: rnd(-90, 90), vy: rnd(-120, -20), t: 0, c }); }

    function update(dt) {
      const floor = H - 26;
      spawn -= dt;
      if (spawn <= 0) {
        spawn = 0.42 * clamp(320 / W, 0.7, 1.6);
        const r = Math.random();
        items.push({ kind: r < 0.22 ? 'rock' : r < 0.36 ? 'gold' : 'star', x: rnd(24, W - 24), y: -16, vy: rnd(70, 110) * (H / 230) * 1.15, rot: 0 });
      }
      let tx;
      if (held) { x = clamp(x + held * 300 * dt, 18, W - 18); user.x = x; user.until = performance.now() + 2500; }
      if (performance.now() < user.until) tx = user.x;
      else {
        const want = items.filter(i => i.kind !== 'rock' && i.y < floor).sort((a, b) => b.y - a.y)[0];
        tx = want ? want.x : W / 2;
        const danger = items.find(i => i.kind === 'rock' && i.y > floor - 90 && Math.abs(i.x - x) < 34);
        if (danger) tx = x + (x < danger.x ? -60 : 60);
      }
      x = clamp(x + clamp(tx - x, -380 * dt, 380 * dt), 18, W - 18);
      for (const it of items) {
        it.y += it.vy * dt;
        if (Math.abs(it.y - floor) < 18 && Math.abs(it.x - x) < 24) {
          it.dead = true;
          if (it.kind === 'rock') { lives--; hurt = 0.35; burst(it.x, it.y, '#A8A29E', 10); if (lives <= 0) { lives = 3; score = 0; } }
          else {
            const p = it.kind === 'gold' ? 30 : 10, c = it.kind === 'gold' ? C.yellow : C.sky;
            score += p; pops.push({ x: it.x, y: it.y - 10, t: 0, s: '+' + p, c }); burst(it.x, it.y, c, 8);
          }
        }
      }
      items = items.filter(i => !i.dead && i.y < H + 20);
      parts.forEach(p => { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 120 * dt; p.t += dt; }); parts = parts.filter(p => p.t < 0.6);
      pops.forEach(p => { p.t += dt; p.y -= 30 * dt; }); pops = pops.filter(p => p.t < 0.8);
      hurt = Math.max(0, hurt - dt);
      sky.forEach(b => { b.y += b.z * 0.05 * dt; if (b.y > 1) { b.y = 0; b.x = Math.random(); } });
    }

    function star(sx, sy, r, color, glow) {
      ctx.save(); ctx.shadowColor = color; ctx.shadowBlur = glow; ctx.fillStyle = color; ctx.beginPath();
      for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, q = i % 2 ? r * 0.45 : r; ctx.lineTo(sx + Math.cos(a) * q, sy + Math.sin(a) * q); }
      ctx.closePath(); ctx.fill(); ctx.restore();
    }
    function text(s, tx, ty, size, color, align) { ctx.font = `800 ${size}px ${FONT}`; ctx.fillStyle = color; ctx.textAlign = align || 'left'; ctx.textBaseline = 'middle'; ctx.fillText(s, tx, ty); }
    function ear(ex, ey) { ctx.beginPath(); if (ctx.roundRect) ctx.roundRect(ex, ey, 5, 14, 3); else ctx.rect(ex, ey, 5, 14); ctx.fill(); }

    function draw(t) {
      const g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#0a0f2c'); g.addColorStop(1, '#1b1145'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
      const n = ctx.createRadialGradient(W * 0.75, H * 0.3, 10, W * 0.75, H * 0.3, W * 0.5); n.addColorStop(0, 'rgba(255,122,182,.18)'); n.addColorStop(1, 'rgba(255,122,182,0)'); ctx.fillStyle = n; ctx.fillRect(0, 0, W, H);
      sky.forEach(b => { ctx.fillStyle = `rgba(255,255,255,${0.25 + b.z * 0.6})`; ctx.fillRect(b.x * W, b.y * H, b.z * 2, b.z * 2); });
      for (const it of items) {
        if (it.kind === 'star') star(it.x, it.y, 9, C.sky, 12);
        else if (it.kind === 'gold') star(it.x, it.y, 12, C.yellow, 18);
        else {
          ctx.strokeStyle = 'rgba(255,160,90,.35)'; ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(it.x, it.y - 6); ctx.lineTo(it.x, it.y - 26); ctx.stroke();
          ctx.fillStyle = '#8B7E74'; ctx.beginPath(); ctx.arc(it.x, it.y, 11, 0, 7); ctx.fill();
          ctx.fillStyle = '#6B5F57'; ctx.beginPath(); ctx.arc(it.x - 3, it.y - 2, 3, 0, 7); ctx.fill(); ctx.beginPath(); ctx.arc(it.x + 4, it.y + 3, 2, 0, 7); ctx.fill();
        }
      }
      parts.forEach(p => { ctx.globalAlpha = 1 - p.t / 0.6; ctx.fillStyle = p.c; ctx.fillRect(p.x, p.y, 3, 3); }); ctx.globalAlpha = 1;
      const y = H - 26;
      ctx.save(); ctx.shadowColor = C.yellow; ctx.shadowBlur = 16;
      if (hurt > 0 && Math.floor(t * 20) % 2) ctx.globalAlpha = 0.35;
      ctx.fillStyle = '#F8FAFC'; ear(x - 9, y - 26); ear(x + 4, y - 26);
      ctx.fillStyle = C.yellow; ctx.beginPath(); ctx.moveTo(x, y - 16); ctx.lineTo(x + 18, y + 10); ctx.lineTo(x - 18, y + 10); ctx.closePath(); ctx.fill();
      ctx.restore();
      ctx.fillStyle = C.ink; ctx.beginPath(); ctx.arc(x, y + 1, 3.5, 0, 7); ctx.fill();
      ctx.fillStyle = `rgba(255,140,60,${0.5 + Math.sin(t * 30) * 0.3})`; ctx.beginPath(); ctx.moveTo(x - 6, y + 11); ctx.lineTo(x + 6, y + 11); ctx.lineTo(x, y + 20 + Math.sin(t * 40) * 3); ctx.fill();
      pops.forEach(p => { ctx.globalAlpha = 1 - p.t / 0.8; text(p.s, p.x, p.y, 14, p.c, 'center'); }); ctx.globalAlpha = 1;
      text('점수 ' + score, 12, 17, 13, C.yellow);
      text('♥'.repeat(lives) + '♡'.repeat(3 - lives), W - 12, 17, 13, C.pink, 'right');
    }

    // 처음 보이는 순간부터 별이 떠 있도록 몇 초를 미리 돌려 둔다.
    function warm() { for (let i = 0; i < 260; i++) update(1 / 60); parts = []; pops = []; hurt = 0; }

    function frame(now) {
      if (!visible || document.hidden) { running = false; return; }
      const dt = Math.min(0.05, (now - (last || now)) / 1000); last = now;
      update(dt); draw(now / 1000);
      requestAnimationFrame(frame);
    }
    function wake() { if (running || !on || !W || !visible || document.hidden) return; running = true; last = 0; requestAnimationFrame(frame); }

    if (play) {
      const begin = () => { if (!on) { on = true; wake(); } };
      const move = e => { user.x = (e.clientX - cv.getBoundingClientRect().left) / cv._k; user.until = performance.now() + 2500; };
      cv.addEventListener('pointermove', move);
      cv.addEventListener('pointerdown', move);
      cv.addEventListener('click', begin); // 페이지를 내리려고 쓸어 넘긴 손가락에는 시작하지 않는다
      cv.addEventListener('keydown', e => { if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { held = e.key === 'ArrowLeft' ? -1 : 1; e.preventDefault(); begin(); } });
      cv.addEventListener('keyup', e => { if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') held = 0; });
      cv.addEventListener('blur', () => { held = 0; });
    }
    function start() { const first = !W; if (!resize()) return; if (first) warm(); draw(0); wake(); }
    if ('ResizeObserver' in window) new ResizeObserver(start).observe(cv); else window.addEventListener('resize', start);
    if ('IntersectionObserver' in window) new IntersectionObserver(es => { visible = es[es.length - 1].isIntersecting; wake(); }).observe(cv);
    document.addEventListener('visibilitychange', wake);
    start();
  }
  document.querySelectorAll('canvas[data-rabbit]').forEach(mount);
})();
