from __future__ import annotations

import json
from datetime import datetime
from pathlib import Path

import pytest

from forexgold.indicators import atr, ema, macd, rsi
from forexgold.parity import DISCLAIMER, fixture_path, load_fixture, main
from dataclasses import replace

from forexgold.strategy import evaluate_signal, finalize_direction, load_strategy_profile
from forexgold.types import IndicatorSnapshot

ROOT = Path(__file__).resolve().parents[2]


def _snapshot(payload: dict) -> IndicatorSnapshot:
    return IndicatorSnapshot(
        timeframe=payload["timeframe"],
        bar_open_time=datetime.fromisoformat(payload["barOpenTime"].replace("Z", "+00:00")),
        close=payload["close"],
        high=payload["high"],
        low=payload["low"],
        ema_fast=payload["emaFast"],
        ema_slow=payload["emaSlow"],
        rsi=payload["rsi"],
        macd_main=payload["macdMain"],
        macd_signal=payload["macdSignal"],
        macd_hist=payload["macdHist"],
        macd_hist_previous=payload["macdHistPrevious"],
        atr=payload["atr"],
    )


def _profile(name: str):
    path = ROOT / "shared" / "schemas" / "examples" / f"strategy-{name}.json"
    return load_strategy_profile(json.loads(path.read_text(encoding="utf-8")))


def _same_numbers(actual, expected) -> None:
    assert len(actual) == len(expected)
    for left, right in zip(actual, expected):
        if right is None:
            assert left is None
        else:
            assert left == pytest.approx(right, rel=0, abs=1e-12)


def test_indicator_fixture_matches_hand_calculations():
    fixture = load_fixture()
    for case in fixture["indicators"]:
        if case["fn"] == "ema":
            _same_numbers(ema(case["values"], case["period"]), case["expected"])
        elif case["fn"] == "rsi":
            _same_numbers(rsi(case["values"], case["period"]), case["expected"])
        elif case["fn"] == "atr":
            _same_numbers(
                atr(case["highs"], case["lows"], case["closes"], case["period"]),
                case["expected"],
            )
        elif case["fn"] == "macd":
            line, signal, histogram = macd(
                case["values"], case["fast"], case["slow"], case["signal"]
            )
            _same_numbers(line, case["expectedLine"])
            _same_numbers(signal, case["expectedSignal"])
            _same_numbers(histogram, case["expectedHist"])
        else:
            raise AssertionError(case["fn"])


def test_signal_fixture_directions():
    fixture = load_fixture()
    for case in fixture["signals"]:
        signal = evaluate_signal(
            _profile(case["profile"]),
            case["logicalSymbol"],
            _snapshot(case["higher"]),
            _snapshot(case["confirmation"]),
            _snapshot(case["previous"]),
            _snapshot(case["entry"]),
            case["spreadPrice"],
        )
        assert signal.direction == case["expectedDirection"]
        assert signal.version == fixture["strategyVersion"]


def test_conflicting_rules_are_flat():
    fixture = load_fixture()
    conflict = fixture["conflict"]
    direction, reasons = finalize_direction(conflict["longOk"], conflict["shortOk"])
    assert direction == conflict["expectedDirection"]
    assert reasons[0].rule == conflict["expectedRule"]


def test_wide_forex_spread_is_flat():
    fixture = load_fixture()
    case = next(item for item in fixture["signals"] if item["name"] == "long")
    signal = evaluate_signal(
        _profile("forex"),
        "EURUSD",
        _snapshot(case["higher"]),
        _snapshot(case["confirmation"]),
        _snapshot(case["previous"]),
        _snapshot(case["entry"]),
        spread_price=0.0003,
    )
    assert signal.direction == "flat"
    assert any(reason.rule == "SPREAD" and not reason.passed for reason in signal.reasons)


def test_slow_ema_pullback_rejects_a_fast_ema_touch():
    fixture = load_fixture()
    case = next(item for item in fixture["signals"] if item["name"] == "long")
    higher = _snapshot(case["higher"])
    confirmation = _snapshot(case["confirmation"])
    previous = _snapshot(case["previous"])
    entry = _snapshot(case["entry"])
    profile = _profile("forex-0.3.0")
    shallow = evaluate_signal(profile, "EURUSD", higher, confirmation, previous, entry, case["spreadPrice"])
    assert shallow.direction == "flat"
    deep = evaluate_signal(
        profile,
        "EURUSD",
        higher,
        confirmation,
        replace(previous, low=previous.ema_slow),
        entry,
        case["spreadPrice"],
    )
    assert deep.direction == "long"


def test_session_window_uses_the_bar_open_in_utc():
    fixture = load_fixture()
    case = next(item for item in fixture["signals"] if item["name"] == "long")
    higher = _snapshot(case["higher"])
    confirmation = _snapshot(case["confirmation"])
    previous = _snapshot(case["previous"])
    entry = _snapshot(case["entry"])
    forex = _profile("forex-0.4.0")
    assert evaluate_signal(forex, "EURUSD", higher, confirmation, previous, entry, case["spreadPrice"]).direction == "long"
    early = replace(entry, bar_open_time=entry.bar_open_time.replace(hour=6, minute=45))
    closing = replace(entry, bar_open_time=entry.bar_open_time.replace(hour=20, minute=0))
    for blocked in (early, closing):
        signal = evaluate_signal(forex, "EURUSD", higher, confirmation, previous, blocked, case["spreadPrice"])
        assert signal.direction == "flat"
        assert any(reason.rule == "SESSION" and not reason.passed for reason in signal.reasons)
    gold = _profile("gold-0.4.0")
    before_gold = replace(entry, bar_open_time=entry.bar_open_time.replace(hour=7, minute=0))
    gold_open = replace(entry, bar_open_time=entry.bar_open_time.replace(hour=8, minute=0))
    assert evaluate_signal(gold, "XAUUSD", higher, confirmation, previous, before_gold, case["spreadPrice"]).direction == "flat"
    assert evaluate_signal(gold, "XAUUSD", higher, confirmation, previous, gold_open, case["spreadPrice"]).direction == "long"


def test_macd_cross_ignores_a_histogram_that_was_already_positive():
    fixture = load_fixture()
    case = next(item for item in fixture["signals"] if item["name"] == "long")
    higher = _snapshot(case["higher"])
    confirmation = _snapshot(case["confirmation"])
    previous = _snapshot(case["previous"])
    entry = _snapshot(case["entry"])
    profile = _profile("forex-0.5.0")
    assert evaluate_signal(profile, "EURUSD", higher, confirmation, previous, entry, case["spreadPrice"]).direction == "flat"
    crossed = replace(entry, macd_hist_previous=-0.0001)
    assert evaluate_signal(profile, "EURUSD", higher, confirmation, previous, crossed, case["spreadPrice"]).direction == "long"


def test_parity_output_disclaims_performance(capsys):
    assert fixture_path().is_file()
    main()
    output = capsys.readouterr().out
    assert DISCLAIMER in output
    assert "not a performance result" in output
