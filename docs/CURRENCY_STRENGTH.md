# Currency strength methodology

The dashboard **currency strength meter** ranks eight majors (USD, EUR, GBP, JPY, CHF, AUD, CAD, NZD) using **normalized average % change** of selected pairs where each currency appears as base or quote over the lookback window (default: latest session on H1 returns from cached bars).

## Formula (simplified)

For each currency `C`, collect all configured pairs involving `C`. For each pair, compute `(close_now - close_then) / close_then`. Flip sign when `C` is the quote currency. Average and rank.

## Caveats

- **Informational only** — not a trade signal and not tied to `fg-trend` research.
- Based on **indicative** server bars when Twelve Data is enabled; stub data in dev.
- Does not account for carry, session liquidity, or cross-correlation structure.

See UI disclaimer on `/app/intelligence/strength`.