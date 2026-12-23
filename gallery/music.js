let audio;
function tone(freq, length = 0.4, type = 'sine', end = freq) {
  audio ??= new AudioContext();
  if (audio.state === 'suspended') audio.resume();
  const t = audio.currentTime,
    o = audio.createOscillator(),
    g = audio.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  o.frequency.exponentialRampToValueAtTime(end, t + length * 0.7);
  g.gain.setValueAtTime(0.001, t);
  g.gain.exponentialRampToValueAtTime(0.15, t + 0.008);
  g.gain.exponentialRampToValueAtTime(0.0001, t + length);
  o.connect(g).connect(audio.destination);
  o.start();
  o.stop(t + length);
}
const pitches = [262, 294, 330, 349, 392, 440, 494, 523],
  names = ['도', '레', '미', '파', '솔', '라', '시', '도↑'];
function sequence(play, interval) {
  let timer, i;
  function stop() {
    clearTimeout(timer);
    play(-1);
  }
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) stop();
  });
  return {
    stop,
    start(count) {
      clearTimeout(timer);
      i = 0;
      function tick() {
        if (i >= count) return stop();
        play(i++);
        timer = setTimeout(tick, interval());
      }
      tick();
    },
  };
}
apps.piano = () => {
  let song = [0, 2, 4, 7, 4, 2, 0],
    record = false;
  function draw(active) {
    bg('#90d6ff');
    for (let i = 0; i < 6; i++) dot(160 + i * 100, 167, 100 - (i % 2) * 20, '#ddf6ff');
    text('♪   ' + song.map((i) => names[i]).join('  '), 420, 69, 28, ink);
    names.forEach((name, i) => {
      box(40 + i * 96, 136, 88, 300, i === active ? gold : 'white', 14);
      text(name, 84 + i * 96, 387, 30, ink);
    });
  }
  const seq = sequence(
    (i) => {
      if (i >= 0) tone(pitches[song[i]]);
      draw(song[i]);
    },
    () => 360,
  );
  function key(i) {
    seq.stop();
    tone(pitches[i]);
    if (record && song.length < 12) song.push(i);
    draw(i);
    if (song.length === 12 && record) finish();
  }
  function finish() {
    record = false;
    rec.textContent = '새로 녹음';
    note('건반을 눌러 연주하거나 녹음한 음을 들어 보세요.');
  }
  point((x, y) => {
    if (y >= 136 && y <= 436 && x >= 40 && x < 808) key(Math.floor((x - 40) / 96));
  });
  const rec = button('새로 녹음', () => {
    seq.stop();
    if (record) return finish();
    song = [];
    record = true;
    draw();
    rec.textContent = '녹음 끝';
    note('최대 12개 음을 순서대로 기록해요. 마이크는 사용하지 않아요.');
  });
  button('멜로디 재생', () => {
    finish();
    if (song.length) seq.start(song.length);
    else note('먼저 새로 녹음을 누르고 건반을 연주하세요.');
  });
  button('정지', () => {
    seq.stop();
    finish();
  });
  finish();
  draw(2);
};
apps.drum = () => {
  const labels = ['킥', '스네어', '하이햇', '탐', '벨', '우드'],
    keys = 'ASDJKL';
  function paint(k) {
    bg('#23183b');
    labels.forEach((t, i) => {
      const x = 34 + (i % 3) * 261,
        y = 31 + Math.floor(i / 3) * 218;
      box(x, y, 247, 200, i === k ? 'white' : [rose, gold, mint, lav, '#85caff', '#ffab6f'][i], 25);
      text(keys[i], x + 123, y + 77, 60, ink);
      text(t, x + 123, y + 148, 30, ink);
    });
  }
  function hit(i) {
    tone(
      [150, 310, 5600, 250, 1260, 810][i],
      [0.3, 0.13, 0.05, 0.3, 0.62, 0.12][i],
      ['sine', 'sawtooth', 'square', 'sine', 'sine', 'triangle'][i],
      [40, 105, 2900, 90, 1260, 440][i],
    );
    paint(i);
  }
  point((x, y) => {
    x -= 34;
    y -= 31;
    if (x >= 0 && y >= 0 && x < 783 && y < 436 && x % 261 < 247 && y % 218 < 200)
      hit(Math.floor(x / 261) + 3 * Math.floor(y / 218));
  });
  document.addEventListener('keydown', (e) => {
    const i = keys.indexOf(e.key.toUpperCase());
    if (i >= 0 && !e.metaKey && !e.ctrlKey) hit(i);
  });
  labels.forEach((t, i) => button(t, () => hit(i)));
  paint();
  note('패드를 누르거나 키보드 A S D J K L로 연주해 보세요.');
};
apps.composer = () => {
  let tune = [0, 2, 4, 3, 5, 7, 4, 2],
    bpm = 120;
  function paint(active) {
    bg('#17244a');
    for (let i = 0; i < 8; i++) {
      text(names[7 - i], 45, 44 + i * 56, 25);
      for (let j = 0; j < 8; j++)
        box(
          90 + j * 91,
          19 + i * 56,
          83,
          49,
          tune[j] === 7 - i
            ? j === active
              ? 'white'
              : [mint, rose, gold, lav][i % 4]
            : j === active
              ? '#55659d'
              : '#283960',
          9,
        );
    }
  }
  const seq = sequence(
    (i) => {
      paint(i);
      if (tune[i] >= 0) tone(pitches[tune[i]]);
    },
    () => 60000 / bpm,
  );
  point((x, y) => {
    const i = Math.floor((x - 90) / 91),
      v = 7 - Math.floor((y - 19) / 56);
    if (i >= 0 && i < 8 && v >= 0 && v < 8) {
      tune[i] = tune[i] === v ? -1 : v;
      if (tune[i] >= 0) tone(pitches[v]);
      paint();
    }
  });
  button('▶ 재생', () => seq.start(8));
  button('정지', seq.stop);
  button('비우기', () => {
    tune.fill(-1);
    seq.stop();
  });
  range('속도', 65, 180, bpm, (v) => (bpm = v), ' BPM');
  paint();
  note('한 열에 음 하나를 놓아요. 같은 칸을 다시 누르면 쉬어요.');
};
apps.sound = () => {
  let freq = 440,
    k = 0;
  function paint() {
    bg('#112b36');
    for (let i = 0; i < 840; i += 40) line(i, 0, i, 480, '#214852', 1);
    for (let i = 0; i < 480; i += 40) line(0, i, 840, i, '#214852', 1);
    let prev = 240;
    for (let x = 0; x <= 840; x++) {
      const s = Math.sin((x / 840) * freq * 0.01 * tau),
        y = 240 - 112 * [s, Math.sign(s), (2 * Math.asin(s)) / Math.PI][k];
      line(x - 1, prev, x, y, mint, 5);
      prev = y;
    }
    text(freq + ' Hz', 420, 62, 36);
    text('0.01초 동안의 진동', 420, 429, 24);
  }
  range(
    '주파수',
    110,
    880,
    freq,
    (v) => {
      freq = v;
      paint();
    },
    ' Hz',
  );
  choose(['사인파', '사각파', '삼각파'], (i) => {
    k = i;
    paint();
  });
  button('소리 듣기', () => tone(freq, 1.2, ['sine', 'square', 'triangle'][k]));
  paint();
  note('같은 높이에서 파형을 바꾸면 음색이 어떻게 달라질까요?');
};
