# Trading strategy specification

Status: candidate specification `fg-trend-0.1.0` for research and later demo testing.

This document defines a multi-timeframe trend and momentum ruleset so Python and MQL5 can implement the same decisions. It is a test design. It is not a claim that the rules make money. No parameter here is a fitted optimum. Backtesting and forward testing are required before any execution milestone, and live trading remains disabled until its own approval.

## 1. Intent

Trade in the direction of the higher-timeframe trend after a lower-timeframe pullback shows momentum resuming.

| Role | Timeframe |
| --- | --- |
| Trend regime | H4 |
| Trend confirmation | H1 |
| Entry timing | M15 |

Indicators:

| Indicator | Parameters |
| --- | --- |
| EMA fast | 20 |
| EMA slow | 50 |
| RSI | 14 |
| MACD | 12, 26, 9 |
| ATR | 14 |

All indicator values used in a decision come from the last **closed** bar of that timeframe. The forming bar is ignored.

## 2. Asset profiles

The same rules run on every symbol. Numeric filters differ by asset class.

| Logical symbol | Profile |
| --- | --- |
| EURUSD, GBPUSD, USDJPY, AUDUSD, USDCAD, USDCHF, NZDUSD, EURJPY, GBPJPY | `forex` |
| XAUUSD | `gold` |

Broker suffixes do not change the profile. `XAUUSD.pro` still uses `gold`.

### 2.1 Starting test parameters

These are starting values for controlled tests. They will change only through a version bump after evidence, not by silent edits.

| Parameter | Forex | Gold | Meaning |
| --- | --- | --- | --- |
| `emaFastPeriod` | 20 | 20 | Fast EMA |
| `emaSlowPeriod` | 50 | 50 | Slow EMA |
| `rsiPeriod` | 14 | 14 | RSI length |
| `rsiLongMin` | 45 | 40 | Long RSI lower bound |
| `rsiLongMax` | 68 | 65 | Long RSI upper bound |
| `rsiShortMin` | 32 | 35 | Short RSI lower bound |
| `rsiShortMax` | 55 | 60 | Short RSI upper bound |
| `macdFast` | 12 | 12 | MACD fast EMA |
| `macdSlow` | 26 | 26 | MACD slow EMA |
| `macdSignal` | 9 | 9 | MACD signal EMA |
| `atrPeriod` | 14 | 14 | ATR length |
| `slAtrMult` | 1.5 | 2.0 | Stop distance in ATRs |
| `rewardMultiple` | 2.0 | 2.0 | Take-profit distance / stop distance |
| `maxSpreadAtrFraction` | 0.10 | 0.15 | Max spread as a fraction of M15 ATR |
| `minAtrPrice` | 0 | 0 | Optional floor; 0 disables the floor |
| `maxAtrPrice` | 0 | 0 | Optional ceiling; 0 disables the ceiling |
| `requireSession` | false | false | Session filter off until a session study exists |

`rewardMultiple` mirrors the risk specification default of 1:2. Risk management may still reject the trade after the strategy proposes a direction.

Gold uses a wider ATR stop and a wider spread allowance because XAUUSD spreads and noise are typically larger than major FX pairs. That is a risk-design choice, not a profitability assumption.

## 3. Higher-timeframe regime

Define regime on one closed bar:

**Bullish** when all are true:

- `close > emaSlow`
- `emaFast > emaSlow`

**Bearish** when all are true:

- `close < emaSlow`
- `emaFast < emaSlow`

**Neutral** otherwise.

H1 confirmation:

- For a bullish H4 regime, H1 is confirmed when H1 is bullish and `macdMain > macdSignal`.
- For a bearish H4 regime, H1 is confirmed when H1 is bearish and `macdMain < macdSignal`.
- Any other combination is not confirmed.

If H4 is neutral or H1 is not confirmed, the M15 signal is `flat`.

## 4. M15 entry

Evaluate only when a new M15 bar has closed. Let bar `t` be that closed bar and bar `t-1` the bar before it.

### 4.1 Long

All must be true:

1. H4 regime is bullish.
2. H1 confirmation is bullish.
3. Pullback: `low[t-1] <= emaFast[t-1]` or `low[t] <= emaFast[t]`. In `fg-trend-0.3.0` the same test uses `emaSlow` instead of `emaFast`.
4. Resume: `close[t] > emaFast[t]`.
5. Location: `close[t] > emaSlow[t]`.
6. RSI band: `rsiLongMin <= rsi[t] <= rsiLongMax`.
7. MACD resume: `macdHist[t] > 0` and `macdHist[t] > macdHist[t-1]`.
8. Spread filter: `spreadPrice <= maxSpreadAtrFraction * atr[t]`, and `atr[t] > 0`.
9. Optional ATR floor/ceiling when the corresponding parameter is non-zero.

`fg-trend-0.5.0` replaces steps 3 through 7 on the long side with one test: `close[t] > emaSlow[t]`, `macdHist[t] > 0`, and `macdHist[t-1] <= 0`.

### 4.2 Short

All must be true:

1. H4 regime is bearish.
2. H1 confirmation is bearish.
3. Pullback: `high[t-1] >= emaFast[t-1]` or `high[t] >= emaFast[t]`. In `fg-trend-0.3.0` the same test uses `emaSlow` instead of `emaFast`.
4. Resume: `close[t] < emaFast[t]`.
5. Location: `close[t] < emaSlow[t]`.
6. RSI band: `rsiShortMin <= rsi[t] <= rsiShortMax`.
7. MACD resume: `macdHist[t] < 0` and `macdHist[t] < macdHist[t-1]`.
8. The same spread and ATR filters as the long side.

