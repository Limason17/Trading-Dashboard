const sides = new Set(['Long', 'Short']);

function validDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(value + 'T00:00:00Z');
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

function positiveNumber(value) {
  return Number.isFinite(value) && value > 0;
}

function decimal(value) {
  const [mantissa, exponent = '0'] = String(value).split('e');
  const [whole, fraction = ''] = mantissa.split('.');
  return { units: BigInt(whole + fraction), scale: fraction.length - Number(exponent) };
}

function unitsAt(value, scale) {
  return value.units * 10n ** BigInt(scale - value.scale);
}

function cents(trade) {
  // Preserve decimal prices and fractional shares until the final cent is rounded.
  const entry = decimal(trade.entry), exit = decimal(trade.exit);
  const quantity = decimal(trade.quantity), fees = decimal(trade.fees);
  const priceScale = Math.max(entry.scale, exit.scale);
  const movement = unitsAt(exit, priceScale) - unitsAt(entry, priceScale);
  const gross = {
    units: movement * quantity.units * (trade.side === 'Long' ? 1n : -1n),
    scale: priceScale + quantity.scale
  };
  const scale = Math.max(gross.scale, fees.scale, 2);
  const net = unitsAt(gross, scale) - unitsAt(fees, scale);
  const divisor = 10n ** BigInt(scale - 2);
  const magnitude = net < 0n ? -net : net;
  const rounded = (magnitude + divisor / 2n) / divisor;
  return Number(net < 0n ? -rounded : rounded);
}

export function validateTrade(trade) {
  if (!trade || typeof trade !== 'object') throw new Error('Invalid trade record.');
  if (typeof trade.id !== 'string' || !trade.id.trim()) throw new Error('The trade needs an ID.');
  if (typeof trade.symbol !== 'string' || !trade.symbol.trim()) throw new Error('Enter a ticker symbol.');
  if (!sides.has(trade.side)) throw new Error('Select Long or Short.');
  if (!positiveNumber(trade.quantity)) throw new Error('Quantity must be greater than zero.');
  if (!positiveNumber(trade.entry)) throw new Error('Entry price must be greater than zero.');
  if (!validDate(trade.opened)) throw new Error('Enter a valid entry date.');
  if (!Number.isFinite(trade.fees) || trade.fees < 0) throw new Error('Fees must be zero or greater.');
  if (typeof trade.notes !== 'string') throw new Error('Notes must be text.');
  if (trade.exit === null && trade.closed === null) return;
  if (!positiveNumber(trade.exit)) throw new Error('Enter an exit price greater than zero for a closed trade.');
  if (!validDate(trade.closed)) throw new Error('Enter a valid exit date for a closed trade.');
  if (trade.closed < trade.opened) throw new Error('Exit date must be on or after the entry date.');
  if (!Number.isSafeInteger(cents(trade))) throw new Error('The trade result exceeds the supported range.');
}

export function pnl(trade) {
  return trade.exit === null ? null : cents(trade) / 100;
}

export function summarize(trades) {
  let netCents = 0;
  let closed = 0;
  let wins = 0;
  let losses = 0;
  for (const trade of trades) {
    if (trade.exit === null) continue;
    const result = cents(trade);
    netCents += result;
    closed++;
    if (result > 0) wins++;
    if (result < 0) losses++;
  }
  const winRate = closed ? wins / closed * 100 : 0;
  return { net: netCents / 100, winRate, closed, open: trades.length - closed, wins, losses };
}

export function equitySeries(trades) {
  const daily = new Map();
  for (const trade of trades) {
    if (trade.exit === null) continue;
    daily.set(trade.closed, (daily.get(trade.closed) ?? 0) + cents(trade));
  }
  let cumulative = 0;
  return Array.from(daily.keys()).sort().map(date => {
    cumulative += daily.get(date);
    return { date, value: cumulative / 100 };
  });
}
