# System architecture

Status: proposed for Phase 1 review. This document defines structure, module boundaries, and interfaces. It does not authorize implementation of live trading.

## 1. Architectural goals

1. The MT5 Expert Advisor can open, protect, and halt trades using only terminal data and a locally cached license.
2. Research, execution, and the customer dashboard share a versioned specification, while each runs in its own runtime.
3. Broker differences (symbol suffix, contract size, tick value, filling mode, hedging vs netting) are handled at the edges, not inside signal math.
4. Secrets stay in server-side or machine-local stores. The browser never receives them.
5. Every order has a deterministic identity so retries cannot duplicate a fill.

## 2. Three planes

```mermaid
flowchart LR
  subgraph research [Research plane]
    PY[Python backtests]
    SPEC[Versioned JSON specs]
  end

  subgraph control [Control plane]
    WEB[Next.js dashboard]
    SB[Supabase Auth and Postgres]
    PAY[Paystack]
  end

  subgraph terminal [Execution plane]
    EA[MQL5 Expert Advisor]
    MT5[MT5 terminal and broker]
  end

  SPEC --> PY
  SPEC --> WEB
  SPEC --> EA
  WEB --> SB
  PAY --> SB
  WEB -->|license and config sync when online| EA
  EA --> MT5
  EA -->|best-effort diagnostics| SB
```

| Plane | Runtime | Responsibility |
| --- | --- | --- |
| Research | Python | Implement the strategy and risk specs against historical bars. Produce evidence and parity fixtures. Never sends brokerage orders. |
| Control | Next.js, Supabase, Paystack | Identity, subscription, signed licenses, configuration authoring, diagnostics display, operator actions. |
| Execution | MQL5 inside MT5 | Market data, indicators, signals, risk enforcement, orders, position protection, local license check, local logs. |

The control plane is authoritative for **entitlement and published configuration**. The execution plane is authoritative for **whether an order is safe to send right now**. If they disagree because the cloud is down, the EA follows the last valid local license and the stricter of local inputs and cached configuration, and it always applies hard risk ceilings.

## 3. Online and offline behavior

| Situation | New entries | Existing positions | License |
| --- | --- | --- | --- |
| Cloud reachable, license valid, mode allowed | Allowed after risk checks | Stops and take-profits maintained | Refresh cache |
| Cloud unreachable, cache inside grace window | Allowed after local risk checks | Stops and take-profits maintained | Use cached signature |
| License expired past grace, or live account with live disabled | Blocked | Stops remain; no widening of risk | Refuse new entries |
| Daily loss, drawdown, or loss-streak pause | Blocked | Managed according to the risk spec | Unchanged |
| Invalid symbol spec or sizing failure | That symbol blocked | Unaffected | Unchanged |

Proposed grace window: 72 hours from the last successful signature check. This value is an approval item.

## 4. Proposed folder structure

```text
ForexGold/
├── README.md
├── docs/
├── shared/
│   └── schemas/
│       ├── strategy-profile.schema.json
│       ├── risk-profile.schema.json
│       ├── license-payload.schema.json
│       └── diagnostic-event.schema.json
├── mql5/
│   ├── Experts/
│   │   └── ForexGold/
│   │       └── ForexGold.mq5          # composition root only
│   └── Include/
│       └── ForexGold/
│           ├── Common/                # types, result codes, clock, symbol identity
│           ├── MarketData/            # symbol resolve, bars, quotes, specs
│           ├── Indicators/            # EMA, RSI, MACD, ATR wrappers
│           ├── Strategy/              # signal rules, Forex/Gold profiles
│           ├── Risk/                  # sizing, limits, validation
│           ├── Execution/             # order send, filling mode, idempotency
│           ├── Positions/             # owned positions, SL integrity
│           ├── Licensing/             # signature check and grace cache
│           └── Logging/               # local journal and optional shipper
├── research/
│   ├── pyproject.toml
│   └── src/forexgold/
│       ├── data/
│       ├── indicators/
│       ├── strategy/
│       ├── risk/
│       ├── backtest/
│       └── parity/
├── web/
│   └── src/app/                       # Next.js App Router
│       ├── (public)/
│       ├── (dashboard)/
│       └── api/                       # only where a Route Handler is required
├── supabase/
│   ├── migrations/
│   └── functions/                     # Paystack webhook, license signer
└── infra/
    └── cloud-mt5/                     # later: isolation runbooks, no secrets
```

The Expert Advisor `.mq5` file wires modules together. Signal math does not call order-send APIs. The execution module does not invent signals.

## 5. Module responsibilities

### 5.1 Market data

- Map a logical instrument (`EURUSD`, `XAUUSD`) to the broker symbol (`EURUSD.m`, `XAUUSD.pro`, and similar).
- Read bars for M15, H1, and H4 using closed bars only for signals.
- Expose bid, ask, spread, and a snapshot of symbol specifications: digits, point, tick size, tick value, contract size, volume min/step/max, stops level, freeze level, filling modes, trade mode, and session quotes.
- Fail closed when the symbol is missing, trade is disabled, or required numeric specs are zero.

