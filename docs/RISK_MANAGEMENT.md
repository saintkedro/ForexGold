# Risk management

Status: proposed specification `fg-risk-0.1.0` for review.

This module is the gate in front of every order. A signal never reaches the broker unless risk validation accepts it. The Expert Advisor enforces these rules locally. Dashboard settings can only select values inside the hard ceilings below.

No result in this document assumes the strategy has a positive expectancy. Position sizing limits loss when a stop is filled. It does not limit loss when the market gaps through the stop. Gap risk is accepted as a residual and is why daily-loss and drawdown checks exist.

## 1. Testing defaults

| Control | Default | Hard ceiling the user cannot exceed | Hard floor |
| --- | --- | --- | --- |
| Risk per trade | 0.5% of equity | 1.0% | 0.1% |
| Daily loss limit | 2% of day-start equity | 5% | 0.5% |
| Maximum drawdown | 10% from equity peak | 20% | 5% |
| Maximum open EA positions | 3 | 5 | 1 |
| Maximum new trades per day | 5 | 10 | 1 |
| Reward multiple | 2.0 | 5.0 | 1.0 |
| Consecutive losses before pause | 3 | 3 (cannot be relaxed) | 2 |
| Stop loss | Required | Required | Required |
| Martingale / grid | Off | Must remain off | Off |

Ceilings are enforced in the EA and again in the database check constraint or API validation. A modified client cannot publish a looser profile.

Live trading remains disabled by default regardless of these numbers.

## 2. Definitions

| Term | Definition |
| --- | --- |
| Equity | Account equity reported by MT5, in account currency. |
| Day-start equity | Equity captured at the first tick of a new broker-server calendar date, stored locally. |
| Daily PnL | Current equity minus day-start equity. Includes floating PnL. |
| Equity peak | Highest equity observed since the risk state was armed, stored locally. |
| Drawdown | `(equityPeak - equity) / equityPeak`. |
| Losing trade | A closed EA position whose net profit, including commission and swap, is below zero. |
| Consecutive losses | Count of the most recent closed EA trades that are losses, reset to zero by any non-loss close. |
| Open position | A position with this EA's magic number. Other magic numbers are not counted and are not closed. |

Broker-server midnight defines the trading day because daily limits must match the venue the orders use. The log records the server offset at startup.

## 3. Position sizing

Sizing is broker-aware. The EA reads the live symbol specification and refuses the trade when required fields are missing or zero.

```text
riskAmount = equity * riskPerTradePct

stopDistancePrice = abs(entryReference - stopLoss)
stopTicks         = stopDistancePrice / tickSize
lossPerLot        = stopTicks * tickValueAccountCcy

rawLots           = riskAmount / lossPerLot
lots              = floorToStep(rawLots, volumeStep)
```

`tickValueAccountCcy` is the value MT5 reports for one tick at 1.0 lot, already converted toward the account currency. If the platform reports a value that is clearly for a different volume basis, the market-data module normalizes it and logs the normalization. If it cannot, sizing fails closed.

### 3.1 Normalization rules

1. If `lots < volumeMin`, reject with `SIZING`. The EA does not raise the lot to the minimum, because that would exceed the risk budget.
2. If `lots > volumeMax`, cap at `volumeMax` only when the cap still respects `riskAmount`. Otherwise reject.
3. After rounding, recompute monetary risk. If rounded risk exceeds `riskAmount * 1.05`, reject. The 5% tolerance covers a single volume step and nothing more.
4. If `lossPerLot <= 0` or `tickSize <= 0`, reject with `SYMBOL_SPEC`.

### 3.2 Stop-level adjustment

Broker minimum distance:

```text
minStopDistance = max(stopsLevel, freezeLevel) * point
```

If the proposed stop is closer than `minStopDistance`, move the stop out to that distance and recompute `stopDistancePrice`, take-profit, and lots. If the recomputed lot fails the rules above, reject with `STOP_DISTANCE`. Never move a stop closer to price to force a fill.

Take-profit is `stopDistancePrice * rewardMultiple` from the entry reference, then normalized to digits. A symbol that rejects take-profit still requires the stop. Missing take-profit is logged; missing stop aborts the send.

### 3.3 Hedging and netting

- **Hedging accounts.** Each signal can open its own position, subject to the account-wide position cap and one EA position per logical symbol.
- **Netting accounts.** If a net position already exists on that broker symbol, reject the new signal for v0.1 rather than increasing or flipping net volume. Flipping volume on a netting account can close the existing position as a side effect. That behavior waits for an explicit later design.

## 4. Pre-trade validation order

The risk module evaluates checks in this order and returns every failed check it can determine without sending an order:

1. `LIVE_DISABLED` — real account and live input is false, or license mode excludes live.
2. `LICENSE` — no valid cached license inside grace.
3. `PAUSED` — consecutive-loss pause, daily lock, or drawdown lock is active.
4. `SYMBOL_SPEC` — symbol not tradable or specs unusable.
5. `DUPLICATE` — signal identity already has a position, pending order, or journal entry.
6. `MAX_POSITIONS` — open EA positions greater than or equal to the cap, or this symbol is already occupied.
7. `MAX_TRADES_DAY` — new trades opened today greater than or equal to the cap.
8. `DAILY_LOSS` — daily PnL is less than or equal to `-dailyLossLimit * dayStartEquity`.
9. `DRAWDOWN` — drawdown is greater than or equal to the maximum.
10. `SPREAD` and `ATR_FILTER` — forwarded from strategy filters when the caller asks risk to re-check them on the latest quote.
11. `STOP_DISTANCE` and `SIZING` — computed last because they depend on the quote.

The first blocking check is enough to refuse the order. The diagnostic log should still include all checks that were evaluated so reviewers can see combined causes.

## 5. Pause and lock behavior

