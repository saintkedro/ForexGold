# Development roadmap

Status: proposed. Each milestone starts only after an explicit approval. Phase 1 writes these documents and stops.

ForexGold does not enable live trading and does not publish strategy performance as part of any milestone on this list except a future milestone that says so in its own approval. That milestone is M10, and it is blocked until demo evidence exists.

## 1. Milestone map

```mermaid
flowchart TD
  M0[M0 Planning docs]
  M1[M1 Repo skeleton and schemas]
  M2[M2 Python research harness]
  M3[M3 Historical backtests]
  M4[M4 EA core in strategy tester]
  M5[M5 Demo forward test]
  M6[M6 Auth licenses dashboard]
  M7[M7 Paystack sandbox]
  M8[M8 Local EA release candidate]
  M9[M9 Managed MT5 design spike]
  M10[M10 Live enablement decision]

  M0 --> M1 --> M2 --> M3 --> M4 --> M5
  M1 --> M6 --> M7
  M5 --> M8
  M7 --> M8
  M8 --> M9
  M5 --> M10
  M8 --> M10
```

M6 and M7 can proceed in parallel with M2–M5 after M1, because they do not send orders. M8 waits for a demo-tested EA and a sandbox billing path. M10 waits for M5 evidence and M8 controls.

## 2. Milestone definitions

### M0 — Planning baseline (this phase)

**Delivered when these files exist and reviewers accept them:**

- `README.md`
- `docs/PRODUCT_REQUIREMENTS.md`
- `docs/SYSTEM_ARCHITECTURE.md`
- `docs/TRADING_STRATEGY.md`
- `docs/RISK_MANAGEMENT.md`
- `docs/DEVELOPMENT_ROADMAP.md`

**Acceptance**

- Reviewers answer the decision items in section 4.
- No application code, EA orders, or dependency on any external trading-assistant repository.

### M1 — Skeleton and contracts

- Create the folder structure from the architecture document.
- Add JSON Schemas for strategy profile, risk profile, license payload, and diagnostic event.
- Add CI that validates schema examples.
- Add a README note that live trading is not implemented.

**Acceptance**

- Schemas encode Forex vs Gold profiles and the risk ceilings.
- CI runs on a clean checkout.
- No `OrderSend` and no Paystack live keys.

### M2 — Python research harness

- Implement indicators, `fg-trend-0.1.0` signals, and `fg-risk-0.1.0` sizing on synthetic bars.
- Unit tests cover the long, short, flat, and conflict paths and the risk cases listed in the risk document.

**Acceptance**

- Tests pass offline.
- A fixture file is saved for later MQL5 parity.
- Output text states that results are tests of logic, not market performance.

### M3 — Historical backtests

- Load declared historical data for the ten instruments.
- Run the frozen version with explicit spread, slippage, and swap assumptions.
- Write a research report into `research/reports/` that includes costs, sample window, trade count, drawdown, and parameter-perturbation notes.
- Keep that report out of marketing pages.

**Acceptance**

- Each symbol run names its data source and timezone.
- Reviewers can see whether the rule set is stable enough to justify an EA port.
- A decision is recorded: continue to M4, or revise the strategy under a new version number.

M3 does not assume the outcome will be profitable. A decision to stop or redesign is a successful milestone if it is evidence-based.

### M4 — EA core inside the strategy tester

- Port modules: market data, indicators, strategy, risk, execution, positions, logging.
- Licensing may be a temporary tester bypass that is compiled out of release builds.
- Orders are allowed only in the MetaTrader strategy tester and on demo accounts behind a compile-time or input guard.
- Parity test: MQL5 decisions on the M2 fixtures match Python.

**Acceptance**

- Strategy tester shows stops on every filled test trade.
- Duplicate signal identities do not create two positions.
- Risk unit cases that can run in the tester match the table in the risk spec.
- A real-account login refuses new orders.
- Live trading input defaults to false.

