"""Run the M3 historical study.

This command downloads Dukascopy ticks into research/data and writes research/reports.
It does not send orders.
"""

from __future__ import annotations

import argparse
import hashlib
from concurrent.futures import ThreadPoolExecutor, as_completed
from dataclasses import replace
from datetime import date, timedelta
from pathlib import Path

from forexgold.backtest.bars import prepare
from forexgold.backtest.costs import DISCLAIMER, SOURCE, STRESS_SPREAD_EXTRA, SYMBOLS
from forexgold.backtest.dukascopy import day_path, ensure_day, load_symbol, price_scale_ok
from forexgold.backtest.ev import EV_SOURCE, EV_SYMBOLS, cache_path, load_bars
from forexgold.backtest.engine import BookResult, run_book
from forexgold.backtest.report import decide, write_report
from forexgold.risk import RiskProfile, load_risk_profile
from forexgold.strategy import StrategyProfile, load_strategy_profile

ROOT = Path(__file__).resolve().parents[4]


def main() -> None:
    parser = argparse.ArgumentParser(description="ForexGold M3 historical research run")
    parser.add_argument("--start", default="2024-01-01")
    parser.add_argument("--end", default="2024-12-31")
    parser.add_argument("--workers", type=int, default=2)
    parser.add_argument(
        "--fetch-ticks",
        action="store_true",
        help="Download Dukascopy ticks for symbols missing from the EV catalogue",
    )
    parser.add_argument("--cache", type=Path, default=ROOT / "research" / "data" / "ev")
    parser.add_argument("--strategy", choices=("0.1.0", "0.2.0", "0.3.0", "0.4.0", "0.5.0"), default="0.5.0")
    parser.add_argument("--report", type=Path, default=None)
    args = parser.parse_args()
    start = date.fromisoformat(args.start)
    end = date.fromisoformat(args.end)
    version = f"fg-trend-{args.strategy}"
    report = args.report
    if report is None:
        names = {
            "0.1.0": "m3-2024-dukascopy.md",
            "0.2.0": "m3-2024-fg-trend-0.2.0.md",
            "0.3.0": "m3-2024-fg-trend-0.3.0.md",
            "0.4.0": "m3-2024-fg-trend-0.4.0.md",
            "0.5.0": "m3-2024-fg-trend-0.5.0.md",
        }
        report = ROOT / "research" / "reports" / names[args.strategy]
    print(DISCLAIMER.replace("fg-trend-0.1.0", version), flush=True)
    market_bars, sources, hashes = _load_market(
        args.cache, start, end, args.workers, fetch_ticks=args.fetch_ticks
    )
    forex, gold, risk = _profiles(args.strategy)
    base_profiles = {symbol: gold if symbol == "XAUUSD" else forex for symbol in SYMBOLS}
    prepared = {symbol: prepare(symbol, market_bars[symbol], base_profiles[symbol].parameters) for symbol in SYMBOLS}
    print("Running frozen isolated books", flush=True)
    isolated = {symbol: _one(symbol, prepared, base_profiles, risk, f"frozen-{symbol}") for symbol in SYMBOLS}
    print("Running combined book", flush=True)
    combined = run_book(list(SYMBOLS), prepared, base_profiles, risk, label="combined")
    perturbations = {
        "rsi+2": _shifted(prepared, base_profiles, risk, rsi=2),
        "rsi-2": _shifted(prepared, base_profiles, risk, rsi=-2),
        "sl*0.9": _shifted(prepared, base_profiles, risk, sl=0.9),
        "sl*1.1": _shifted(prepared, base_profiles, risk, sl=1.1),
        "reward1.5": _shifted(prepared, base_profiles, risk, reward=1.5),
        "reward2.5": _shifted(prepared, base_profiles, risk, reward=2.5),
    }
    print("Running spread stress", flush=True)
    stress = {
        symbol: _one(symbol, prepared, base_profiles, risk, f"stress-{symbol}", STRESS_SPREAD_EXTRA)
        for symbol in SYMBOLS
    }
    decision = decide(isolated, perturbations, stress)
    counts = {symbol: len(market_bars[symbol]) for symbol in SYMBOLS}
    write_report(
        report,
        strategy_version=version,
        isolated=isolated,
        combined=combined,
        perturbations=perturbations,
        stress=stress,
        decision=decision,
        window=f"{start.isoformat()} to {end.isoformat()} UTC",
        hashes=hashes,
        bar_counts=counts,
        sources=sources,
    )
    print(f"{decision.outcome}: {report}", flush=True)


DUKA_SOURCE = (
    "Dukascopy Bank SA hourly tick files, aggregated here to M15 bid and ask. "
    + SOURCE["url_pattern"]
    + ". Timezone UTC."
)


