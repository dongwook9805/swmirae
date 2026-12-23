apps.route = () => {
  const walls = new Set([
    3, 18, 33, 48, 63, 78, 93, 36, 37, 38, 39, 40, 41, 51, 66, 81, 96, 111, 71, 86, 101, 116, 131,
  ]);
  function draw() {
    const queue = [0],
      parent = new Map([[0, null]]);
    for (const i of queue) {
      for (const j of [i - 15, i + 15, i - 1, i + 1]) {
        if (j < 0 || j >= 135 || Math.abs((j % 15) - (i % 15)) > 1 || parent.has(j) || walls.has(j)) continue;
        parent.set(j, i);
        queue.push(j);
      }
    }
    const route = new Set();
    if (parent.has(134)) for (let i = 134; i != null; i = parent.get(i)) route.add(i);
    bg('#0b2834');
    for (let i = 0; i < 135; i++) {
      const x = 30 + (i % 15) * 52,
        y = 6 + Math.floor(i / 15) * 52;
      box(x + 2, y + 2, 48, 48, walls.has(i) ? '#607083' : route.has(i) ? mint : '#193e4f', 7);
      if (i === 0 || i === 134) {
        dot(x + 26, y + 26, 21, gold);
        text(i === 0 ? 'A' : 'B', x + 26, y + 26, 24, ink);
      }
    }
    note(
      route.size
        ? 'A에서 B까지 최단 거리 ' + (route.size - 1) + '칸 · 상하좌우로만 이동해요.'
        : '길이 막혔어요. 벽을 눌러 열어 보세요.',
    );
  }
  point((x, y) => {
    const col = Math.floor((x - 30) / 52),
      row = Math.floor((y - 6) / 52),
      i = 15 * row + col;
    if (col < 0 || col >= 15 || row < 0 || row >= 9 || i === 0 || i === 134) return;
    walls.has(i) ? walls.delete(i) : walls.add(i);
    draw();
  });
  button('벽 모두 지우기', () => {
    walls.clear();
    draw();
  });
  button('새 미로', () => {
    walls.clear();
    for (let i = 1; i < 134; i++) if (Math.random() < 0.23) walls.add(i);
    draw();
  });
  draw();
};
apps.sort = () => {
  const a = [9, 3, 5, 1, 10, 7, 4, 2, 8, 6];
  let i = 0,
    end = 9,
    count = 0,
    timer;
  function draw() {
    bg('#20244e');
    a.forEach((v, j) => {
      box(
        35 + 78 * j,
        405 - v * 34,
        64,
        v * 34,
        j >= end + 1 || !end ? mint : j === i || j === i + 1 ? gold : lav,
        9,
      );
      text(v, 67 + 78 * j, 433, 27);
    });
    text('비교 ' + count + '회', 420, 35, 26);
    note(
      end ? '노란 막대 두 개 중 왼쪽이 더 크면 자리를 바꿔요.' : '정렬 완료! 작은 수부터 순서대로 놓였어요.',
    );
  }
  function stop() {
    clearInterval(timer);
    timer = null;
    auto.textContent = '자동 정렬';
  }
  function step() {
    if (end === 0) return;
    if (a[i] > a[i + 1]) [a[i], a[i + 1]] = [a[i + 1], a[i]];
    count++;
    if (++i === end) {
      i = 0;
      end--;
    }
    if (!end) stop();
    draw();
  }
  const auto = button('자동 정렬', () => {
    if (timer) return stop();
    if (end) {
      timer = setInterval(step, 140);
      auto.textContent = '일시 정지';
    }
  });
  button('한 단계', () => {
    stop();
    step();
  });
  button('섞기', () => {
    stop();
    for (let j = 9; j > 0; j--) {
      const k = Math.floor(Math.random() * (j + 1));
      [a[j], a[k]] = [a[k], a[j]];
    }
    i = count = 0;
    end = 9;
    draw();
  });
  draw();
};
apps.tree = () => {
  let angle = 27,
    depth = 9;
  function paint() {
    bg('#112f35');
    dot(635, 98, 53, '#ffe6b3');
    function branch(x, y, l, a, d) {
      const u = x + l * Math.sin(a),
        v = y - l * Math.cos(a);
      line(x, y, u, v, d < 3 ? mint : '#ceaf83', d * 1.4);
      if (d > 1) for (let sign of [-1, 1]) branch(u, v, l * 0.73, a + (sign * angle * Math.PI) / 180, d - 1);
      else dot(u, v, 4, rose);
    }
    branch(420, 465, 130, 0, depth);
    note('모든 가지가 둘로 갈라져요. 마지막 끝점은 ' + 2 ** (depth - 1) + '개예요.');
  }
  range(
    '각도',
    10,
    55,
    angle,
    (v) => {
      angle = v;
      paint();
    },
    '°',
  );
  range('단계', 2, 11, depth, (v) => {
    depth = v;
    paint();
  });
  save();
  paint();
};
apps.dice = () => {
  let values = [2, 4, 1, 3, 3, 5];
  function paint() {
    const total = values.reduce((a, b) => a + b, 0);
    bg('#fff0ce');
    values.forEach((v, i) => {
      const x = 60 + i * 123,
        h = (v / Math.max(1, ...values)) * 250;
      box(x, 325 - h, 94, h, ['#f67869', '#635ae9', '#ffbb35', '#279676', '#3678da', '#cb5e9a'][i], 10);
      text(v + '회', x + 47, 297 - h, 23, ink);
      box(x + 6, 350, 82, 82, 'white', 17);
      const pattern = [[4], [0, 8], [0, 4, 8], [0, 2, 6, 8], [0, 2, 4, 6, 8], [0, 2, 3, 5, 6, 8]][i];
      pattern.forEach((j) => dot(x + 27 + (j % 3) * 20, 371 + Math.floor(j / 3) * 20, 6, ink));
    });
    note(
      '총 ' +
        total +
        '회 · 6이 나온 비율 ' +
        (total ? ((values[5] / total) * 100).toFixed(1) + '%' : '—') +
        ' · 이론상 약 16.7%',
    );
  }
  [1, 10, 100, 1000].forEach((n) =>
    button(n + '번 굴리기', () => {
      for (let i = 0; i < n; i++) values[Math.floor(Math.random() * 6)]++;
      paint();
    }),
  );
  button('초기화', () => {
    values.fill(0);
    paint();
  });
  paint();
  note('처음은 18회 예시예요. 초기화한 뒤 직접 실험해 보세요.');
};
apps.math = () => {
  let a,
    b,
    k = 0,
    round,
    correct;
  const form = document.createElement('form'),
    field = document.createElement('input');
  function draw() {
    bg('#303684');
    for (let i = 0; i < 5; i++) dot(314 + i * 53, 77, 13, i < round ? mint : '#696caa');
    text(round === 5 ? '도전 완료' : round + 1 + ' / 5', 420, 146, 30, gold);
    text(round === 5 ? correct + '개 정답' : a + [' + ', ' − ', ' × '][k] + b + ' = ?', 420, 264, 84);
    text(round === 5 ? '다시 도전해 보세요' : '지금까지 ' + correct + '개 정답', 420, 392, 29, mint);
  }
  function next() {
    a = 1 + Math.floor(Math.random() * (k === 2 ? 9 : 39));
    b = 1 + Math.floor(Math.random() * (k === 2 ? 9 : 39));
    if (k === 1 && a < b) [a, b] = [b, a];
    field.value = '';
    draw();
  }
  function reset() {
    round = correct = 0;
    field.disabled = false;
    submit.disabled = false;
    note('답을 입력하고 확인을 누르세요.');
    next();
  }
  choose(['덧셈', '뺄셈', '곱셈'], (i) => {
    k = i;
    reset();
  });
  const submit = document.createElement('button');
  submit.textContent = '확인';
  submit.className = 'action';
  field.type = 'number';
  field.required = true;
  field.placeholder = '정답';
  field.setAttribute('aria-label', '정답');
  field.inputMode = 'numeric';
  form.append(field, submit);
  controls.append(form);
  form.onsubmit = (e) => {
    e.preventDefault();
    if (round >= 5) return;
    const ans = [a + b, a - b, a * b][k];
    if (Number(field.value) === ans) {
      correct++;
      note('정답이에요!');
    } else note('방금 문제의 답은 ' + ans + '이에요.');
    round++;
    next();
    if (round === 5) field.disabled = submit.disabled = true;
    else field.focus();
  };
  button('다시 시작', reset);
  reset();
};
