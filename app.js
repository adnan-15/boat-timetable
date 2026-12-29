const $ = (id) => document.getElementById(id);
const KEYS = { timetable: 'nadi-timetable', notices: 'nadi-notices', jetty: 'nadi-jetty' };
const state = { timetable: null, notices: null, offline: {} };

function read(key) {
  try { return JSON.parse(localStorage.getItem(key)); } catch { return null; }
}
function write(key, value) {
  try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* storage full or blocked */ }
}
function el(tag, text, cls) {
  const node = document.createElement(tag);
  node.textContent = text;
  if (cls) node.className = cls;
  return node;
}
function when(ms) {
  const date = new Date(ms);
  const day = dayKey(date) === dayKey(new Date()) ? 'today'
    : date.toLocaleDateString('en-IN', { day: 'numeric', month: 'long', timeZone: 'Asia/Kolkata' });
  return `${day} at ${clock(date)}`;
}

// Internet first. A failed or broken answer leaves the saved copy untouched.
async function update(name, url, isValid) {
  try {
    const res = await fetch(url, { cache: 'no-store', signal: AbortSignal.timeout(8000) });
    if (!res.ok) throw new Error(res.status);
    const data = await res.json();
    if (!isValid(data)) throw new Error('broken data');
    state[name] = { data, savedAt: Date.now() };
    state.offline[name] = false;
    write(KEYS[name], state[name]);
  } catch {
    state.offline[name] = true;
  }
  render();
}

function fillJetties() {
  const select = $('jetty');
  const stops = [...new Set(state.timetable.data.routes.flatMap((r) => r.stops.slice(0, -1)))].sort();
  const chosen = select.value || read(KEYS.jetty);
  select.replaceChildren(...stops.map((s) => new Option(s, s)));
  if (stops.includes(chosen)) select.value = chosen;
}

function renderBoats(now) {
  const list = $('boats');
  if (!state.timetable) {
    $('saved').textContent = state.offline.timetable
      ? 'No saved timetable yet. Connect to the internet once.' : 'Loading…';
    return list.replaceChildren();
  }
  const { data, savedAt } = state.timetable;
  fillJetties();
  $('saved').textContent = `Saved ${when(savedAt)}.` + (state.offline.timetable ? ' Using the saved timetable.' : '');
  if (dayKey(now) > data.valid_to) {
    return list.replaceChildren(el('li', `This timetable is out of date (it ended on ${data.valid_to}). Please connect to the internet.`, 'warning'));
  }
  const boats = nextBoats(data, $('jetty').value, now);
  const rows = boats.map((b) => {
    const item = el('li', '');
    const day = b.offset === 0 ? '' : b.offset === 1 ? 'Tomorrow' : b.date;
    item.append(el('strong', b.time), `to ${b.to}`, el('span', [day, `Route ${b.route}`].filter(Boolean).join(' · ')));
    return item;
  });
  if (!rows.length) rows.push(el('li', 'No boats found in this timetable.'));
  // Redraw only on a real change, so a screen reader does not repeat itself.
  const html = rows.map((r) => r.textContent).join('|');
  if (list.dataset.shown !== html) {
    list.dataset.shown = html;
    list.replaceChildren(...rows);
  }
}

function renderNotices(now) {
  const saved = state.notices;
  const active = saved ? activeNotices(saved.data, now) : [];
  const old = saved && now - saved.savedAt > 2 * 3600000;
  $('checked').textContent = !saved ? 'Live notices are not available.'
    : `Checked ${when(saved.savedAt)}.` + (old ? ' These notices are more than 2 hours old.' : '');
  const stops = active.filter((n) => n.level === 'stop').map((n) => el('p', `STOP: ${n.text}`, 'stop'));
  const text = stops.map((n) => n.textContent).join('|');
  if ($('stops').dataset.shown !== text) {
    $('stops').dataset.shown = text;
    $('stops').replaceChildren(...stops);
  }
  const others = active.filter((n) => n.level !== 'stop').map((n) => el('li', n.text, n.level === 'warning' ? 'warning' : ''));
  if (saved && !active.length) others.push(el('li', 'No current notices.'));
  $('notices').replaceChildren(...others);
}

function render() {
  const now = new Date();
  renderBoats(now);
  renderNotices(now);
}

function refresh() {
  update('timetable', 'data/timetable.json', validTimetable);
  update('notices', 'data/notices.json', validNotices);
}

$('jetty').addEventListener('change', () => { write(KEYS.jetty, $('jetty').value); render(); });
$('clear').addEventListener('click', async () => {
  clearInterval(timer);
  localStorage.clear();
  const registration = await navigator.serviceWorker?.getRegistration();
  await registration?.unregister();
  if (window.caches) await Promise.all((await caches.keys()).filter((k) => k.startsWith('nadi-')).map((k) => caches.delete(k)));
  document.querySelector('main').replaceChildren(el('p', 'Saved data removed. Open the page again with internet to save it.'));
});
window.addEventListener('online', refresh);

// Show the saved copy at once, then look for a newer one.
for (const name of ['timetable', 'notices']) {
  const saved = read(KEYS[name]);
  const ok = name === 'timetable' ? validTimetable : validNotices;
  if (saved && ok(saved.data)) state[name] = saved;
}
render();
refresh();
let ticks = 0;
const timer = setInterval(() => (++ticks % 10 ? render() : refresh()), 30000);
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js');