### M5 — Demo forward test

- Run the EA on demo accounts for a pre-agreed window (proposal: 20 broker trading days) across at least three brokers or three symbol-suffix styles if three brokers are unavailable.
- Collect logs for signal, rejection, slippage versus intended stop, and any stop-restore event.
- Compare demo behavior with the M3 assumptions.

**Acceptance**

- No unprotected position observed in logs.
- Daily loss, trade cap, and loss-streak pause each observed at least once in a controlled demo drill, even if the market did not trigger them naturally. Drills may use temporarily tightened demo-only limits that are not the customer defaults.
- A written go/no-go for packaging. Live trading stays off.

### M6 — Identity, license, dashboard shell

- Supabase project dedicated to ForexGold.
- Auth, RLS policies, license issuance with Ed25519, and dashboard pages that read entitlement and edit config inside schema bounds.
- EA verifies a fixture license offline.
- MT5 account form stores login and broker name only.

**Acceptance**

- A user cannot read another user's rows under RLS tests.
- Expired license blocks new entries in a tester harness and still allows stop restoration.
- Repository and client bundle scans show no service-role key and no brokerage password field.
- Grace-window behavior matches the approved duration.

### M7 — Paystack sandbox

- Sandbox plans, signed webhooks, idempotent event storage, entitlement updates.
- Billing page uses Paystack test mode.

**Acceptance**

- Duplicate webhook delivery does not extend a subscription twice.
- Invalid signatures are rejected.
- Failed or cancelled subscription removes the right to download new builds and shortens license renewal. It does not delete audit logs.

### M8 — Local EA release candidate

- Versioned EA build for download by an entitled sandbox user.
- Default inputs: live false, risk defaults from the risk spec, martingale absent.
- Install notes for local MT5, including suffix mapping.

**Acceptance**

- A fresh demo terminal can attach the build using only the documented steps.
- A real account still refuses new orders.
- License failure mode matches M6.
- Rollback is "remove the EA from the chart"; open positions remain at the broker with their stops.

### M9 — Managed MT5 design spike

- Prove one isolated Windows environment, one terminal, one secret store, one customer.
- Document how trade credentials enter the worker without landing in Supabase.
- No production customers required in the spike.

**Acceptance**

- A second environment cannot read the first environment's terminal files or secrets.
- The web database dump contains no brokerage password.
- A decision is recorded on whether managed hosting is commercially viable.

### M10 — Live enablement decision

This milestone is a decision, not an automatic code change.

**Entry criteria**

- M5 go decision.
- M8 release candidate.
- Written residual-risk acceptance, especially gap risk and Gold session breaks.
- Support and kill-switch procedure documented.
- Customer-facing disclaimer in the product UI.

**Possible outcomes**

- Approve a build where live remains opt-in per license and per EA input.
- Delay and extend the demo window.
- Reject the strategy version and return to M3 under a new version.

Until this approval, every build keeps live trading disabled.

## 3. Release acceptance criteria (product-wide)

A build can be tagged as a customer release candidate only when all are true:

| Gate | Evidence |
| --- | --- |
| Spec freeze | Strategy and risk versions match schemas, EA logs, and research report. |
| Parity | Fixture diff between Python and MQL5 is within the architecture tolerance. |
| Risk | Mandatory stop, sizing fail-closed, duplicate suppression, and pause rules demonstrated in tester or demo drills. |
| Live default | Fresh install on a real account sends no orders. |
| Secrets | No broker passwords collected by the web app. Secrets scan clean for service keys. |
| License | Offline grace and expiry behavior tested. |
| Audit | Order results and config changes are reconstructable from local logs and, when online, stored events. |
| Claims | Release notes contain no profitability or win-rate claim. |
| Isolation | This repository has no dependency on any other product's code or services. |

## 4. Decisions needed to close M0

