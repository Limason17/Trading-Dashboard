import { summarize, pnl } from './model.js';
import { icon } from './icons.js';
import { renderChart } from './chart.js';
import { renderJournal } from './journal.js';

const usd = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });
const signed = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', signDisplay: 'exceptZero' });
const number = new Intl.NumberFormat('en-US', { maximumFractionDigits: 8 });

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function metric(title, value, detail, symbol, color = '') {
  const card = el('article', 'metric');
  const head = el('div', 'metric-head');
  head.append(el('h2', '', title), icon(symbol, 17));
  card.append(head, el('strong', 'metric-value ' + color, value), el('small', 'metric-detail', detail));
  return card;
}

function bySymbol(trades) {
  const panel = el('section', 'symbols');
  panel.append(el('h2', '', 'P&L by symbol'), el('p', 'panel-caption', 'Top symbols by absolute net result'));
  const totals = new Map();
  for (const trade of trades) {
    if (trade.exit !== null) totals.set(trade.symbol, (totals.get(trade.symbol) ?? 0) + pnl(trade));
  }
  const ranked = [...totals].sort((a,b) => Math.abs(b[1]) - Math.abs(a[1]) || a[0].localeCompare(b[0])).slice(0, 5);
  if (!ranked.length) panel.append(el('p', 'view-empty', 'Close a trade to see its symbol performance.'));
  const list = el('ul', 'symbol-list');
  for (const [symbol, value] of ranked) {
    const row = el('li', 'symbol-row');
    const head = el('div', 'symbol-head');
    head.append(el('strong', '', symbol), el('span', value < 0 ? 'negative' : 'positive', signed.format(value)));
    const track = el('div', 'symbol-track');
    const bar = el('div', value < 0 ? 'bar-loss' : 'bar-win');
    bar.style.width = Math.abs(value) / (Math.abs(ranked[0][1]) || 1) * 100 + '%';
    track.append(bar);
    row.append(head, track);
    list.append(row);
  }
  panel.append(list);
  return panel;
}

export function renderOverview(container, trades, actions) {
  const summary = summarize(trades);
  const metrics = el('section', 'metrics');
  metrics.setAttribute('aria-label', 'All-time trading metrics');
  const results = trades.filter(t => t.exit !== null).map(pnl);
  const gains = results.reduce((sum, v) => sum + Math.max(0, v), 0);
  const losses = results.reduce((sum, v) => sum + Math.abs(Math.min(0, v)), 0);
  metrics.append(
    metric('Net realized P&L', signed.format(summary.net), 'All time · after fees', 'profit', summary.net < 0 ? 'negative' : summary.net > 0 ? 'positive' : ''),
    metric('Win rate', summary.closed ? number.format(Math.round(summary.winRate * 10) / 10) + '%' : '—', summary.wins + ' of ' + summary.closed + ' closed trades won', 'target'),
    metric('Profit factor', losses ? (gains / losses).toFixed(2) : gains ? '∞' : '—', 'Total gains / total losses', 'factor'),
    metric('Open positions', String(summary.open), trades.filter(t => t.exit === null && t.side === 'Long').length + ' long · ' + trades.filter(t => t.exit === null && t.side === 'Short').length + ' short', 'positions')
  );
  const analysis = el('div', 'analysis');
  const chart = el('div', 'chart-slot');
  analysis.append(chart, bySymbol(trades));
  const recent = el('div', 'journal-slot');
  container.replaceChildren(metrics, analysis, recent);
  renderChart(chart, trades);
  renderJournal(recent, { trades, compact: true, ...actions });
}

export function renderPositions(container, trades, onEdit) {
  const open = trades.filter(t => t.exit === null).sort((a,b) => b.opened.localeCompare(a.opened));
  const panel = el('section', 'positions-panel');
  const head = el('div', 'positions-head');
  head.append(el('h2', '', 'Open trades'), el('span', 'count', open.length));
  panel.append(head);
  if (!open.length) panel.append(el('p', 'view-empty', 'No open positions. Log a trade with an entry price to track it here.'));
  else {
    const wrap = el('div', 'positions-scroll');
    const table = el('table', 'positions-table');
    const header = table.createTHead().insertRow();
    for (const title of ['Symbol', 'Side', 'Entry date', 'Quantity', 'Entry price', 'Entry value', '']) {
      const cell = el('th', '', title);
      cell.scope = 'col';
      header.append(cell);
    }
    const body = table.createTBody();
    for (const t of open) {
      const tr = body.insertRow();
      const fields = [t.symbol, t.side, t.opened, number.format(t.quantity), usd.format(t.entry), usd.format(t.entry * t.quantity)];
      for (const value of fields) tr.insertCell().textContent = value;
      const edit = el('button', 'small-button', 'Manage');
      edit.setAttribute('aria-label', 'Manage ' + t.symbol + ' position');
      edit.addEventListener('click', () => onEdit(t));
      tr.insertCell().append(edit);
    }
    wrap.append(table);
    panel.append(wrap);
  }
  container.replaceChildren(panel);
}
