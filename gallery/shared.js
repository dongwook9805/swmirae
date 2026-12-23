'use strict';
const apps = {},
  stage = document.querySelector('#stage'),
  c = stage.getContext('2d');
const controls = document.querySelector('#controls'),
  note = (t) => (document.querySelector('#feedback').textContent = t);
const tau = Math.PI * 2,
  ink = '#162248',
  mint = '#67f0d1',
  gold = '#ffd267',
  rose = '#ff8291',
  lav = '#b6a1ff';
function box(x, y, w, h, color, r = 0) {
  c.fillStyle = color;
  c.beginPath();
  c.roundRect(x, y, w, h, r);
  c.fill();
}
function bg(color = ink) {
  box(0, 0, 840, 480, color);
}
function dot(x, y, r, color) {
  c.fillStyle = color;
  c.beginPath();
  c.arc(x, y, r, 0, tau);
  c.fill();
}
function line(x, y, u, v, color, w = 3) {
  c.strokeStyle = color;
  c.lineWidth = w;
  c.beginPath();
  c.moveTo(x, y);
  c.lineTo(u, v);
  c.stroke();
}
function text(t, x, y, size = 26, color = 'white') {
  c.fillStyle = color;
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.font = 'bold ' + size + 'px system-ui,sans-serif';
  c.fillText(t, x, y);
}
function stars() {
  for (let i = 1; i < 140; i++) dot((i * 3517) % 840, (i * i * 113) % 480, 1 + (i % 3) * 0.4, '#ffffff77');
}
function button(t, fn) {
  const b = document.createElement('button');
  b.textContent = t;
  b.onclick = fn;
  controls.append(b);
  return b;
}
function choose(names, fn, start = 0) {
  const buttons = names.map((name, i) =>
    button(name, () => {
      select(i);
      fn(i);
    }),
  );
  function select(i) {
    buttons.forEach((b, j) => b.setAttribute('aria-pressed', i === j));
  }
  select(start);
}
function range(t, min, max, v, fn, unit = '') {
  const label = document.createElement('label'),
    input = document.createElement('input'),
    val = document.createElement('output');
  input.type = 'range';
  input.min = min;
  input.max = max;
  input.value = v;
  val.textContent = v + unit;
  input.oninput = () => {
    val.textContent = input.value + unit;
    fn(+input.value);
  };
  label.append(t, input, val);
  controls.append(label);
}
function point(fn, drag = false) {
  stage.style.cursor = 'pointer';
  function pos(e) {
    const r = stage.getBoundingClientRect();
    fn(
      ((e.clientX - r.left) * 840) / r.width,
      ((e.clientY - r.top) * 480) / r.height,
      e.type === 'pointerdown',
    );
  }
  stage.onpointerdown = pos;
  if (drag) {
    stage.style.touchAction = 'none';
    stage.onpointermove = (e) => {
      if (e.buttons) pos(e);
    };
  }
}
function save() {
  button('PNG 저장 ↓', () => {
    const a = document.createElement('a');
    a.href = stage.toDataURL();
    a.download = work.id + '.png';
    a.click();
  }).className = 'action';
}
function motion(draw) {
  let running = !matchMedia('(prefers-reduced-motion: reduce)').matches,
    t = 0,
    last = 0;
  const b = button('', () => {
    running = !running;
    update();
  });
  function update() {
    b.textContent = running ? '일시 정지' : '재생';
  }
  function frame(now) {
    if (running) t += Math.min(0.06, (now - last) / 1000);
    last = now;
    draw(t);
    requestAnimationFrame(frame);
  }
  update();
  frame(0);
}
