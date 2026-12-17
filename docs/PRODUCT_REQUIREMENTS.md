# Product requirements

Status: proposed for Phase 1 review. Requirement IDs in this document are the traceability baseline for later milestones.

## 1. Purpose

ForexGold is a commercial product that automates trading of selected Forex pairs and XAUUSD on MetaTrader 5. Customers run a licensed Expert Advisor on their own terminal, or later in a ForexGold-managed isolated terminal. A web dashboard manages subscription, license, configuration, and diagnostics.

This product is a new system. It has its own repository, database, authentication project, payment account, and deployment. It does not share code or infrastructure with any prior assistant product.

## 2. Users

| Actor | Need |
| --- | --- |
| Subscriber | Configure risk and strategy presets, download or activate the EA, see license status and trading diagnostics. |
| Operator | Support accounts, inspect audit logs, suspend licenses, manage plans. |
| Expert Advisor | Trade and protect risk on the MT5 terminal with or without a live connection to ForexGold cloud services. |
| Researcher | Run the same versioned strategy specification in Python backtests before any execution milestone. |

## 3. In scope for the product

- Local MT5 deployment via a downloadable Expert Advisor.
- A later managed-cloud deployment where each customer MT5 environment is isolated.
- Demo and live trading modes, with live trading disabled by default.
- User-configurable strategy and risk parameters within hard safety bounds.
- Web dashboard for account, subscription, configuration, and logs.
- Subscription licensing and account management.
- Initial symbols: EURUSD, GBPUSD, USDJPY, AUDUSD, USDCAD, USDCHF, NZDUSD, EURJPY, GBPJPY, XAUUSD.
- Broker suffix handling and broker-specific instrument specifications.
- Separate Forex and Gold parameter sets.
- Mandatory backtesting and forward-testing gates.

## 4. Out of scope until a later approved milestone

- Enabling live trading for customers.
- Publishing any performance, win-rate, or profitability claim.
- Martingale, grid, averaging-down, or other loss-recovery position stacking.
- Copying trades from external signal providers.
- Collecting or storing brokerage passwords in the web application.
- Mobile native apps.
- Instruments beyond the initial ten symbols.
- Social trading, PAMM/MAM allocation, or multi-account trade copying.

## 5. Deployment modes

### 5.1 Local EA

The subscriber installs MetaTrader 5, attaches the licensed EA to a chart, and supplies a license key. Market data, signals, risk checks, order placement, and position protection all run inside the terminal.

### 5.2 Managed cloud MT5

A later milestone runs one isolated MT5 terminal per subscriber environment. Isolation means a dedicated OS user or machine, a dedicated terminal data folder, and a dedicated secret store. Terminals do not share trade credentials, files, or EA global variables.

The web application still does not ask for or persist the brokerage password. Credential entry for managed terminals happens inside the isolated worker secret store during a setup flow that is specified in the cloud milestone, not in the customer database.

## 6. Functional requirements

### 6.1 Accounts and access

| ID | Requirement |
| --- | --- |
| FR-ACC-01 | A person can create an account with Supabase Auth. |
| FR-ACC-02 | A subscriber can view and update profile details that are not brokerage secrets. |
| FR-ACC-03 | An operator role can suspend a subscriber's license without deleting audit history. |
| FR-ACC-04 | Each subscriber's rows are isolated with Postgres row-level security. |

### 6.2 Subscription and licensing

| ID | Requirement |
| --- | --- |
| FR-LIC-01 | Paid access is sold as a subscription through Paystack. |
| FR-LIC-02 | A successful, verified Paystack event activates or extends an entitlement. |
| FR-LIC-03 | The system issues a signed license that binds user, plan, expiry, allowed trading mode (demo, live, or both), and maximum linked MT5 accounts. |
| FR-LIC-04 | The EA validates the license locally using an embedded public key. |
| FR-LIC-05 | When the cloud is unreachable, the EA continues to manage risk and entries only while a previously validated license is inside its grace window. |
| FR-LIC-06 | When the license is expired beyond the grace window, the EA stops opening new trades and continues to enforce stop losses on positions it already owns. |
| FR-LIC-07 | Live entries require an explicit `EnableLiveTrading = true` input and a license that allows live mode. The shipped default input is false. |

### 6.3 Configuration

| ID | Requirement |
| --- | --- |
| FR-CFG-01 | Strategy parameters exist as a versioned specification with separate Forex and Gold profiles. |
| FR-CFG-02 | Risk parameters exist as a versioned specification. Values outside hard ceilings are rejected. |
| FR-CFG-03 | A subscriber can edit allowed parameters in the dashboard. |
| FR-CFG-04 | The EA can load a signed or checksummed configuration snapshot and can also run from local inputs when the dashboard is down. |
| FR-CFG-05 | Configuration changes are audited with actor, timestamp, old value, and new value. |

