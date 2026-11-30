import { equitySeries } from './model.js';

const day = 86400000;
const ranges = [['1M', 30], ['3M', 90], ['All', null]];
const svgNS = 'http://www.w3.org/2000/svg';
const dollars = new Intl.NumberFormat('en-US', {
  style: 'currency', currency: 'USD', signDisplay: 'exceptZero',
});
const dateLabel = new Intl.DateTimeFormat('en-US', {
  month: 'short', day: 'numeric', timeZone: 'UTC',
});
const fullDate = new Intl.DateTimeFormat('en-US', {
  month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC',
});
const monthYear = new Intl.DateTimeFormat('en-US', {
  month: 'short', year: 'numeric', timeZone: 'UTC',
});
let nextId = 0;

function element(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function svg(tag, attributes) {
  const node = document.createElementNS(svgNS, tag);
  for (const [key, value] of Object.entries(attributes)) node.setAttribute(key, value);
  return node;
}

// Use local calendar dates and a UTC day index so daylight saving time never shifts a label.
function today() {
  const now = new Date();
  return Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
}

function windowSeries(series, days) {
  if (!series.length) return [];
  const end = days ? today() : Math.max(today(), series.at(-1).time);
  const start = days ? end - (days - 1) * day : series[0].time;
  const baseline = series.filter(point => point.time < start).at(-1)?.value ?? 0;
  const points = series.filter(point => point.time >= start && point.time <= end)
    .map(point => ({ time: point.time, value: point.value - baseline }));
  if (!points.length) return [];
  if (points[0].time > start) points.unshift({ time: start, value: 0 });
  if (points.at(-1).time < end) points.push({ time: end, value: points.at(-1).value });
  return points;
}

function valueAxis(points) {
  let low = 0, high = 0;
  for (const { value } of points) {
    low = Math.min(value, low);
    high = Math.max(value, high);
  }
  const span = high - low || 1;
  const magnitude = 10 ** Math.floor(Math.log10(span / 3));
  const step = Math.max(.01, [1, 2, 2.5, 5, 10].map(n => n * magnitude).find(n => n >= span / 3));
  const bottom = Math.floor(low / step);
  const top = Math.max(bottom + 1, Math.ceil(high / step));
  return Array.from({ length: top - bottom + 1 }, (_, i) => (top - i) * step);
}

function plot(points, id) {
  const wrap = element('div', 'equity-plot');
  const axis = element('div', 'equity-y');
  const field = element('div', 'equity-field');
  const graph = svg('svg', { viewBox: '0 0 1000 200', preserveAspectRatio: 'none', 'aria-hidden': true });
  const ticks = valueAxis(points);
  const labels = new Intl.NumberFormat('en-US', {
    style: 'currency', currency: 'USD', notation: 'compact',
    minimumFractionDigits: 0, maximumFractionDigits: Math.abs(ticks[0] - ticks[1]) < 1 ? 2 : 1,
  });
  const minTime = points[0].time, maxTime = points.at(-1).time;
  const x = time => maxTime === minTime ? 500 : (time - minTime) / (maxTime - minTime) * 1000;
  const y = value => (ticks[0] - value) / (ticks[0] - ticks.at(-1)) * 200;
  for (const tick of ticks) {
    const label = element('span', '', labels.format(tick));
    label.style.top = `${y(tick) / 2}%`;
    axis.append(label);
    graph.append(svg('line', { x1: 0, x2: 1000, y1: y(tick), y2: y(tick), class: 'equity-grid' }));
  }
  const gradient = svg('linearGradient', { id, x1: 0, x2: 0, y1: 0, y2: 1 });
  gradient.append(svg('stop', { offset: 0, 'stop-color': 'currentColor', 'stop-opacity': '.26' }),
    svg('stop', { offset: 1, 'stop-color': 'currentColor', 'stop-opacity': '.015' }));
  const defs = svg('defs', {});
  defs.append(gradient);
  const path = points.map((p, i) => `${i ? 'L' : 'M'}${x(p.time).toFixed(2)},${y(p.value).toFixed(2)}`).join(' ');
  graph.append(defs,
    svg('path', { d: `${path} L${x(maxTime)},${y(0)} L${x(minTime)},${y(0)} Z`, fill: `url(#${id})` }),
    svg('path', { d: path, class: 'equity-line' }));
  const dates = element('div', 'equity-dates');
  const dateCount = maxTime === minTime ? 1 : Math.min(5, 1 + Math.round((maxTime - minTime) / day));
  const formatDate = maxTime - minTime > 365 * day ? monthYear : dateLabel;
  for (let i = 0; i < dateCount; i++) {
    const time = minTime + Math.round((maxTime - minTime) / day * i / Math.max(1, dateCount - 1)) * day;
    dates.append(element('span', '', formatDate.format(time)));
  }
  if (dateCount === 1) dates.classList.add('equity-single-date');

  const dot = element('span', 'equity-dot');
  const cursor = element('span', 'equity-cursor');
  const tip = element('div', 'equity-tip');
  const tipDate = element('span'), tipValue = element('strong');
  tip.append(tipDate, tipValue);
  tip.setAttribute('aria-hidden', 'true');
  field.append(graph, cursor, dot, tip);
  field.tabIndex = 0;
  field.setAttribute('role', 'slider');
  field.setAttribute('aria-label', 'Cumulative realized profit and loss by date');
  field.setAttribute('aria-valuemin', '1');
  field.setAttribute('aria-valuemax', String(points.length));
  let selected = points.length - 1;
  function inspect(index, show = true) {
    selected = index;
    const point = points[index];
    const px = x(point.time) / 10, py = y(point.value) / 2;
    field.style.setProperty('--equity-x', `${px}%`);
    field.style.setProperty('--equity-y', `${py}%`);
    field.classList.toggle('equity-inspecting', show);
    tipDate.textContent = fullDate.format(point.time);
    tipValue.textContent = dollars.format(point.value);
    field.setAttribute('aria-valuenow', String(index + 1));
    field.setAttribute('aria-valuetext', `${tipDate.textContent}, ${tipValue.textContent}`);
  }
  function pointAt(event) {
    const rect = field.getBoundingClientRect();
    const target = minTime + (maxTime - minTime) * (event.clientX - rect.left) / rect.width;
    let index = 0;
    while (index + 1 < points.length && target > (points[index].time + points[index + 1].time) / 2) index++;
    inspect(index);
  }
  field.addEventListener('pointermove', pointAt);
  field.addEventListener('pointerdown', pointAt);
  field.addEventListener('pointerleave', () => {
    if (document.activeElement !== field) inspect(points.length - 1, false);
  });
  field.addEventListener('focus', () => inspect(selected));
  field.addEventListener('blur', () => inspect(points.length - 1, false));
  field.addEventListener('keydown', event => {
    const offsets = { ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1 };
    let index;
    if (Object.hasOwn(offsets, event.key)) index = selected + offsets[event.key];
    else if (event.key === 'Home') index = 0;
    else if (event.key === 'End') index = points.length - 1;
    else return;
    event.preventDefault();
    inspect(Math.max(0, Math.min(points.length - 1, index)));
  });
  inspect(selected, false);
  wrap.append(axis, field, dates);
  return wrap;
}

export function renderChart(container, trades) {
  const id = `equity-gradient-${++nextId}`;
  const series = equitySeries(trades).map(p => ({ time: Date.parse(p.date + 'T00:00:00Z'), value: p.value }));
  const panel = element('section', 'equity-panel');
  const header = element('div', 'equity-header');
  const heading = element('h2', '', 'Cumulative P&L');
  const controls = element('div', 'equity-ranges');
  controls.setAttribute('role', 'group');
  controls.setAttribute('aria-label', 'Chart date range');
  const stat = element('div', 'equity-stat');
  const amount = element('strong');
  const caption = element('span');
  stat.append(amount, caption);
  const body = element('div', 'equity-body');
  function selectRange(days) {
    const points = windowSeries(series, days);
    const value = points.at(-1)?.value ?? 0;
    panel.classList.toggle('equity-negative', value < 0);
    amount.textContent = dollars.format(value);
    caption.textContent = days ? `Last ${days} days` : 'All time';
    ranges.forEach(([, length], i) => controls.children[i].setAttribute('aria-pressed', String(length === days)));
    body.replaceChildren(points.length ? plot(points, id) :
      element('p', 'equity-empty', series.length ? 'No trades closed in this period.' : 'Close a trade to see your P&L over time.'));
  }
  for (const [name, days] of ranges) {
    const button = element('button', '', name);
    button.type = 'button';
    button.setAttribute('aria-label', days ? `Last ${days} days` : 'All time');
    button.addEventListener('click', () => selectRange(days));
    controls.append(button);
  }
  header.append(heading, controls);
  panel.append(header, stat, body);
  selectRange(90);
  container.replaceChildren(panel);
}
