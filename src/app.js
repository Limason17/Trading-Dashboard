import { icon } from './icons.js';
import { loadTrades, saveTrades } from './store.js';
import { renderOverview, renderPositions } from './overview.js';
import { renderJournal, openTradeEditor } from './journal.js';

const pages = {
  overview: { label: 'Overview', heading: 'Trading overview' },
  journal: { label: 'Trade journal', heading: 'Trade journal' },
  positions: { label: 'Open positions', heading: 'Open positions' }
};
const byId = id => document.getElementById(id);
const preference = 'tradeframe.active-workspace';
let mode = 'demo';
try {
  if (localStorage.getItem(preference) === 'personal') mode = 'personal';
} catch { /* The workspace read displays a storage error when access is unavailable. */ }
let trades = [];
let noticeTimeout;

function notify(text) {
  const notice = byId('notice');
  notice.textContent = text;
  notice.classList.add('visible');
  clearTimeout(noticeTimeout);
  noticeTimeout = setTimeout(() => notice.classList.remove('visible'), 3000);
}

function editTrade(trade) {
  const editedMode = mode;
  function persist(nextTrade, id) {
    const latest = loadTrades(editedMode);
    const existing = latest.find(t => t.id === id);
    if (JSON.stringify(existing) !== JSON.stringify(trade)) {
      throw new Error('This trade changed in another tab. Reopen it to continue.');
    }
    const updated = existing
      ? latest.flatMap(t => t.id === id ? (nextTrade ? [nextTrade] : []) : [t])
      : [...latest, nextTrade];
    saveTrades(editedMode, updated);
    draw();
    notify(nextTrade ? 'Trade saved.' : 'Trade deleted.');
  }
  openTradeEditor({
    trade,
    onSave: next => persist(next, next.id),
    onDelete: id => persist(null, id)
  });
}

function closeMenu() {
  document.body.classList.remove('menu-open');
  byId('mobile-toggle').setAttribute('aria-expanded', 'false');
}

function draw() {
  const requested = location.hash.slice(1);
  const page = Object.hasOwn(pages, requested) ? requested : 'overview';
  const config = pages[page];
  document.title = config.label + ' · Tradeframe';
  byId('mode').value = mode;
  byId('crumb').textContent = config.label;
  byId('heading').textContent = config.heading;
  byId('subtitle').textContent = page === 'overview'
    ? new Intl.DateTimeFormat('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' }).format(new Date())
    : page === 'journal' ? 'Review and manage your trading history.' : 'Manage active trades and record exits.';
  for (const link of byId('navigation').children) {
    if (link.hash === '#' + page) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  }
  const message = byId('error-message');
  const container = byId('content');
  try {
    trades = loadTrades(mode);
    message.hidden = true;
    byId('new-trade').disabled = false;
  } catch (error) {
    message.textContent = error.message;
    message.hidden = false;
    byId('new-trade').disabled = true;
    container.replaceChildren();
    return;
  }
  const actions = { onViewAll: () => { location.hash = 'journal'; }, onEdit: editTrade };
  if (page === 'overview') renderOverview(container, trades, actions);
  else if (page === 'positions') renderPositions(container, trades, editTrade);
  else renderJournal(container, { trades, compact: false, ...actions });
}

for (const [key, page] of Object.entries(pages)) {
  const link = document.createElement('a');
  link.href = '#' + key;
  link.append(icon(key), document.createTextNode(page.label));
  link.addEventListener('click', closeMenu);
  byId('navigation').append(link);
}
byId('mobile-toggle').append(icon('menu', 22));
byId('device-mark').append(icon('device'));
byId('crumb-icon').append(icon('panel', 17));
byId('chevron').append(icon('chevron', 14));
byId('new-trade').prepend(icon('plus', 16));
byId('new-trade').addEventListener('click', () => editTrade());
byId('mode').addEventListener('change', event => {
  mode = event.target.value;
  try { localStorage.setItem(preference, mode); } catch { /* Switching still works for this session. */ }
  draw();
});
byId('mobile-toggle').addEventListener('click', () => {
  const open = document.body.classList.toggle('menu-open');
  byId('mobile-toggle').setAttribute('aria-expanded', String(open));
});
window.addEventListener('hashchange', () => {
  closeMenu();
  draw();
  byId('main').focus();
});
window.addEventListener('storage', draw);
draw();