| ID | Question | Proposal |
| --- | --- | --- |
| AD-01 | One EA for all symbols, or one chart per symbol? | One EA, account-wide risk counters. |
| AD-02 | Offline license grace | 72 hours. |
| AD-03 | Repository shape | Monorepo as drawn in the architecture doc. |
| AD-04 | Signal timing | Closed bars only. |
| AD-05 | License cryptography | Ed25519 payload verified in the EA. |
| AD-06 | Manual trades | Untouched unless they use the EA magic number. |
| AD-R1 | Daily-loss and drawdown breach | Flatten EA positions and block entries. Fallback is block-only if reviewers prefer it. |
| AD-R2 | Demo forward-test length | 20 broker trading days. |
| AD-R3 | Backtest engine | A small event-driven Python bar loop that mirrors EA order of operations. Vectorized notebooks may explore data, and they do not become the acceptance backtest. |

Reply with acceptance or with the replacements you want. Implementation of M1 should wait for that reply.

## 5. Technical risks and dependencies

| Risk | Why it matters | Mitigation in the plan |
| --- | --- | --- |
| Broker symbol suffixes and contract specs | A hard-coded `EURUSD` or a fixed Gold contract size mis-sizes orders. | Logical symbols, runtime specs, fail closed on zero tick value. |
| Python vs MQL5 drift | Research evidence would describe a different strategy than the EA. | Frozen schemas, shared fixtures, parity gate before M4 completion. |
| Backtest optimism | Spread, slippage, swaps, and Gold session gaps dominate a 1:2 target. | Explicit cost assumptions in M3; demo comparison in M5; no marketing claims. |
| Cloud outage | A dashboard-dependent EA would stop protecting positions. | Local risk path, cached license, stop restore on every tick. |
| License bypass on local installs | Customers can patch client binaries. | Signed licenses, download gating, legal terms; stronger control only in M9 isolation. |
| Paystack webhook retries | Double application could extend access incorrectly. | Signature check plus stored event id. |
| Netting vs hedging | An order can close an existing net position unintentionally. | v0.1 refuses to add when net volume already exists. |
| Account-wide limits vs multiple charts | Two EAs would double the trade cap. | Single EA instance proposal (AD-01) and state keyed by login and magic. |
| Secret leakage | A Next.js public env mistake would expose the service role. | Server-only secrets, release scan in acceptance gates. |
| Regulatory and customer expectation | Automated trading products attract performance claims. | Disclaimer, banned claims in release criteria, live off by default. |
| Data licensing | Historical FX and Gold data may restrict redistribution. | M3 records the source and keeps raw vendor files out of git if the license requires it. |
| Windows MT5 hosting cost and ops | Managed cloud is a different business from a downloadable EA. | M9 is a spike with an explicit continue-or-stop decision. |
| State reset | Deleting EA globals re-arms the drawdown peak. | Logged `RISK_STATE_RESET`; cannot invent history. |

External dependencies to provision per milestone, each in accounts owned by ForexGold:

| Dependency | First needed |
| --- | --- |
| GitHub repository for this project | M1 |
| Python 3.12+ | M2 |
| Historical bar data and its license | M3 |
| MetaTrader 5 terminal and a demo account | M4 |
| Additional demo brokers for suffix coverage | M5 |
| Supabase project | M6 |
| Paystack sandbox | M7 |
| Code-signing or artifact storage for EA downloads | M8 |
| Isolated Windows worker for MT5 | M9 |

## 6. Immediate next step

M3 recorded REVISE for `fg-trend-0.1.0`, `fg-trend-0.2.0`, and `fg-trend-0.3.0`. Do not start M4 on these versions. `0.3.0` requires the pullback to reach the slow EMA. On the 2024 window that book is negative under the stated costs, and USDCAD, NZDUSD, and EURJPY still have no M15 source. The next research step is another entry version, or a rerun after those three symbols have a named M15 source. That step still contains no live trading.
