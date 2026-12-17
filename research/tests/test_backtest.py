from __future__ import annotations

import json
import struct

import pytest
from datetime import datetime, timedelta, timezone
from pathlib import Path

from forexgold.backtest.bars import Series, last_closed, resample
from forexgold.backtest.costs import START_EQUITY, SYMBOLS, swap_usd
from forexgold.backtest.dukascopy import QuoteBar, aggregate_hour, hours_for
from forexgold.backtest.ev import parse_records
from forexgold.backtest.engine import BookResult, ForcedSignal, Trade, run_book
from forexgold.backtest.report import decide
from forexgold.risk import load_risk_profile
from forexgold.strategy import load_strategy_profile, regime_broken
from forexgold.types import IndicatorSnapshot

ROOT = Path(__file__).resolve().parents[2]
UTC = timezone.utc


def _profile(name: str):
    path = ROOT / "shared" / "schemas" / "examples" / f"strategy-{name}.json"
    return load_strategy_profile(json.loads(path.read_text(encoding="utf-8")))


def _risk():
    path = ROOT / "shared" / "schemas" / "examples" / "risk-default.json"
    return load_risk_profile(json.loads(path.read_text(encoding="utf-8")))


def _bar(moment: datetime, bid: float, ask: float, bid_high: float | None = None, bid_low: float | None = None) -> QuoteBar:
    high = bid if bid_high is None else bid_high
    low = bid if bid_low is None else bid_low
    spread = ask - bid
    return QuoteBar(
        open_time=moment,
        bid_open=bid,
        bid_high=high,
        bid_low=low,
        bid_close=bid,
        ask_open=ask,
        ask_high=high + spread,
        ask_low=low + spread,
        ask_close=ask,
        ticks=1,
    )


def _series(symbol: str, bars: list[QuoteBar]) -> Series:
    empty = [None] * len(bars)
    return Series(symbol, bars, empty, empty, empty, empty)


def test_tick_hour_aggregates_to_one_m15_bucket():
    hour = datetime(2024, 1, 2, 10, tzinfo=UTC)
    blob = struct.pack(">IIIff", 1_000, 110_012, 110_000, 1.0, 1.0)
    blob += struct.pack(">IIIff", 20_000, 110_020, 110_008, 1.0, 1.0)
    bars = aggregate_hour(blob, hour, 1e-5)
    assert len(bars) == 1
    assert bars[0].open_time == hour
    assert bars[0].bid_open == pytest.approx(1.10000)
    assert bars[0].bid_close == pytest.approx(1.10008)
    assert bars[0].ask_high == pytest.approx(1.10020)


def test_ev_record_keeps_bid_and_ask():
    bars = parse_records(
        [
            {
                "ts": 1704146400,
                "o": 1.10427,
                "h": 1.10433,
                "l": 1.10423,
                "c": 1.10431,
                "ao": 1.10481,
                "ah": 1.10491,
                "al": 1.10476,
                "ac": 1.10486,
                "v": 10,
            }
        ]
    )
    assert len(bars) == 1
    assert bars[0].bid_close == pytest.approx(1.10431)
    assert bars[0].ask_close == pytest.approx(1.10486)
    assert bars[0].open_time.tzinfo is not None


def test_weekend_request_window():
    assert list(hours_for(datetime(2024, 1, 6).date())) == []
    assert list(hours_for(datetime(2024, 1, 7).date())) == [21, 22, 23]


def test_higher_timeframe_waits_for_the_close():
    opens = [
        datetime(2024, 1, 2, 9, tzinfo=UTC),
        datetime(2024, 1, 2, 10, tzinfo=UTC),
    ]
    decision = datetime(2024, 1, 2, 10, 15, tzinfo=UTC)
    assert last_closed(opens, timedelta(hours=1), decision) == 0
    assert last_closed(opens, timedelta(hours=1), datetime(2024, 1, 2, 11, tzinfo=UTC)) == 1


def test_resample_aligns_h4_to_utc_grid():
    start = datetime(2024, 1, 2, 0, tzinfo=UTC)
    bars = [_bar(start + timedelta(minutes=15 * index), 1.1, 1.1001) for index in range(8)]
    h4 = resample(bars, 240)
    assert len(h4) == 1
    assert h4[0].open_time == start
    assert h4[0].bid_close == 1.1


def test_swap_uses_the_declared_rate_gap():
    amount = swap_usd("EURUSD", 1.10, None, long=True, nights=1)
    assert amount == (100_000 * 1.10 * (0.035 - 0.050) / 365)


