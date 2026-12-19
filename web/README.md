# Web — Market Intelligence v2

Demo dashboard for Forex and Gold practice plus **Market Intelligence**, **Market Watch**, and enhanced **paper trading**. No broker passwords, no live execution, no service role keys in the client.

```text
cd web
npm install
npm test
npm run dev
```

Open the site → **Open workspace**. Practice balance starts at $10,000.

## Sections

| Section | Routes |
| --- | --- |
| Market Intelligence | `/app/intelligence`, chart, strength, sessions, signals, calendar, alerts |
| Market Watch | `/app/watch` |
| Practice Trading | `/app/practice/dashboard`, practice desk, paper positions, analytics, risk, accounts |

TradingView widgets are **display only**. Paper fills and Signal Centre use `/api/market/*` — never widget DOM prices.

## Environment variables (server only)

| Variable | Required | Purpose |
| --- | --- | --- |
| `TWELVE_DATA_API_KEY` | No | Twelve Data REST quotes/bars; when unset, deterministic **stub** provider is used |

Never expose `TWELVE_DATA_API_KEY` to the browser. Labels remain **indicative** until a commercial display plan is approved.

## Market API

- `GET /api/market/quotes?symbols=EURUSD,XAUUSD`
- `GET /api/market/bars?symbol=EURUSD&tf=H1&limit=200`
- `GET /api/market/meta`
- `GET /api/market/signals?tf=H1`

Rate limit: 8 requests/minute toward Twelve Data when keyed (Basic-tier guard).

Alerts evaluation: `POST /api/market/alerts/evaluate` with `{ rules, firedKeys, tf }` — shared logic in `src/lib/alerts-eval.ts`, dedupe by `(alertId, barTime)`.

## Operations

- **Stub provider:** Default without `TWELVE_DATA_API_KEY`; quotes/bars are deterministic for local dev and CI.
- **Cache:** In-memory TTL (quotes ~30s, bars ~5m); stale quotes flagged after 120s without update.
- **Research boundary:** Do not import `research/` into dashboard signal code; run `git diff research/` before release to confirm no research edits.
- **Practice state:** `data/demo-state.json` is migrated in place on read when legacy `paperTrades` exist; file is never truncated.
- **Tests:** `npm test` covers indicators, sessions DST edges, alert dedupe, sim PnL, store migration, cache/API contract, secrets scan.

## Data files

Practice state: `web/data/demo-state.json` (includes legacy `paperTrades` migration into `closedPositions`).

## Research boundary

Dashboard signals live under `web/src/server/signals/` and `web/src/lib/indicators/`. The Python `research/` tree and `fg-trend-*` artifacts are untouched by this app.