def _load_market(
    cache: Path, start: date, end: date, workers: int, fetch_ticks: bool
) -> tuple[dict, dict[str, str], dict[str, str]]:
    bars: dict = {}
    sources: dict[str, str] = {}
    hashes: dict[str, str] = {}
    tick_cache = cache.parent / "dukascopy"
    missing = [symbol for symbol in SYMBOLS if symbol not in EV_SYMBOLS]
    if missing and fetch_ticks:
        _download_ticks(tick_cache, missing, start, end, workers)
    for symbol in SYMBOLS:
        if symbol in EV_SYMBOLS:
            loaded = load_bars(cache, symbol, start, end)
            sources[symbol] = EV_SOURCE
            digest = hashlib.sha256()
            for year in range(start.year, end.year + 1):
                digest.update(cache_path(cache, symbol, year).read_bytes())
            hashes[symbol] = digest.hexdigest()
        else:
            loaded = load_symbol(tick_cache, symbol, start, end)
            if loaded:
                sources[symbol] = DUKA_SOURCE
                hashes[symbol] = _hash_days(tick_cache, symbol, start, end)
            else:
                sources[symbol] = (
                    "No M15 file. The Dukascopy tick host answered once, then returned HTTP 503, "
                    "so a full-year download was not completed."
                )
                hashes[symbol] = ""
                bars[symbol] = []
                print(f"{symbol}: 0 M15 bars", flush=True)
                continue
        if not price_scale_ok(symbol, loaded):
            raise SystemExit(f"{symbol} median price is outside the expected band.")
        bars[symbol] = loaded
        print(f"{symbol}: {len(loaded)} M15 bars", flush=True)
    return bars, sources, hashes


def _download_ticks(cache: Path, symbols: list[str], start: date, end: date, workers: int) -> None:
    jobs: list[tuple[str, date]] = []
    day = start
    while day <= end:
        for symbol in symbols:
            if not day_path(cache, symbol, day).exists():
                jobs.append((symbol, day))
        day += timedelta(days=1)
    print(f"Dukascopy day files to fetch: {len(jobs)}", flush=True)
    if not jobs:
        return
    done = 0
    with ThreadPoolExecutor(max_workers=workers) as pool:
        futures = {pool.submit(ensure_day, cache, symbol, day): (symbol, day) for symbol, day in jobs}
        for future in as_completed(futures):
            symbol, day = futures[future]
            future.result()
            done += 1
            if done % 20 == 0 or done == len(jobs):
                print(f"Fetched {done}/{len(jobs)} day files (last {symbol} {day.isoformat()})", flush=True)


def _hash_days(cache: Path, symbol: str, start: date, end: date) -> str:
    digest = hashlib.sha256()
    day = start
    while day <= end:
        path = day_path(cache, symbol, day)
        if path.exists():
            digest.update(path.read_bytes())
        day += timedelta(days=1)
    return digest.hexdigest()


def _profiles(strategy: str) -> tuple[StrategyProfile, StrategyProfile, RiskProfile]:
    suffix = "" if strategy == "0.1.0" else f"-{strategy}"
    forex = load_strategy_profile(json_load(ROOT / "shared" / "schemas" / "examples" / f"strategy-forex{suffix}.json"))
    gold = load_strategy_profile(json_load(ROOT / "shared" / "schemas" / "examples" / f"strategy-gold{suffix}.json"))
    risk = load_risk_profile(json_load(ROOT / "shared" / "schemas" / "examples" / "risk-default.json"))
    return forex, gold, risk


def json_load(path: Path) -> dict:
    import json

    return json.loads(path.read_text(encoding="utf-8"))


def _one(
    symbol: str,
    prepared: dict,
    profiles: dict[str, StrategyProfile],
    risk: RiskProfile,
    label: str,
    extra: dict[str, float] | None = None,
) -> BookResult:
    return run_book([symbol], prepared, profiles, risk, label=label, spread_extra=extra)


def _shifted(prepared, profiles: dict[str, StrategyProfile], risk: RiskProfile, rsi: float = 0.0, sl: float = 1.0, reward: float | None = None) -> dict[str, BookResult]:
    changed = {symbol: _profile(profile, rsi, sl, reward) for symbol, profile in profiles.items()}
    changed_risk = risk if reward is None else replace(risk, reward_multiple=reward)
    return {symbol: _one(symbol, prepared, changed, changed_risk, symbol) for symbol in SYMBOLS}


def _profile(profile: StrategyProfile, rsi: float, sl: float, reward: float | None) -> StrategyProfile:
    params = profile.parameters
    updated = replace(
        params,
        rsi_long_min=_clip(params.rsi_long_min + rsi),
        rsi_long_max=_clip(params.rsi_long_max + rsi),
        rsi_short_min=_clip(params.rsi_short_min + rsi),
        rsi_short_max=_clip(params.rsi_short_max + rsi),
        sl_atr_mult=params.sl_atr_mult * sl,
        reward_multiple=params.reward_multiple if reward is None else reward,
    )
    return replace(profile, parameters=updated)


def _clip(value: float) -> float:
    return min(100.0, max(0.0, value))


if __name__ == "__main__":
    main()
