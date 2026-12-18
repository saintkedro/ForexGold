# Strategy improvement plan

This plan is for review. It does not implement a strategy, and it does not start Gate 2. Gate 2 means a tester port or any path that can send an order. Live trading stays off. `fg-trend-0.1.0` through `fg-trend-0.5.0` and their reports stay in the repository.

The evidence for these statements is `docs/STRATEGY_RESEARCH_AUDIT.md` and `docs/MARKET_DATA_AUDIT.md`.

## What the five versions already tested

| Idea | Version | 2024 isolated sum | What happened |
| --- | --- | ---: | --- |
| M15 pullback inside an H4/H1 trend, 2:1 bracket | 0.1.0 | −409.55 USD | Inside the flat band. Target hits 84 of 234 closes on the matching 0.2.0 reason list. |
| Exit when H4 no longer agrees | 0.2.0 | −409.55 USD | Identical fills. No `regime_exit` closes. |
| Pullback must reach the slow EMA | 0.3.0 | −1,282.84 USD | Fewer trades, a more negative book. |
| Session window on the 0.1.0 entry | 0.4.0 | −800.98 USD | Some symbols unchanged to the cent. Stress spread flips the sign. |
| MACD histogram cross instead of the pullback | 0.5.0 | −1,467.18 USD | More trades, a more negative book. Stress spread flips the sign. RSI shifts do nothing. |

Reward multiples 1.5 and 2.5, and stop multiples 0.9 and 1.1, are already columns in those reports. None of those columns is a positive book above the 500 USD bar. Another pass over those knobs is not an open experiment.

Adding a further indicator on the same H4, H1, and M15 stack is not assumed to help. 0.3.0 and 0.5.0 were different entry definitions on that stack, and both lost more than 0.1.0.

## Work that is not a new strategy

These can proceed without a new rule set. They do not clear any version for a tester.

1. Acquire 2022 and 2023 M15 bid/ask for all ten symbols, and a 2024 file for USDCAD, NZDUSD, and EURJPY, using the checks in `docs/MARKET_DATA_AUDIT.md`. The EV host returned HTTP 404 for those three 2024 files on 18 December 2026. An H1 file is not a substitute.
2. Extend the report writer so a future run prints expectancy, profit factor, target share, and per-symbol expectancy as defined in `docs/STRATEGY_VALIDATION_PROTOCOL.md`. That is measurement. It is not a new entry.
3. Leave the practice site's risk ceilings, password ban, and live-off switch as they are.

## Experiments proposed, not authorized

Each experiment is one pre-registered version. None is approved by this document. A run happens only after this protocol is accepted and the missing years are on disk. 2023 is not used to choose the rule.

### E1. Stop the fg-trend entry family

Do not author `fg-trend-0.6.0` as another filter, session, or oscillator cross on the same higher-timeframe trend. The five published books do not show a stable positive sum, and the two entry replacements made the sum worse. The family stays in the archive.

### E2. Require portability in the pass rule

The 0.1.0 sum is dominated by USDJPY at +1,531.64 USD while EURUSD, GBPUSD, and XAUUSD are negative. The protocol's rule that eight symbols must each have positive out-of-sample expectancy is the response. It is a gate, not an indicator. It applies to whatever family comes next.

### E3. Treat spread sensitivity as a fail

0.4.0 stress is +58.99 USD against a frozen −800.98 USD. 0.5.0 stress is +794.22 USD against a frozen −1,467.18 USD, on 166 closes instead of 391. The next family must keep its sign under the existing stress spread. Tuning the spread limit until the stress run looks better is rejected in advance.

### E4. Gold's daily gap is a data fact, not yet a rule

XAUUSD has 198 gaps of 75 minutes between M15 opens, resuming at 22:00 or 23:00 UTC, and the FX files do not. A later Gold profile may refuse entries across that gap. That rule is not drafted here, because 0.4.0 already cut Gold from 41 closes at −676.96 USD to 32 closes at −428.72 USD without producing a positive Gold book. A Gold-only hour filter needs its own pre-registered text and still has to pass the ten-symbol protocol.

### E5. A new family, if one is written

A replacement has to be a different decision, written in full before 2022 is opened. Examples that would qualify as different, and that this plan does not choose among: a break of the prior session's high or low, or a single higher-timeframe close beyond a channel, with the same stop requirement and the same cost model. Examples that would not qualify: a new RSI bound, a new EMA length, or a third MACD setting on `fg-trend`.

No example in E5 is approved. The choice is a human review after E1 is accepted.

## Order

1. Accept or edit `docs/STRATEGY_VALIDATION_PROTOCOL.md`.
2. Complete the data checks for 2022, 2023, and the three missing 2024 symbols.
3. Add the missing report metrics.
4. Only then freeze one new version that is not another `fg-trend` filter, and run it once under the protocol.

Until that sequence finishes, Milestone 4 does not start.
