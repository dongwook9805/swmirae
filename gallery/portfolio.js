'use strict';
// Both pages read only public snapshots. Clear a stale listing on failure:
// a student may have withdrawn their work while the visitor was offline.
function watchPublicWorks(path, render) {
  let loading = false,
    again = false,
    previous = '';
  async function refresh() {
    if (loading) {
      again = true;
      return;
    }
    loading = true;
    try {
      const response = await fetch('https://swmirae-studio.donguk9805.workers.dev/api/' + path, {
        cache: 'no-store',
        signal: AbortSignal.timeout(10000),
      });
      if (!response.ok) {
        previous = '';
        render(null, response.status);
        return;
      }
      const data = await response.json();
      const stamp = JSON.stringify(data);
      if (stamp === previous) return;
      render(data);
      previous = stamp;
    } catch {
      previous = '';
      render(null, 0);
    } finally {
      loading = false;
      if (again) {
        again = false;
        void refresh();
      }
    }
  }
  const visible = () => {
    if (!document.hidden) refresh();
  };
  refresh();
  try {
    const updates = new BroadcastChannel('swmirae-gallery');
    updates.onmessage = refresh;
  } catch {
    // Browsers without a cross-tab channel still refresh on focus and on a timer.
  }
  document.addEventListener('visibilitychange', visible);
  window.addEventListener('focus', visible);
  window.addEventListener('pageshow', (event) => {
    if (event.persisted) visible();
  });
  setInterval(visible, 20000);
}

// Keep the original links and keyboard focus when a listing changes.
function syncCards(container, items, instructor = '') {
  const existing = new Map(Array.from(container.querySelectorAll('.live-card'), (a) => [a.dataset.id, a]));
  let position = container.firstElementChild;
  for (const [i, entry] of items.entries()) {
    let card = existing.get(entry.id);
    if (!card) {
      card = document.createElement('a');
      card.className = 'card copy live-card';
      card.href = '/studio/?view=' + encodeURIComponent(entry.id);
      card.dataset.id = entry.id;
      const label = document.createElement('small');
      label.textContent = instructor ? '스튜디오' : '학생 작품';
      const title = document.createElement('h3');
      const line = document.createElement('div');
      line.className = 'line';
      const credit = document.createElement('span');
      credit.className = 'credit';
      const open = document.createElement('b');
      open.textContent = '열어 보기 →';
      line.append(credit, open);
      card.append(label, title, line);
    }
    card.style.background = ['#dbecff', '#ffecc3', '#dff7ed'][i % 3];
    card.querySelector('h3').textContent = entry.title;
    card.querySelector('.credit').textContent = entry.author || instructor;
    if (card !== position) container.insertBefore(card, position);
    position = card.nextElementSibling;
    existing.delete(entry.id);
  }
  for (const card of existing.values()) card.remove();
}

// Pick a stable shape and colour without uploading photos or sending the ID to third parties.
function creatorAvatar(id) {
  const shapes = [
    'M13 54 16 18Q17 12 22 16L35 26Q45 23 55 26L68 16Q73 13 74 18L77 54C78 86 12 86 13 54Z',
    'M18 56Q17 40 30 31C13 -2 44 1 42 28H48C46 1 77 -2 60 31Q73 40 72 56C71 84 19 84 18 56Z',
    'M11 55Q11 35 31 30C6 13 40 8 45 28C50 8 84 13 59 30Q79 35 79 55C79 83 11 83 11 55Z',
    'M12 56Q11 47 18 38C1 17 32 8 34 27Q45 24 56 27C58 8 89 17 72 38Q79 47 78 56C78 83 12 83 12 56Z',
  ];
  const palettes = [
    ['#dbeaff', '#7eacff'],
    ['#fff0c9', '#ffbf51'],
    ['#ddf7ea', '#61cdab'],
    ['#f1e6ff', '#bd9fee'],
    ['#ffe5db', '#ff9a83'],
  ];
  const [bg, face] = palettes[parseInt(id.slice(2, 4), 16) % palettes.length];
  const shape = shapes[parseInt(id.slice(0, 2), 16) % shapes.length];
  const avatar = document.createElement('span');
  avatar.className = 'avatar';
  avatar.setAttribute('aria-hidden', 'true');
  avatar.style.background = bg;
  avatar.innerHTML = `<svg viewBox="0 0 90 90" fill="#172b4e">
    <path d="${shape}" fill="${face}"/>
    <path d="M34 46v4m22-4v4" stroke="#172b4e" stroke-width="5" stroke-linecap="round"/>
    <path d="M39 56q6 7 12 0" fill="none" stroke="#172b4e" stroke-width="3" stroke-linecap="round"/>
    <path d="M24 55h5m32 0h5" stroke="#fff" stroke-opacity=".65" stroke-width="4" stroke-linecap="round"/>
  </svg>`;
  return avatar;
}
