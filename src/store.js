import { validateTrade } from './model.js';

const loadedVersions = new Map();

// Each offset counts weekdays back from the latest weekday on this device.
// Prices, quantities and notes are fictional journal entries in USD.
const examples = [
  ['AAPL', 'Long', 30, 212.40, 217.70, 65, 62, 'Held the opening range retest.'],
  ['AMD', 'Short', 45, 162.20, 164.60, 61, 59, 'Closed after the prior high was reclaimed.'],
  ['SPY', 'Long', 12, 565.80, 579.40, 60, 56, 'Scaled out near the weekly high.'],
  ['MSFT', 'Long', 20, 412.50, 421.80, 55, 52, 'Entered after a pullback to support.'],
  ['NVDA', 'Long', 55, 132.10, 130.90, 51, 49, 'Stopped out on the second test.'],
  ['META', 'Short', 12, 565.30, 551.20, 50, 47, 'Covered at the previous session low.'],
  ['QQQ', 'Long', 25, 482.50, 490.60, 46, 42, 'Trend continuation after consolidation.'],
  ['AMZN', 'Long', 35, 204.40, 202.10, 41, 39, 'Range breakout failed.'],
  ['TSLA', 'Short', 22, 296.10, 301.40, 39, 37, 'Covered at the planned stop.'],
  ['GOOGL', 'Long', 40, 171.30, 178.00, 37, 33, 'Held through the first pullback.'],
  ['AMD', 'Long', 50, 166.80, 172.10, 32, 29, 'Exited into the afternoon rally.'],
  ['SPY', 'Short', 15, 590.20, 593.60, 28, 26, 'Closed when the range broke higher.'],
  ['NFLX', 'Long', 24, 97.30, 103.40, 26, 23, 'Took profit at the measured target.'],
  ['AAPL', 'Long', 45, 220.10, 224.30, 24, 20, 'Weekly support held.'],
  ['NVDA', 'Short', 50, 142.30, 144.80, 19, 16, 'Exited after the reversal.'],
  ['MSFT', 'Long', 30, 432.70, 440.90, 17, 14, 'Retest of the previous range high.'],
  ['META', 'Long', 16, 587.50, 596.90, 13, 11, 'Closed at the upper range boundary.'],
  ['AMZN', 'Short', 35, 209.20, 204.50, 11, 8, 'Covered on the first support test.'],
  ['QQQ', 'Long', 24, 496.90, 493.20, 8, 6, 'Stopped out after a gap lower.'],
  ['TSLA', 'Short', 26, 312.80, 304.20, 6, 4, 'Closed before the next session.'],
  ['NVDA', 'Long', 60, 146.50, 150.20, 4, 2, 'Took profit before the close.'],
  ['AMD', 'Long', 40, 174.60, null, 3, null, 'Following the breakout on daily closes.'],
  ['AAPL', 'Long', 30, 228.40, 232.70, 2, 1, 'Closed at the planned target.'],
  ['SPY', 'Short', 12, 602.80, null, 1, null, 'Watching the prior session high.'],
];

function recentWeekdays(count) {
  const day = new Date();
  const dates = [];
  while (dates.length < count) {
    if (day.getDay() !== 0 && day.getDay() !== 6) {
      const month = String(day.getMonth() + 1).padStart(2, '0');
      const date = String(day.getDate()).padStart(2, '0');
      dates.push(day.getFullYear() + '-' + month + '-' + date);
    }
    day.setDate(day.getDate() - 1);
  }
  return dates;
}

function demoTrades() {
  const dates = recentWeekdays(66);
  return examples.map(([symbol, side, quantity, entry, exit, opened, closed, notes], i) => ({
    id: 'demo-' + (i + 1), symbol, side, quantity, entry, exit, opened: dates[opened],
    closed: closed === null ? null : dates[closed], fees: closed === null ? 1 : 2, notes,
  }));
}

function key(mode) {
  if (mode !== 'demo' && mode !== 'personal') throw new Error('Unknown workspace.');
  return 'trading-dashboard.v1.' + mode;
}

function validateJournal(trades) {
  if (!Array.isArray(trades)) throw new Error('Expected a list of trades.');
  const ids = new Set();
  for (const trade of trades) {
    validateTrade(trade);
    if (ids.has(trade.id)) throw new Error('Each trade must have a unique ID.');
    ids.add(trade.id);
  }
}

export function loadTrades(mode) {
  const storageKey = key(mode);
  let raw;
  try {
    raw = localStorage.getItem(storageKey);
  } catch {
    throw new Error('Unable to read this workspace. Allow browser storage and try again.');
  }
  if (raw === null) {
    loadedVersions.set(storageKey, null);
    return mode === 'demo' ? demoTrades() : [];
  }
  try {
    const trades = JSON.parse(raw);
    validateJournal(trades);
    loadedVersions.set(storageKey, raw);
    return trades;
  } catch {
    throw new Error('The saved workspace contains unreadable trade data. Its contents have been preserved.');
  }
}

export function saveTrades(mode, trades) {
  const storageKey = key(mode);
  validateJournal(trades);
  let current;
  try {
    current = localStorage.getItem(storageKey);
  } catch {
    throw new Error('Unable to save changes. Allow browser storage and try again.');
  }
  if (current !== (loadedVersions.get(storageKey) ?? null)) {
    throw new Error('This workspace changed in another tab. Reload before saving.');
  }
  const updated = JSON.stringify(trades);
  try {
    localStorage.setItem(storageKey, updated);
  } catch {
    throw new Error('Unable to save changes. Check available browser storage and try again.');
  }
  loadedVersions.set(storageKey, updated);
}
