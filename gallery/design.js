apps.pixel = () => {
  const colors = ['#f1eeff', ink, rose, gold, mint, '#9069ff'];
  const pattern = [
    '000333000',
    '003333300',
    '001111100',
    '012222210',
    '012121210',
    '012222210',
    '012111210',
    '001111100',
    '000000000',
  ];
  const cells = Array(17 * 10).fill(0);
  let pen = 5;
  function draw() {
    bg('#d9d5eb');
    cells.forEach((v, i) => box(12 + (i % 17) * 48, Math.floor(i / 17) * 48 + 1, 46, 46, colors[v], 4));
  }
  function reset() {
    cells.fill(0);
    pattern.forEach((r, y) => [...r].forEach((n, x) => (cells[y * 17 + x + 4] = +n)));
    draw();
  }
  ['지우개', '남색', '분홍', '노랑', '민트', '보라'].forEach((name, i) => {
    const b = button(name, () => {
      pen = i;
      note(name + ' 선택 · 화면을 눌러 칠하세요.');
    });
    b.style.background = colors[i];
    b.style.color = i === 1 ? 'white' : ink;
  });
  point((x, y) => {
    let col = Math.floor((x - 12) / 48);
    if (col >= 0 && col < 17 && y >= 0 && y < 480) {
      cells[Math.floor(y / 48) * 17 + col] = pen;
      draw();
    }
  }, true);
  button('모두 지우기', () => {
    cells.fill(0);
    draw();
  });
  button('처음 그림', reset);
  save();
  reset();
  note('보라색 선택 · 칸을 누르거나 손가락으로 그려 보세요.');
};
apps.mirror = () => {
  let count = 8,
    paths = [],
    hue = 0;
  function draw() {
    bg('#150e36');
    c.save();
    c.translate(420, 240);
    c.lineCap = 'round';
    for (let i = 0; i < count; i++) {
      c.rotate(tau / count);
      for (let sign of [-1, 1]) {
        c.save();
        c.scale(1, sign);
        paths.forEach((path) =>
          path.forEach(([x, y, h], j) => {
            const [u, v] = path[j - 1] || [x, y];
            line(x, y, u, v, 'hsl(' + h + ' 89% 69%)', 6);
          }),
        );
        c.restore();
      }
    }
    c.restore();
  }
  function seed() {
    paths = [Array.from({ length: 120 }, (_, i) => [25 + i * 1.55, 66 * Math.sin(i / 19), 175 + i])];
    draw();
  }
  range('대칭 수', 3, 16, count, (n) => {
    count = n;
    draw();
  });
  point((x, y, first) => {
    if (first || !paths.length) paths.push([]);
    paths.at(-1).push([x - 420, y - 240, hue++ % 360]);
    draw();
  }, true);
  button('한 획 취소', () => {
    paths.pop();
    draw();
  });
  button('비우기', () => {
    paths = [];
    draw();
  });
  button('예시', seed);
  save();
  seed();
  note('화면 위를 드래그하면 선이 거울처럼 여러 방향으로 펼쳐져요.');
};
apps.logo = () => {
  let n = 7,
    p = 0;
  const palettes = [
    ['#ffdf83', '#ff754f', ink],
    ['#201a52', '#9778ff', '#ffffff'],
    ['#bef9e4', '#00b497', '#073e43'],
  ];
  const field = document.createElement('input');
  field.value = 'SW';
  field.maxLength = 4;
  field.setAttribute('aria-label', '글자');
  controls.append(field);
  function draw() {
    const [a, b, d] = palettes[p];
    bg(a);
    c.save();
    c.translate(420, 240);
    for (let i = 0; i < n; i++) {
      c.rotate(tau / n);
      box(-60, -205, 120, 206, b, 60);
    }
    c.restore();
    dot(420, 240, 120, a);
    text(field.value, 420, 245, field.value.length > 2 ? 46 : 80, d);
  }
  field.oninput = draw;
  range('꽃잎 수', 3, 14, n, (v) => {
    n = v;
    draw();
  });
  choose(['귤빛', '보랏빛', '숲빛'], (i) => {
    p = i;
    draw();
  });
  save();
  draw();
  note('내 이니셜을 입력하고 꽃잎 수를 바꿔 보세요.');
};
apps.land = () => {
  let p = 0,
    seed = 6,
    sun = 100;
  function draw() {
    const [a, b, d] = [
      ['#ff9c8a', '#ffdfa9', 347],
      ['#75ddfc', '#e5fada', 180],
      ['#25205d', '#be9de7', 248],
    ][p];
    const g = c.createLinearGradient(0, 0, 0, 330);
    g.addColorStop(0, a);
    g.addColorStop(1, b);
    bg(g);
    if (p === 2) stars();
    dot(555, sun, 67, '#fff3c3');
    if (p === 2) dot(583, sun - 18, 54, a);
    for (let j = 0; j < 5; j++) {
      c.fillStyle = 'hsl(' + (d - j * 4) + ' 46% ' + (68 - j * 12) + '%)';
      c.beginPath();
      c.moveTo(0, 480);
      for (let x = 0; x <= 840; x += 4)
        c.lineTo(
          x,
          198 +
            j * 54 +
            37 * Math.sin(x / 90 + seed * j + seed) +
            28 * Math.cos(x / 51 + j * 2) +
            6 * Math.sin(x / 11 + j),
        );
      c.lineTo(840, 480);
      c.fill();
    }
    for (let i = 0; i < 5; i++) {
      let x = 158 + i * 39,
        y = 75 + Math.sin(i) * 23;
      line(x - 10, y - 5, x, y + 2, ink);
      line(x, y + 2, x + 10, y - 5, ink);
    }
  }
  choose(['노을', '아침', '밤'], (i) => {
    p = i;
    draw();
  });
  range('해와 달 위치', 68, 265, sun, (v) => {
    sun = v;
    draw();
  });
  button('새 산맥', () => {
    seed += 1.3;
    draw();
  });
  save();
  draw();
  note('같은 산맥에 다른 시간대의 빛을 입혀 보세요.');
};