### 5.2 Indicators

- Provide EMA 20, EMA 50, RSI 14, MACD 12/26/9, and ATR 14 on a requested timeframe.
- Inputs are completed bars. The current forming bar is excluded from signal indicators.
- Return a typed snapshot so strategy code does not touch indicator handles directly.
- Python and MQL5 each implement this module. Parity tests compare snapshots on shared fixtures. Indicator libraries may differ internally; the snapshot contract may not.

### 5.3 Strategy signals

- Consume indicator snapshots and a strategy profile (Forex or Gold).
- Emit `flat`, `long`, or `short` plus the reasons each rule passed or failed.
- Emit a signal identity: logical symbol, timeframe, closed-bar open time, direction, strategy version.
- Stay free of account balance, lot size, and order objects.

### 5.4 Risk management

- Own position sizing, limit checks, and the trading pause state machine.
- Accept a signal and a market snapshot and return an order intent or a structured rejection.
- Enforce hard ceilings that dashboard input cannot relax.
- Persist day-start equity, equity peak, consecutive-loss count, and daily trade count in EA global variables or a local file keyed by account login and magic number.

### 5.5 Trade execution

- Translate an approved order intent into an MT5 request.
- Select filling mode from the symbol. Cap deviation. Require a non-zero stop.
- Stamp every request with the signal identity and strategy version.
- Before sending, query open positions and pending orders for that identity.
- Treat requotes and transient errors as retryable only when the signal identity is still absent.
- Return the broker ticket or a typed error. It does not recompute the signal.

### 5.6 Position management

- Track tickets opened by this EA magic number.
- On each tick, verify that a stop loss is still present and at least as protective as the stop the EA recorded.
- If a stop is missing, restore it. If restoration fails, log a critical diagnostic and block new entries.
- Apply daily-loss and drawdown flattening only when the risk profile says to flatten.
- Ignore manual positions that do not carry this magic number. Document this so customers know manual trades are outside EA limits.

### 5.7 Licensing

- Verify a compact signed payload: subject, plan, expiry, modes, max accounts, license id.
- Store the last valid payload and verification time locally.
- Expose `entriesAllowed(accountTradeMode)` to the composition root.
- Contain no broker secrets.

### 5.8 Logging and diagnostics

- Append structured local events: startup, symbol resolution, signal evaluation, risk rejection, order send, order result, stop restoration, license result, pause transitions.
- Include account login, server name, logical symbol, broker symbol, strategy version, and signal identity where relevant.
- Redact anything that looks like a password, API key, or full license signature private material. The public license id may be logged.
- Optionally POST batches to Supabase when online. Failure to ship must not block trading or risk protection.

## 6. Interfaces

These contracts are the proposal reviewers will approve. Names are stable; field types will be encoded in JSON Schema in Milestone 1.

### 6.1 Symbol snapshot

```text
SymbolSnapshot
  logicalSymbol          string      # EURUSD or XAUUSD
  brokerSymbol           string
  assetClass             forex | gold
  bid, ask, spreadPrice  number
  point, tickSize        number
  tickValueAccountCcy    number      # money per tick per 1.0 lot
  contractSize           number
  volumeMin, volumeStep, volumeMax
  stopsLevelPoints       integer
  freezeLevelPoints      integer
  fillingModes           list
  tradeAllowed           bool
  hedgingAccount         bool
```

### 6.2 Indicator snapshot

```text
IndicatorSnapshot
  timeframe              M15 | H1 | H4
  barOpenTime            datetime    # closed bar
  close                  number
  emaFast, emaSlow       number
  rsi                    number
  macdMain, macdSignal, macdHist
  macdHistPrevious       number
  atr                    number
```

### 6.3 Signal

```text
Signal
  version                string      # e.g. fg-trend-0.1.0
  identity               string      # stable hash input fields, see below
  logicalSymbol          string
  direction              long | short | flat
  barOpenTime            datetime
  reasons[]              { rule, passed, detail }
```

Signal identity input, joined in this order and hashed:

`strategyVersion | accountLogin | logicalSymbol | direction | barOpenTime`

The execution module refuses a second market order with the same identity.

### 6.4 Risk decision

```text
RiskDecision
  accepted               bool
  rejections[]           { code, detail }
  lots                   number
  entryReference         number      # ask for long, bid for short
  stopLoss               number
  takeProfit             number
  riskAmountAccountCcy   number
  stopDistancePrice      number
  profileVersion         string
```

Rejection codes (initial set): `LICENSE`, `LIVE_DISABLED`, `PAUSED`, `DAILY_LOSS`, `DRAWDOWN`, `MAX_POSITIONS`, `MAX_TRADES_DAY`, `SPREAD`, `STOP_DISTANCE`, `SIZING`, `SYMBOL_SPEC`, `DUPLICATE`, `SESSION`, `ATR_FILTER`, `DIRECTION_FLAT`.

### 6.5 Order intent and result

```text
OrderIntent
  brokerSymbol, direction, lots, stopLoss, takeProfit
  magic, signalIdentity, comment, maxDeviationPoints

OrderResult
  ok, ticket, retcode, retcodeText, filledPrice
```