def test_take_profit_and_stop_priority():
    start = datetime(2024, 1, 2, 10, tzinfo=UTC)
    quiet = _bar(start, 1.10, 1.10012)
    winner = _bar(start + timedelta(minutes=15), 1.10, 1.10012, bid_high=1.107, bid_low=1.099)
    both = _bar(start + timedelta(minutes=15), 1.10, 1.10012, bid_high=1.12, bid_low=1.09)
    held = _bar(start + timedelta(minutes=15), 1.10, 1.10012, bid_high=1.101, bid_low=1.099)
    gap = _bar(start + timedelta(minutes=30), 1.09, 1.09012, bid_high=1.091, bid_low=1.089)
    profile = _profile("forex")
    risk = _risk()

    def only_first(_symbol, index, _bar):
        if index == 0:
            return ForcedSignal("long", 0.002)
        return None

    filled = run_book(
        ["EURUSD"],
        {"EURUSD": _series("EURUSD", [quiet, winner])},
        {"EURUSD": profile},
        risk,
        label="win",
        signal_override=only_first,
    )
    assert len(filled.trades) == 1
    assert filled.trades[0].reason == "take_profit"
    assert filled.trades[0].stop is not None
    assert filled.trades[0].net > 0

    stopped = run_book(
        ["EURUSD"],
        {"EURUSD": _series("EURUSD", [quiet, both])},
        {"EURUSD": profile},
        risk,
        label="both",
        signal_override=only_first,
    )
    assert stopped.trades[0].reason == "stop"
    assert stopped.trades[0].net < 0

    gapped = run_book(
        ["EURUSD"],
        {"EURUSD": _series("EURUSD", [quiet, held, gap])},
        {"EURUSD": profile},
        risk,
        label="gap",
        signal_override=only_first,
    )
    assert gapped.trades[0].reason == "gap_stop"
    assert gapped.trades[0].exit < gapped.trades[0].stop


def test_regime_exit_fills_at_the_next_open_before_a_later_target():
    assert regime_broken("long", "neutral")
    assert not regime_broken("long", "bullish")
    start = datetime(2024, 1, 2, 10, tzinfo=UTC)
    bars = [
        _bar(start, 1.10, 1.10012),
        _bar(start + timedelta(minutes=15), 1.101, 1.10112),
        _bar(start + timedelta(minutes=30), 1.101, 1.10112, bid_high=1.20, bid_low=1.1005),
    ]
    held = _series("EURUSD", bars)
    held.higher = [None, _snapshot("neutral"), _snapshot("bullish")]
    profile = _profile("forex")
    risk = _risk()

    def only_first(_symbol, index, _bar):
        if index == 0:
            return ForcedSignal("long", 0.002)
        return None

    kept = run_book(
        ["EURUSD"],
        {"EURUSD": held},
        {"EURUSD": profile},
        risk,
        label="hold",
        signal_override=only_first,
    )
    assert kept.trades[0].reason == "take_profit"
    exiting = run_book(
        ["EURUSD"],
        {"EURUSD": held},
        {"EURUSD": _profile("forex-0.2.0")},
        risk,
        label="exit",
        signal_override=only_first,
    )
    assert exiting.trades[0].reason == "regime_exit"
    assert exiting.trades[0].exit < exiting.trades[0].take_profit
    assert exiting.trades[0].stop is not None


def _snapshot(state: str) -> IndicatorSnapshot:
    close = 1.1
    slow = 1.0 if state == "bullish" else 1.2 if state == "bearish" else 1.1
    fast = slow + (0.01 if state == "bullish" else -0.01 if state == "bearish" else 0.0)
    moment = datetime(2024, 1, 2, tzinfo=UTC)
    return IndicatorSnapshot("H4", moment, close, close, close, fast, slow, 50, 0, 0, 0, 0, 0.001)


def test_decision_revises_a_flat_book_and_keeps_a_stable_gain():
    flat = _books(START_EQUITY)
    gain = _books(START_EQUITY + 200)
    perturbations = {name: gain for name in ("rsi+2", "rsi-2")}
    revised = decide(flat, perturbations, flat)
    assert revised.outcome == "REVISE"
    continued = decide(gain, perturbations, gain)
    assert continued.outcome == "CONTINUE_TO_M4"
    flipped = decide(gain, {"rsi+2": flat}, gain)
    assert flipped.outcome == "REVISE"


def _books(equity: float) -> dict[str, BookResult]:
    moment = datetime(2024, 1, 2, tzinfo=UTC)
    trade = Trade(
        symbol="EURUSD",
        direction="long",
        opened_at=moment,
        closed_at=moment,
        entry=1.1,
        exit=1.2,
        stop=1.0,
        take_profit=1.3,
        lots=0.1,
        reason="take_profit",
        net=1.0,
        swap=0.0,
        slippage=0.0,
    )
    return {
        symbol: BookResult(
            label=symbol,
            trades=[trade] * 20,
            final_equity=equity,
            bars=6_000,
        )
        for symbol in SYMBOLS
    }
