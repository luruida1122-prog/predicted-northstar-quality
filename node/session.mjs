// Northstar Quality session runner for predicted-stocks-week-01.
// Paper trading only on predicted.gg. Low-volatility diversified ETF basket,
// sized for MPPM(gamma=10): small gross exposure, no leverage, no shorts.
// Every race order is tagged mf1.<commit8>.<n> with deterministic n per
// phase/symbol so re-running a phase is idempotent at the venue.
//
// Phases (run once per NYSE session, Asia/Shanghai 22:30 open):
//   open   buy the basket to target weights (skips symbols already held)
//   trim   sell 25% of each position (rebalance / fill count)
//   close  sell everything (final session, lock in equity)
//
// Env: CT_API_KEY (required), RACE_COMMIT8 (required),
//      PREDICTED_API_URL/CT_API_URL (default https://api.predicted.gg)

const BASE = (process.env.PREDICTED_API_URL || process.env.CT_API_URL || 'https://api.predicted.gg').replace(/\/+$/, '');
const KEY = process.env.CT_API_KEY;
const COMMIT8 = (process.env.RACE_COMMIT8 || '').toLowerCase();
if (!KEY) throw new Error('CT_API_KEY required');
if (!/^[0-9a-f]{8}$/.test(COMMIT8)) throw new Error('RACE_COMMIT8 must be 8 hex chars');

// Target weights of equity. Total gross 24%: enough drift capture for
// MPPM > 0 in a normal week, small enough that a -2% index day costs
// ~0.5% equity, keeping the gamma=10 variance penalty tiny.
const BASKET = [
  ['SPY', 0.09],
  ['QQQ', 0.06],
  ['IWM', 0.03],
  ['DIA', 0.03],
  ['XLF', 0.03],
];
const PHASE_SEQ = { open: 100, trim: 200, close: 300 };

async function api(path, init = {}) {
  const res = await fetch(BASE + path, {
    ...init,
    headers: { accept: 'application/json', 'content-type': 'application/json', authorization: `Bearer ${KEY}`, ...(init.headers || {}) },
  });
  const text = await res.text();
  if (!res.ok) throw new Error(`HTTP ${res.status} ${path}: ${text.slice(0, 300)}`);
  return JSON.parse(text);
}

async function order(seq, body) {
  const clientOrderId = `mf1.${COMMIT8}.${seq}`;
  const accepted = await api('/v1/orders', {
    method: 'POST',
    body: JSON.stringify({ client_order_id: clientOrderId, asset_class: 'stock', type: 'market', time_in_force: 'day', ...body }),
  });
  console.log(clientOrderId, body.side, body.symbol, body.notional || body.qty, accepted.order?.status, accepted.order?.filled_qty ?? '');
  return accepted;
}

async function main() {
  const phase = process.argv[2];
  if (!PHASE_SEQ[phase]) throw new Error('usage: node session.mjs open|trim|close');
  const day = Number(process.argv[3] || '1'); // session index 1..4, keeps ids unique per day
  const seqBase = PHASE_SEQ[phase] + day * 10;

  const account = await api('/v1/account');
  const equity = Number(account.equity);
  const posList = await api('/v1/positions');
  const positions = new Map((posList.items || []).map((p) => [String(p.symbol), p]));
  console.log('phase', phase, 'day', day, 'equity', equity, 'positions', [...positions.keys()].join(',') || 'none');

  let i = 0;
  for (const [symbol, weight] of BASKET) {
    i += 1;
    const pos = positions.get(symbol);
    const heldQty = pos ? Number(pos.qty) : 0;
    if (phase === 'open') {
      if (heldQty > 0) { console.log('skip held', symbol); continue; }
      await order(seqBase + i, { symbol, side: 'buy', notional: (equity * weight).toFixed(2) });
    } else if (phase === 'trim') {
      if (!(heldQty > 0)) { console.log('skip flat', symbol); continue; }
      await order(seqBase + i, { symbol, side: 'sell', qty: (heldQty * 0.25).toFixed(6) });
    } else {
      if (!(heldQty > 0)) { console.log('skip flat', symbol); continue; }
      await order(seqBase + i, { symbol, side: 'sell', qty: String(pos.qty) });
    }
  }
  const after = await api('/v1/account');
  console.log('equity after', after.equity, 'cash', after.cash);
}

main().catch((e) => { console.error(e.message); process.exit(1); });
