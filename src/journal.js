import { pnl, validateTrade } from './model.js';

const price = new Intl.NumberFormat('en-US', {
  style: 'currency', currency: 'USD', minimumFractionDigits: 2, maximumFractionDigits: 4,
});
const profit = new Intl.NumberFormat('en-US', {
  style: 'currency', currency: 'USD', signDisplay: 'exceptZero',
});
const quantity = new Intl.NumberFormat('en-US', { maximumFractionDigits: 8 });
const dateLabel = new Intl.DateTimeFormat('en-US', {
  month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC',
});

function element(tag, className, value) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (value !== undefined) node.textContent = value;
  return node;
}

function button(label, className, onClick) {
  const control = element('button', className, label);
  control.type = 'button';
  control.addEventListener('click', onClick);
  return control;
}

function icon(name) {
  const paths = {
    edit: 'm15 5 4 4 M5 19l4-1 11-11a2.8 2.8 0 0 0-4-4L5 14z',
    close: 'm6 6 12 12 M18 6 6 18',
    search: 'M15.5 15.5 21 21 M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0Z',
  };
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('fill', 'none');
  svg.setAttribute('stroke', 'currentColor');
  svg.setAttribute('stroke-width', '1.7');
  svg.setAttribute('stroke-linecap', 'round');
  svg.setAttribute('stroke-linejoin', 'round');
  svg.setAttribute('aria-hidden', 'true');
  const path = document.createElementNS(ns, 'path');
  path.setAttribute('d', paths[name]);
  svg.append(path);
  return svg;
}

function cell(row, className, value) {
  const node = element('td', className, value);
  row.append(node);
  return node;
}

function tradeRow(trade, onEdit) {
  const row = element('tr');
  const symbol = button(trade.symbol, 'journal-symbol', () => onEdit(trade));
  symbol.title = 'Edit ' + trade.symbol + ' trade';
  cell(row).append(symbol);
  const short = trade.side === 'Short';
  const side = element('span', 'journal-side' + (short ? ' short' : ''), trade.side);
  cell(row).append(side);
  cell(row, 'journal-date', dateLabel.format(new Date(trade.opened + 'T00:00:00Z')));
  cell(row, 'journal-number journal-quantity', quantity.format(trade.quantity));
  cell(row, 'journal-number journal-price', price.format(trade.entry));
  const result = pnl(trade);
  const resultStyle = result > 0 ? ' gain' : result < 0 ? ' loss' : '';
  cell(row, 'journal-number journal-result' + resultStyle, result === null ? '—' : profit.format(result));
  const state = trade.exit === null ? 'Open' : 'Closed';
  cell(row).append(element('span', 'journal-status ' + state.toLowerCase(), state));
  const edit = button('', 'journal-icon-button', () => onEdit(trade));
  edit.setAttribute('aria-label', 'Edit ' + trade.symbol + ' trade opened ' + trade.opened);
  edit.append(icon('edit'));
  cell(row, 'journal-actions').append(edit);
  return row;
}

export function renderJournal(container, { trades, compact = false, onViewAll, onEdit }) {
  const panel = element('section', 'journal-panel');
  const header = element('div', 'journal-heading');
  const title = compact ? 'Recent trades' : 'Trade history';
  header.append(element('h2', '', title));
  if (compact) header.append(button('View all trades', 'journal-link', onViewAll));
  panel.append(header);

  const tradeList = [...trades].reverse().sort((a, b) =>
    (b.closed || b.opened).localeCompare(a.closed || a.opened));
  const tableWrap = element('div', 'journal-scroll');
  const table = element('table', 'journal-table');
  table.setAttribute('aria-label', title);
  const tableHead = table.createTHead().insertRow();
  for (const [label, style] of [
    ['Symbol', ''], ['Side', ''], ['Opened', 'journal-date'], ['Quantity', 'journal-number journal-quantity'],
    ['Entry price', 'journal-number journal-price'], ['Net P&L', 'journal-number'], ['Status', ''], ['Edit', 'journal-actions'],
  ]) {
    const th = element('th', style, label);
    th.scope = 'col';
    if (label === 'Edit') th.replaceChildren(element('span', 'journal-sr-only', label));
    tableHead.append(th);
  }
  const body = table.createTBody();
  tableWrap.append(table);
  let status = 'All trades';
  let query = '';
  const count = element('span', 'journal-sr-only');
  count.setAttribute('role', 'status');
  const empty = element('div', 'journal-empty');
  function update() {
    const filtered = tradeList.filter(trade =>
      (status === 'All trades' || (status === 'Open') === (trade.exit === null)) &&
      trade.symbol.toLowerCase().includes(query));
    const visible = compact ? filtered.slice(0, 5) : filtered;
    body.replaceChildren(...visible.map(trade => tradeRow(trade, onEdit)));
    tableWrap.hidden = !visible.length;
    empty.hidden = visible.length > 0;
    empty.textContent = trades.length ? 'No trades match your filters.' : 'Your recorded trades will appear here.';
    count.textContent = visible.length + (visible.length === 1 ? ' trade shown' : ' trades shown');
  }
  if (!compact) {
    const toolbar = element('div', 'journal-toolbar');
    const filters = element('div', 'journal-filters');
    filters.setAttribute('role', 'group');
    filters.setAttribute('aria-label', 'Trade status');
    for (const label of ['All trades', 'Open', 'Closed']) {
      const filter = button(label, '', () => {
        status = label;
        for (const child of filters.children) child.setAttribute('aria-pressed', String(child === filter));
        update();
      });
      filter.setAttribute('aria-pressed', String(status === label));
      filters.append(filter);
    }
    const searchLabel = element('label', 'journal-search');
    const search = element('input');
    search.type = 'search';
    search.placeholder = 'Search symbol';
    search.setAttribute('aria-label', 'Search trades by symbol');
    search.addEventListener('input', () => { query = search.value.trim().toLowerCase(); update(); });
    searchLabel.append(icon('search'), search);
    toolbar.append(filters, searchLabel);
    panel.append(toolbar);
  }
  panel.append(tableWrap, empty, count);
  update();
  container.replaceChildren(panel);
}