### 6.6 License payload

```text
LicensePayload
  licenseId, userId, plan
  exp                        unix time
  modes                      demo | live | demo_and_live
  maxAccounts                integer
  graceHours                 integer
```

Signed as compact binary or JWS (Ed25519). The EA embeds only the public key. Exact envelope is chosen in the licensing milestone; the security properties above are fixed.

### 6.7 Diagnostic event

```text
DiagnosticEvent
  ts, level, module, event
  accountLogin, brokerServer
  logicalSymbol, brokerSymbol
  strategyVersion, signalIdentity
  detail                     object with no secrets
```

## 7. Control-plane data model (proposed)

Postgres tables, all protected by row-level security except operator-only tables:

| Table | Purpose |
| --- | --- |
| `profiles` | User profile. No broker passwords. |
| `plans` | Paystack plan mapping and entitlements. |
| `subscriptions` | Provider reference, status, current period end. |
| `licenses` | Issued license id, expiry, mode, status. Signature produced server-side. |
| `mt5_accounts` | Login, broker name, demo/live flag reported by EA. Unique per user. |
| `config_profiles` | Versioned strategy and risk JSON the user is allowed to publish. |
| `audit_log` | Configuration, license, and admin changes. |
| `diagnostic_events` | Optional shipped EA events. Insert via a narrow policy. |

Paystack webhook processing updates `subscriptions` and then issues or revokes `licenses` in the same idempotent flow keyed by Paystack event id.

## 8. Dashboard surfaces

| Route (proposed) | Role |
| --- | --- |
| `/login` | Supabase Auth |
| `/app` | License and subscription summary |
| `/app/config` | Strategy and risk forms bounded by schema |
| `/app/accounts` | MT5 login and broker name only |
| `/app/diagnostics` | Heartbeat and recent events |
| `/app/download` | Entitled EA artifact |
| `/app/billing` | Paystack checkout and portal return |
| `/operator` | Suspend license, read audit log |

## 9. Security architecture

- **Browser.** Anon Supabase key and user JWT only. No service role, no Paystack secret, no signing key, no brokerage password field anywhere in the UI.
- **Signing.** License private key lives in the Supabase edge function secret store or a successor KMS. Rotation is a later milestone; the payload includes a key id.
- **Webhook.** Verify Paystack signature. Store processed event ids. Ignore duplicates.
- **EA.** Public key pinned in the build. Reject malformed payloads. Cache the payload, not a reusable bearer that can call other APIs.
- **Cloud MT5 (later).** One customer per isolated environment. Trade credentials exist only in that environment's secret store and the MT5 terminal. They are not columns in `mt5_accounts`.
- **Duplicate orders.** Signal identity checked against positions and the local order journal before `OrderSend`.
- **Audit.** Configuration publishes, license lifecycle, pause overrides, and order results are reconstructable from local logs plus `audit_log` and `diagnostic_events`.
- **Tamper expectation.** A determined person can patch a local EA. Commercial control of local installs is therefore license-and-legal based, while managed cloud terminals are the stronger control boundary. The architecture does not pretend client-side checks are unbreakable. Server-side entitlement still gates downloads, cloud terminals, and support.

## 10. Composition root sequence

On each new M15 bar close, for each configured logical symbol:

1. Licensing module reports whether new entries are allowed.
2. Market data resolves the broker symbol and builds a snapshot.
3. Indicators build M15, H1, and H4 snapshots from closed bars.
4. Strategy emits a signal.
5. If direction is flat, log reasons and continue.
6. Risk returns a decision.
7. Execution sends only an accepted decision whose identity is new.
8. Position management verifies stops on every tick, independent of steps 1–7.

Position management and the local loss limits run even when step 1 blocks new entries.

## 11. Parity rule

A strategy version is eligible for an execution milestone only when:

- JSON schemas for that version are frozen.
- Python and MQL5 indicator fixtures match within a documented tolerance (price indicators: exact to symbol digits; oscillators: 1e-4 relative unless a fixture says otherwise).
- The same fixture set produces the same direction and the same rejection codes for risk cases that do not depend on live broker microstructure.

Backtest profit is not a parity criterion.

## 12. Decisions requested in this review

| ID | Proposal | Why it is explicit |
| --- | --- | --- |
| AD-01 | One EA instance manages the full symbol list so daily loss, drawdown, and trade counts are account-wide. | Per-chart EAs would each keep a separate counter unless extra shared state is built. |
| AD-02 | Offline grace is 72 hours. | Balances weekend broker connectivity with a bounded subscription lapse. |
| AD-03 | Monorepo with `mql5`, `research`, `web`, `supabase`, `shared`. | One specification version moves with the EA and the dashboard. |
| AD-04 | Signals use closed bars only. | Avoids forming-bar repaint in research vs live comparisons. |
| AD-05 | Ed25519 signed license payload verified in the EA. | Public-key check works offline. |
| AD-06 | Manual positions without the EA magic number are outside EA risk limits. | Prevents the EA from closing a customer's unrelated trades. |

Reviewers can accept these defaults or replace them before Milestone 1.