### 6.4 Trading

| ID | Requirement |
| --- | --- |
| FR-TRD-01 | The EA evaluates the strategy in [TRADING_STRATEGY.md](TRADING_STRATEGY.md) on closed bars. |
| FR-TRD-02 | The EA resolves broker symbols, including suffixes, and reads symbol specifications before sizing or sending an order. |
| FR-TRD-03 | The risk engine in [RISK_MANAGEMENT.md](RISK_MANAGEMENT.md) must accept a trade before the execution module sends it. |
| FR-TRD-04 | Every market order includes a stop loss. Orders that cannot carry a valid stop are not sent. |
| FR-TRD-05 | Take-profit is set from the configured reward multiple of stop distance. The initial testing default is 1:2. |
| FR-TRD-06 | The EA prevents duplicate orders for the same signal identity. |
| FR-TRD-07 | The EA distinguishes hedging and netting accounts and sizes/counts positions accordingly. |
| FR-TRD-08 | Demo accounts are the only accounts that may trade before the live-enablement milestone. On a real account the EA refuses new orders while live trading is disabled. |

### 6.5 Dashboard

| ID | Requirement |
| --- | --- |
| FR-WEB-01 | Authenticated home shows subscription status, license expiry, and trading mode entitlement. |
| FR-WEB-02 | A download or release page serves the EA build that matches the subscriber's entitled version. |
| FR-WEB-03 | Configuration screens edit strategy and risk profiles within published bounds. |
| FR-WEB-04 | A diagnostics view shows EA heartbeat, last license check, recent decisions, and rejected trades when the terminal has reported them. |
| FR-WEB-05 | The subscriber can record an MT5 account number and broker name for telemetry. The form has no password field. |
| FR-WEB-06 | A remote pause sets a flag the EA honors on its next successful sync. The local EA pause still works with no network. |

### 6.6 Research

| ID | Requirement |
| --- | --- |
| FR-RES-01 | Python research code implements the same versioned signal and risk specification as the EA. |
| FR-RES-02 | Backtests record symbol, timeframe, parameter version, spread assumption, and data source. |
| FR-RES-03 | Research output is labeled as research evidence. It is not a promise of live results. |
| FR-RES-04 | A parity checklist compares Python and MQL5 decisions on a frozen fixture set before an execution milestone. |

## 7. Non-functional requirements

| ID | Requirement |
| --- | --- |
| NFR-01 | The EA's order and risk path does not require the web app or cloud API to be reachable. |
| NFR-02 | License verification on the terminal uses a public key only. The signing private key stays in the backend secret store. |
| NFR-03 | Service-role keys, Paystack secrets, and broker credentials are never embedded in the Next.js client bundle or the EA source that ships to customers beyond the license public key. |
| NFR-04 | Trade and system actions the EA takes are written to a local diagnostic log that can be exported. Cloud log shipping is best-effort. |
| NFR-05 | Dashboard data access is denied by default and opened only through row-level security policies tied to the authenticated user. |
| NFR-06 | Paystack webhooks are verified by signature and processed idempotently. |
| NFR-07 | Strategy and risk parameter files are versioned. The EA records the version on every order comment or diagnostic record. |
| NFR-08 | Initial testing defaults match [RISK_MANAGEMENT.md](RISK_MANAGEMENT.md): 0.5% risk per trade, 2% daily loss, 10% maximum drawdown, 3 open positions, 5 trades per day, 1:2 reward multiple, pause after 3 consecutive losses. |
| NFR-09 | User-editable risk cannot exceed hard ceilings defined in the risk specification, even if a client tampers with a request. |
| NFR-10 | Clocks used for daily limits are the MT5 broker server trade-day, documented in diagnostics. Research backtests state which timezone they used. |

## 8. Operating constraints

- MetaTrader 5 build must support hedging or netting mode detection and the symbol specification fields required for position sizing.
- The EA is a single-chart or multi-symbol expert; the architecture proposes one EA instance that iterates the configured symbol list so risk limits are account-wide rather than per chart. This is an approval item in the architecture document.
- Internet on the trading machine may be limited to the broker. Product cloud access is optional for continued protection of open risk.
- Gold and Forex differ in spread, tick size, contract size, and trading hours. One shared numeric default for spread and stop distance is unsafe.

## 9. Compliance and customer communication

The product UI and documentation state that trading involves risk of loss, that past backtests are not live results, and that ForexGold does not provide personalized investment advice. Marketing pages must not claim a win rate, profit factor, or return until a future approved evidence process exists. That process is not part of Phase 1.

## 10. Acceptance of this document

This document is accepted when reviewers confirm:

- The in-scope and out-of-scope lists match the commercial product they intend to sell.
- Live trading remains a separately approved milestone.
- Brokerage passwords stay out of the web application.
- The EA remains protective while offline.
- Forex and Gold are configured separately.
