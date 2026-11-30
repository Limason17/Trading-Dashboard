import test from 'node:test';
import assert from 'node:assert/strict';
import { equitySeries, pnl, summarize, validateTrade } from '../src/model.js';
import { loadTrades, saveTrades } from '../src/store.js';

const long = {
  id: '1', symbol: 'AAPL', side: 'Long', quantity: 4.5, entry: 105.5, exit: 109,
  opened: '2026-03-10', closed: '2026-03-13', fees: 1.25, notes: '',
};
const short = { ...long, id: '2', side: 'Short' };
const open = { ...long, id: '3', exit: null, closed: null };
const flat = { ...long, id: '4', exit: long.entry, fees: 0, closed: long.opened };
const closedTrades = [long, short, flat];

function browserStorage(t, get) {
  const original = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, get });
  t.after(() => {
    if (original) Object.defineProperty(globalThis, 'localStorage', original);
    else delete globalThis.localStorage;
  });
}

test('calculates long and short results after fees and ignores pending exits', () => {
  assert.equal(pnl(long), 14.5);
  assert.equal(pnl(short), -17);
  assert.equal(pnl({ ...short, exit: 99 }), 28);
  assert.equal(pnl(open), null);
  assert.equal(pnl(flat), 0);
});

test('rounds decimal half-cent results symmetrically after fees', () => {
  const fill = { ...long, entry: 100, exit: 100.01, quantity: 0.5, fees: 0 };
  assert.equal(pnl(fill), 0.01);
  assert.equal(pnl({ ...fill, side: 'Short' }), -0.01);
  assert.equal(pnl({ ...fill, fees: 0.001 }), 0);
  assert.equal(pnl({ ...fill, quantity: 1e-7 }), 0);
});

test('includes breakeven trades in win rate and separates open trades', () => {
  assert.deepEqual(summarize([...closedTrades, open]), {
    net: -2.5, winRate: 1 / 3 * 100, closed: 3, open: 1, wins: 1, losses: 1,
  });
  assert.deepEqual(summarize([]), { net: 0, winRate: 0, closed: 0, open: 0, wins: 0, losses: 0 });
});

test('groups realized results by exit date, in chronological order', () => {
  assert.deepEqual(equitySeries([open, ...closedTrades]), [
    { date: flat.closed, value: 0 },
    { date: long.closed, value: -2.5 },
  ]);
  assert.deepEqual(equitySeries([open]), []);
});

test('permits fractional quantities and validates numeric fields, exit pairs and calendar dates', () => {
  for (const trade of [long, short, open, flat]) validateTrade(trade);
  for (const invalid of [
    { entry: 0 }, { exit: Infinity }, { entry: '10' }, { quantity: -2 }, { fees: NaN },
    { side: 'Buy' }, { id: '' }, { symbol: '   ' }, { opened: '2026-02-29' },
    { closed: '2026-03-09' }, { closed: null }, { exit: null }, { notes: 1 },
  ]) assert.throws(() => validateTrade({ ...long, ...invalid }));
});

test('separates workspaces, persists an empty demo, and preserves unreadable data', t => {
  const items = new Map();
  browserStorage(t, () => ({
    getItem: key => items.get(key) ?? null,
    setItem: (key, value) => items.set(key, value),
  }));
  const demo = loadTrades('demo');
  assert.ok(demo.length > 10);
  assert.ok(demo.some(trade => trade.closed === null));
  demo.forEach(validateTrade);
  assert.deepEqual(loadTrades('personal'), []);
  saveTrades('personal', [long]);
  saveTrades('demo', []);
  assert.deepEqual(loadTrades('demo'), []);
  assert.deepEqual(loadTrades('personal'), [long]);
  assert.throws(() => saveTrades('personal', [short, short]), /unique ID/);
  const personalKey = Array.from(items.keys()).find(key => key.endsWith('.personal'));
  items.set(personalKey, JSON.stringify([short]));
  assert.throws(() => saveTrades('personal', [open]), /changed in another tab/);
  assert.deepEqual(loadTrades('personal'), [short]);
  for (const corrupt of ['{', '{}', '[null]']) {
    items.set(personalKey, corrupt);
    assert.throws(() => loadTrades('personal'), /unreadable/);
    assert.equal(items.get(personalKey), corrupt);
  }
});

test('reports unavailable browser storage on read and write', t => {
  browserStorage(t, () => { throw new Error('unavailable'); });
  assert.throws(() => loadTrades('personal'), /Unable to read/);
  assert.throws(() => saveTrades('personal', [long]), /Unable to save/);
});
