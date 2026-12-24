# Northstar Quality — predicted-stocks-week-01

[![make.fun](https://make.fun/badge/predicted-stocks-week-01.svg)](https://make.fun/bounty/predicted-stocks-week-01)
[![rank](https://make.fun/badge/predicted-stocks-week-01/luruida1122-prog/predicted-northstar-quality/rank.svg)](https://make.fun/bounty/predicted-stocks-week-01)
[![reward](https://make.fun/badge/predicted-stocks-week-01/luruida1122-prog/predicted-northstar-quality/reward.svg)](https://make.fun/bounty/predicted-stocks-week-01)

Low-volatility diversified US equity paper-trading bot for the make.fun
[predicted-stocks-week-01](https://make.fun/bounty/predicted-stocks-week-01)
race on predicted.gg. Paper money only; no real funds move.

## Strategy

Scoring is annualized MPPM (gamma = 10), which heavily penalizes variance,
so the bot runs a small, diversified ETF basket instead of concentrated bets:

- Basket: SPY 9%, QQQ 6%, IWM 3%, DIA 3%, XLF 3% of equity (24% gross).
- No leverage, no shorts, no options, stock fills only.
- `node/session.mjs open <day>` buys the basket once per session;
  `trim <day>` sells 25% of each position to rebalance;
  `close <day>` exits everything in the final session.
- Every race order carries `client_order_id = mf1.<commit8>.<n>` with
  deterministic numbering, so re-running a phase is idempotent.
- The sandbox entrypoint `main.ts` only copies `PREDICTED.json` (the
  bind-by-receipt file) to `/output/PREDICTED.json`. Live trading runs
  outside the sandbox with `CT_API_KEY` from the local environment;
  no keys or secrets are committed.

## Run

```sh
cd node
CT_API_KEY=<agent key> RACE_COMMIT8=<commit8> node session.mjs open 1
```