### 5.1 Consecutive losses

After 3 consecutive losing closes, the EA blocks new entries until the next broker-server date. Open positions keep their stops and take-profits. The pause clears at the day roll even if the third loss happened near midnight. A non-loss close before the count reaches 3 resets the counter.

The user cannot set this trigger above 3.

### 5.2 Daily loss limit

When daily PnL breaches `-2%` of day-start equity (or the tighter configured value):

- Block new entries for the rest of the broker-server day.
- **Proposed action AD-R1:** also flatten positions owned by this EA, at market, because the limit is a hard daily budget.

Flattening can slip. The alternative, block-only, leaves floating loss in the market. Reviewers should confirm AD-R1 before implementation. Until that confirmation, the spec records flatten-on-daily-loss as the proposed default and block-only as the fallback option.

### 5.3 Maximum drawdown

When drawdown from the stored equity peak reaches 10% (or the tighter configured value):

- Block new entries.
- Flatten EA positions (same AD-R1 choice).
- Remain locked until a human re-arms risk state in the EA inputs or the dashboard pause control. A new day does not clear a drawdown lock.

The peak updates only when equity prints a new high and the drawdown lock is not active.

### 5.4 Stop integrity

On every tick the position module checks EA positions:

- If stop loss is absent, restore the recorded stop.
- If the current stop is farther from price than the recorded stop in a way that increases risk, restore the recorded stop.
- Trailing, break-even, and widening are out of scope for v0.1.
- If restore fails, log critical and block new entries. Keep retrying the restore.

## 6. Execution protections tied to risk

| Protection | Behavior |
| --- | --- |
| Mandatory stop | `OrderSend` is not called with a zero or empty stop. |
| Deviation cap | Default 10 points on FX quotes, 50 points on Gold, overridable only downward in the UI. Final points are converted with the symbol point size. |
| Filling mode | Chosen from modes the symbol allows. If none are usable, reject. |
| Idempotency | Signal identity must be unique per account login. A timeout after send checks positions before any retry. |
| Magic number | Constant per strategy family so position management can find its trades. Version is stored in the order comment, not in a new magic, so upgrades still see open risk. |
| Partial fills | Record actual filled volume. Do not send a second order to "complete" a signal in v0.1. |

Martingale multipliers, grid ladders, and recovery orders are not parameters of this profile. Code review for the execution milestone rejects any path that adds volume because a trade is losing.

## 7. Worked sizing example (formula only)

Invented inputs, not a broker quote and not a performance example:

- Equity 10,000 account currency.
- Risk 0.5% → risk amount 50.
- Tick size 0.00001, stop distance 0.00135 → 135 ticks.
- Tick value 1.0 account currency per lot.
- Loss per lot = 135.
- Raw lots = 50 / 135 ≈ 0.370.
- Volume step 0.01 → lots 0.37.
- Actual risk ≈ 49.95, inside the 5% rounding tolerance.

If volume minimum were 0.50, the trade would be rejected rather than sized up to 0.50.

Gold uses the same formula. A different contract size appears naturally through `tickValue` and `tickSize`. The Gold profile must not assume a 100-ounce contract.

## 8. State the EA stores locally

| Key | Content |
| --- | --- |
| `day` | Broker date currently in force |
| `dayStartEquity` | Equity at day open |
| `tradesToday` | Count of new EA deals today |
| `equityPeak` | High-water equity |
| `lossStreak` | Consecutive losing closes |
| `pauseUntil` | Day boundary or manual lock reason |
| `drawdownLocked` | Boolean |
| `signalJournal` | Recent signal identities and tickets |

State is namespaced by account login and magic number so a second terminal on the same machine does not share counters. State loss on a reinstall re-arms peak and day-start from current equity and logs `RISK_STATE_RESET`. After a reset, drawdown protection still applies going forward; it cannot reconstruct an unknown past peak.

## 9. Dashboard interaction

Published risk JSON is validated against `fg-risk-0.1.0` and the ceilings in section 1. The EA caches the last valid profile. If the cache and local inputs disagree, it uses the **stricter** value for each limit (lower risk percent, lower daily loss percent, lower drawdown percent, lower position cap, lower trade cap, higher required reward only when both are valid). Local inputs cannot disable the stop requirement.

A remote pause is a one-way tighten until the EA syncs. Clearing a remote pause requires a sync. Clearing a drawdown lock requires an explicit re-arm, not merely a restored network connection.

## 10. Test acceptance for this specification

Later milestones must include automated checks for:

| Case | Expected |
| --- | --- |
| Missing stop | No order |
| Lot below volume minimum | `SIZING`, no order |
| Tick value zero | `SYMBOL_SPEC`, no order |
| Fourth open position | `MAX_POSITIONS` |
| Sixth trade of the day | `MAX_TRADES_DAY` |
| Daily PnL at -2% | `DAILY_LOSS` and the approved flatten or block behavior |
| Drawdown at 10% | Lock persists across the next day |
| Three losses | Pause until next broker date |
| Same signal identity twice | One order |
| Real account, live flag false | `LIVE_DISABLED` |
| Requested risk 5% | Rejected by ceiling |
| Netting account with an existing net volume | Rejected in v0.1 |
| Spread wider than ATR fraction | `SPREAD` |

These tests use fixtures and the strategy tester. They are not live-money tests.

## 11. Residual risks

- Price gaps through the stop, especially over the Gold session break and weekend FX open.
- Tick value mis-reported by an unusual broker symbol. Fail-closed handling reduces this; it depends on detecting a zero or inconsistent spec.
- Local state deleted by the user, which re-arms the peak.
- A patched EA that skips checks. Cloud isolation is the stronger control, and it is a later milestone.
- Slippage on flatten orders when a daily-loss rule closes positions into a fast market.