function localDay() {
  const now = new Date();
  return [now.getFullYear(), String(now.getMonth() + 1).padStart(2, '0'),
    String(now.getDate()).padStart(2, '0')].join('-');
}

export function openTradeEditor({ trade, onSave, onDelete }) {
  const dialog = element('dialog', 'trade-dialog');
  const titleId = 'trade-title-' + crypto.randomUUID();
  dialog.setAttribute('aria-labelledby', titleId);
  const form = element('form');
  form.noValidate = true;
  const header = element('div', 'trade-header');
  const title = element('h2', '', trade ? 'Edit trade' : 'New trade');
  title.id = titleId;
  const dismiss = button('', 'journal-icon-button', () => dialog.close());
  dismiss.setAttribute('aria-label', 'Close dialog');
  dismiss.append(icon('close'));
  header.append(title, dismiss);
  const grid = element('div', 'trade-fields');
  function field(label, control, name, value, wide = false) {
    const wrapper = element('label', 'trade-field' + (wide ? ' wide' : ''));
    control.name = name;
    control.value = value ?? '';
    wrapper.append(element('span', '', label), control);
    grid.append(wrapper);
    return control;
  }
  function input(label, name, type, value, required = true) {
    const control = element('input');
    control.type = type;
    control.required = required;
    if (type === 'number') { control.step = 'any'; control.min = '0'; }
    return field(label, control, name, value);
  }
  function select(label, name, choices, value) {
    const control = element('select');
    for (const choice of choices) control.append(element('option', '', choice));
    return field(label, control, name, value);
  }
  const symbol = input('Symbol', 'symbol', 'text', trade?.symbol);
  symbol.autocomplete = 'off';
  symbol.autofocus = true;
  symbol.placeholder = 'e.g. AAPL';
  const side = select('Side', 'side', ['Long', 'Short'], trade?.side ?? 'Long');
  const size = input('Quantity', 'quantity', 'number', trade?.quantity);
  const entry = input('Entry price (USD)', 'entry', 'number', trade?.entry);
  const opened = input('Open date', 'opened', 'date', trade?.opened ?? localDay());
  const fees = input('Total fees (USD)', 'fees', 'number', trade?.fees ?? 0);
  const state = select('Trade status', 'status', ['Open', 'Closed'], trade?.exit != null ? 'Closed' : 'Open');
  state.parentElement.classList.add('wide');
  const exit = input('Exit price (USD)', 'exit', 'number', trade?.exit);
  const closed = input('Close date', 'closed', 'date', trade?.closed ?? localDay());
  const notes = field('Notes (optional)', element('textarea'), 'notes', trade?.notes, true);
  notes.rows = 2;
  const error = element('p', 'trade-error');
  error.setAttribute('role', 'alert');
  const footer = element('div', 'trade-footer');
  const cancel = button('Cancel', 'trade-secondary', () => dialog.close());
  const save = element('button', 'trade-primary', 'Save trade');
  save.type = 'submit';
  footer.append(cancel, save);
  const confirm = element('div', 'trade-confirm');
  confirm.hidden = true;
  if (trade) {
    const keep = button('Keep trade', 'trade-secondary', () => {
      confirm.hidden = true;
      footer.hidden = false;
      remove.focus();
    });
    const remove = button('Delete trade', 'trade-delete', () => {
      confirm.hidden = false;
      footer.hidden = true;
      error.textContent = '';
      keep.focus();
    });
    const destroy = button('Delete trade', 'trade-danger', () => {
      try { onDelete(trade.id); dialog.close(); }
      catch (exception) { error.textContent = exception.message; }
    });
    confirm.append(element('p', '', 'Permanently delete this trade?'), keep, destroy);
    footer.prepend(remove);
  }
  function toggleExit() {
    const open = state.value === 'Open';
    for (const control of [exit, closed]) {
      control.disabled = open;
      control.parentElement.hidden = open;
    }
    closed.min = opened.value;
  }
  state.addEventListener('change', toggleExit);
  opened.addEventListener('input', toggleExit);
  toggleExit();
  form.append(header, grid, error, footer, confirm);
  form.addEventListener('submit', event => {
    event.preventDefault();
    if (!confirm.hidden) return;
    const record = {
      id: trade?.id ?? crypto.randomUUID(),
      symbol: symbol.value.trim().toUpperCase(), side: side.value,
      quantity: size.valueAsNumber, entry: entry.valueAsNumber,
      opened: opened.value, fees: fees.valueAsNumber,
      exit: exit.disabled ? null : exit.valueAsNumber, closed: closed.disabled ? null : closed.value,
      notes: notes.value.trim(),
    };
    try { validateTrade(record); onSave(record); dialog.close(); }
    catch (exception) { error.textContent = exception.message; }
  });
  dialog.addEventListener('close', () => dialog.remove(), { once: true });
  dialog.append(form);
  document.body.append(dialog);
  dialog.showModal();
  return dialog;
}