`fg-trend-0.5.0` replaces steps 3 through 7 on the short side with `close[t] < emaSlow[t]`, `macdHist[t] < 0`, and `macdHist[t-1] >= 0`.

### 4.3 Flat

If both long and short fail, the signal is `flat`. If a defect in data ever makes both true, the signal is `flat` and the log records `CONFLICTING_RULES`.

## 5. Order prices derived from a signal

The strategy proposes direction and stop geometry. Risk management must still accept the size.

Reference price at decision time:

- Long entry reference = current ask.
- Short entry reference = current bid.

Stop distance:

```text
stopDistance = atr[M15] * slAtrMult
```

Long:

```text
stopLoss   = entryReference - stopDistance
takeProfit = entryReference + stopDistance * rewardMultiple
```

Short:

```text
stopLoss   = entryReference + stopDistance
takeProfit = entryReference - stopDistance * rewardMultiple
```

Prices are then normalized to the symbol's digits. Risk management widens the stop if the broker stop level requires a farther stop, and it rejects the trade when that widening would push monetary risk above the configured per-trade budget after lot normalization. The strategy module does not silently shrink the stop inside the broker's minimum.

## 6. One position per symbol

While this EA already has a position on the logical symbol, a new signal on that symbol is rejected with `MAX_POSITIONS` or a dedicated `SYMBOL_OCCUPIED` reason inside the position cap. The initial cap is also account-wide (see risk spec): at most 3 open EA positions.

Opposite signals do not reverse a position in v0.1. The open trade keeps its original stop and take-profit. An opposite-regime exit is a possible later experiment and is off in this version so the first tests measure the fixed 1:2 bracket.

`fg-trend-0.2.0` is that experiment. Entries, stops, and targets stay as written above. While a position is open, a closed H4 regime that is no longer in the trade's direction (neutral or opposite) exits at the next M15 open. If that open is already through the stop, the fill is the gap-stop fill. The exit does not replace the stop, and it does not reverse into a new position on the same bar.

## 7. Sessions and trading hours

`requireSession` defaults to false in `fg-trend-0.1.0` so the first backtests are comparable across brokers. `fg-trend-0.4.0` turns it on. This research clock is UTC, because the historical bars have no separate broker-server offset. A bar is inside the window when its open time is at or after the start and before the end:

| Profile | Window |
| --- | --- |
| Forex | 07:00–20:00 |
| Gold | 08:00–20:00 |

Weekend closure and broker holidays are always respected because the market data module will report trade disabled or no fresh bars. Gold's daily break, where the broker enforces one, is handled the same way.

## 8. What this strategy deliberately excludes

- Martingale, grid, basket, or averaging adds.
- Entry on the forming M15 bar.
- Indicator values calculated with a different bar count in live vs test mode.
- A separate unreviewed indicator stack for Gold. Gold changes thresholds and stop multiple only.
- Any published expectancy. Sample results, when they exist, stay in research artifacts with data range, costs, and version attached.

## 9. Worked decision example (logic only)

The numbers below illustrate the rule path. They are invented and are not a market quote or a test result.

H4 closed bar: close 1.1000, EMA20 1.0980, EMA50 1.0950 → bullish.
H1 closed bar: close 1.0990, EMA20 1.0975, EMA50 1.0960, MACD main 0.0004, signal 0.0001 → confirmed bullish.
M15 bar t-1: low touched EMA20.
M15 bar t: close above EMA20 and EMA50, RSI 55, histogram positive and rising, spread 0.00008, ATR 0.00090.
Spread fraction = 0.00008 / 0.00090 ≈ 0.089, under the Forex limit 0.10.
Direction = long.
Stop distance = 0.00090 * 1.5 = 0.00135.
If ask is 1.1002, proposed stop 1.09885, proposed take-profit 1.10290 (two times the stop distance).

Whether that order is sent depends entirely on the risk decision, license, and duplicate check.

## 10. Research requirements before any EA order milestone

1. Freeze `fg-trend-0.1.0` schemas.
2. Backtest each symbol on declared historical data with explicit spread and slippage assumptions.
3. Record, per symbol and profile: trade count, average win, average loss, max drawdown, exposure, and cost assumptions. These are diagnostic statistics for reviewers, not marketing figures.
4. Run at least one parameter-perturbation check (stop multiple and RSI band shifted slightly) to see whether results hinge on a single knob.
5. Forward-test on demo for a pre-agreed window defined in the roadmap before anyone asks to enable live trading.
6. Compare Python and MQL5 direction on the parity fixtures.

A weak or unstable research result stops the execution milestone. It does not trigger hidden rule changes inside the same version number.

## 11. Versioning

| Version | Contents |
| --- | --- |
| `fg-trend-0.1.0` | This document's entry rules and the parameter table above. Holds until the stop or the target. |
| `fg-trend-0.2.0` | The same entries. Also exits at the next M15 open when the closed H4 regime no longer supports the open trade. |
| `fg-trend-0.3.0` | The same stop and target as 0.1.0. A pullback must reach the slow EMA before a resume can enter. The 0.2.0 exit stays off. |
| `fg-trend-0.4.0` | The same entries, stop, and target as 0.1.0. New entries only while the M15 bar opens inside the UTC session: Forex 07:00–20:00, Gold 08:00–20:00. |
| `fg-trend-0.5.0` | Same H4 and H1 confirmation, stop, and target as 0.1.0. The M15 entry is a fresh MACD histogram cross in that direction, with price still beyond the slow EMA. No pullback test, RSI band, or session filter. |

Any change to a comparison, a period, or a default parameter increments the version. The EA logs the version on every signal and order.
