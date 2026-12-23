apps.solar = () => {
  const planets = ['수성', '금성', '지구', '화성', '목성', '토성', '천왕성', '해왕성'];
  const years = [0.241, 0.615, 1, 1.881, 11.86, 29.46, 84, 164.8];
  let focus = 2;
  choose(planets, (i) => (focus = i), focus);
  let speed = 10,
    year = 0,
    last = 0;
  range('시간 배속', 1, 30, speed, (v) => (speed = v));
  note('기본 속도에서 10초가 지구의 1년이에요. 공전 주기는 근삿값이고 크기와 거리는 보기 쉽게 조정했어요.');
  motion((t) => {
    year += ((t - last) * speed) / 100;
    last = t;
    bg('#101531');
    stars();
    for (let i = 0; i < 8; i++) {
      const r = 62 + i * 45,
        angle = (year * tau) / years[i] + i * 2.33;
      const x = 420 + r * Math.cos(angle),
        y = 240 + r * 0.52 * Math.sin(angle);
      c.strokeStyle = '#45517e';
      c.lineWidth = 1.5;
      c.beginPath();
      c.ellipse(420, 240, r, r * 0.52, 0, 0, tau);
      c.stroke();
      dot(
        x,
        y,
        [6, 10, 11, 8, 24, 18, 14, 13][i],
        ['#bbac9c', gold, '#3aa7ff', rose, '#f6b078', gold, mint, lav][i],
      );
      if (i === 5) {
        c.strokeStyle = gold;
        c.lineWidth = 4;
        c.beginPath();
        c.ellipse(x, y, 32, 7, -0.3, 0, tau);
        c.stroke();
      }
      if (i === focus) text(planets[i], Math.max(39, Math.min(801, x)), y < 70 ? y + 35 : y - 32, 22);
    }
    dot(420, 240, 38, '#ffbb3533');
    dot(420, 240, 26, gold);
    text('지구 ' + year.toFixed(2) + ' 년', 127, 39, 24);
    text(planets[focus] + ' 공전 ' + (year / years[focus]).toFixed(2) + '회', 696, 445, 22, mint);
  });
};
apps.wave = () => {
  let phase = 65,
    n = 3;
  range('위상 차이', 0, 360, phase, (v) => (phase = v), '°');
  range('파동 수', 1, 7, n, (v) => (n = v));
  note('위상 차이를 180°로 맞춰 보세요. 두 파동을 더한 노란 선이 평평해져요.');
  motion((t) => {
    bg('#102641');
    for (let i = 0; i < 3; i++) {
      let prev;
      const mid = [78, 202, 372][i];
      line(0, mid, 840, mid, '#536479', 1);
      for (let x = 0; x < 840; x += 2) {
        const a = (x / 840) * n * tau - t * 2,
          b = a + (phase * Math.PI) / 180;
        const y = mid - 46 * [Math.sin(a), Math.sin(b), Math.sin(a) + Math.sin(b)][i];
        if (x) line(x - 2, prev, x, y, [mint, rose, gold][i], 4);
        prev = y;
      }
      text(['A', 'B', 'A + B'][i], 58, mid - 54, 21);
    }
  });
};
apps.shadow = () => {
  let h = 150,
    angle = 36;
  function paint() {
    const length = h / Math.tan((angle * Math.PI) / 180),
      scale = Math.min(220 / h, 498 / length);
    const tip = 250 + length * scale,
      top = 369 - h * scale;
    bg('#bce6ff');
    box(0, 369, 840, 111, '#91d593');
    const dist = Math.min(210, (top - 40) / Math.sin((angle * Math.PI) / 180));
    const sx = 250 - dist * Math.cos((angle * Math.PI) / 180),
      sy = top - dist * Math.sin((angle * Math.PI) / 180);
    dot(sx, sy, 38, '#fffac3');
    dot(sx, sy, 29, '#ffbf25');
    line(sx, sy, tip, 369, '#a56915', 3);
    line(250, 369, tip, 369, ink, 11);
    box(244, top, 12, 369 - top, ink);
    text(h + ' cm', 164, top + (369 - top) / 2, 24, ink);
    text('그림자 ' + length.toFixed(1) + ' cm', 455, 425, 32, ink);
    text('태양 고도 ' + angle + '°', 689, 66, 25, ink);
  }
  range(
    '고도',
    10,
    80,
    angle,
    (v) => {
      angle = v;
      paint();
    },
    '°',
  );
  range(
    '막대',
    50,
    250,
    h,
    (v) => {
      h = v;
      paint();
    },
    ' cm',
  );
  paint();
  note('그림자 길이 = 막대 높이 ÷ tan(태양 고도). 화면 배율은 자동으로 바뀌어요.');
};
apps.gravity = () => {
  let v = 4,
    t0 = 0,
    active = false;
  function paint(t) {
    bg('#121d42');
    stars();
    [1.62, 9.81, 24.79].forEach((g, i) => {
      const x = 155 + i * 265,
        max = (v * v) / (2 * g);
      const y = active ? Math.max(0, v * (t - t0) - (g * (t - t0) ** 2) / 2) : max;
      line(x, 358, x, 358 - max * 18, mint, 2);
      dot(x, 358 - y * 18, 18, 'white');
      box(x - 100, 377, 200, 9, [lav, mint, gold][i], 4);
      text(['달', '지구', '목성'][i], x, 428, 30);
      text(max.toFixed(2) + ' m', x, 55, 29, gold);
    });
    if (active && t - t0 < (2 * v) / 1.62) requestAnimationFrame((ms) => paint(ms / 1000));
    else active = false;
  }
  button('동시에 점프', () => {
    if (!active) {
      t0 = performance.now() / 1000;
      active = true;
      paint(t0);
    }
  });
  range(
    '출발 속도',
    1,
    7,
    v,
    (q) => {
      v = q;
      if (active) t0 = performance.now() / 1000;
      else paint(0);
    },
    ' m/s',
  );
  paint(0);
  note('숫자는 최고 높이예요. 같은 초기 속도에서 중력만 바꾸고 공기 저항은 제외했어요.');
};
apps.pendulum = () => {
  let length = 120,
    g = 9.81;
  range('줄 길이', 40, 200, length, (v) => (length = v), ' cm');
  choose(['지구', '달', '화성'], (i) => (g = [9.81, 1.62, 3.71][i]));
  note('작은 각도에서의 단진자 근사 모형이에요. 길이를 4배로 늘리면 주기는 몇 배가 될까요?');
  motion((t) => {
    bg('#26204a');
    const period = tau * Math.sqrt(length / 100 / g),
      l = length * 1.72;
    box(300, 38, 240, 12, lav, 5);
    for (let i = 0; i <= 20; i++) {
      const angle = i === 20 ? 0.22 * Math.cos((tau * t) / period) : (0.22 * (i - 9.5)) / 9.5;
      const x = 420 + l * Math.sin(angle),
        y = 50 + l * Math.cos(angle);
      if (i === 20) line(420, 50, x, y, 'white', 5);
      dot(x, y, i === 20 ? 29 : 6, i === 20 ? gold : '#a28ae2');
    }
    dot(420, 50, 10, mint);
    text('왕복 시간', 150, 171, 27);
    text(period.toFixed(2) + '초', 150, 232, 48, gold);
    text(length + ' cm', 647, 202, 30);
  });
};
