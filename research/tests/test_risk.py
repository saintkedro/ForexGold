from __future__ import annotations

import json
from datetime import date, datetime, timedelta
from pathlib import Path

import pytest

from forexgold.risk import (
    AccountView,
    EntryProposal,
    LicenseView,
    OpenPosition,
    ProfileError,
    RiskEngine,
    RiskState,
    SymbolSpec,
    load_risk_profile,
)

ROOT = Path(__file__).resolve().parents[2]
BAR_TIME = datetime.fromisoformat("2026-12-17T13:45:00+00:00")
DAY = date(2026, 12, 17)


def _profile(overrides: dict | None = None):
    payload = json.loads(
        (ROOT / "shared" / "schemas" / "examples" / "risk-default.json").read_text(encoding="utf-8")
    )
    if overrides:
        payload.update(overrides)
    return load_risk_profile(payload)


def _engine(profile=None, **state):
    profile = profile or _profile()
    baseline = RiskState(day=DAY, day_start_equity=10_000, equity_peak=10_000)
    for key, value in state.items():
        setattr(baseline, key, value)
    return RiskEngine(profile, baseline)


def _account(**overrides) -> AccountView:
    payload = {
        "login": "10000001",
        "equity": 10_000.0,
        "trade_mode": "demo",
        "broker_date": DAY,
        "live_trading_input": False,
    }
    payload.update(overrides)
    return AccountView(**payload)


def _license(**overrides) -> LicenseView:
    payload = {"valid_within_grace": True, "modes": "demo"}
    payload.update(overrides)
    return LicenseView(**payload)


def _symbol(**overrides) -> SymbolSpec:
    payload = {
        "logical_symbol": "EURUSD",
        "broker_symbol": "EURUSD",
        "bid": 1.10012,
        "ask": 1.1002,
        "point": 0.00001,
        "digits": 5,
        "tick_size": 0.00001,
        "tick_value_account_ccy": 1.0,
        "volume_min": 0.01,
        "volume_step": 0.01,
        "volume_max": 50,
    }
    payload.update(overrides)
    return SymbolSpec(**payload)


def _proposal(**overrides) -> EntryProposal:
    payload = {
        "direction": "long",
        "bar_open_time": BAR_TIME,
        "atr": 0.0009,
        "sl_atr_mult": 1.5,
        "max_spread_atr_fraction": 0.10,
    }
    payload.update(overrides)
    return EntryProposal(**payload)


def _codes(decision) -> list[str]:
    return [item.code for item in decision.rejections]


def test_sizes_the_documented_half_percent_example():
    decision = _engine().submit(_account(), _license(), _symbol(), _proposal())
    assert decision.accepted
    assert decision.lots == pytest.approx(0.37)
    assert decision.stop_loss == pytest.approx(1.09885)
    assert decision.take_profit == pytest.approx(1.1029)
    assert decision.stop_loss is not None and decision.stop_loss > 0


def test_missing_stop_sends_no_order():
    decision = _engine().submit(_account(), _license(), _symbol(), _proposal(atr=0))
    assert not decision.accepted
    assert decision.lots is None
    assert "STOP_DISTANCE" in _codes(decision)


def test_lot_below_volume_minimum_is_rejected():
    decision = _engine().submit(
        _account(), _license(), _symbol(volume_min=0.5), _proposal()
    )
    assert not decision.accepted
    assert _codes(decision)[0] == "SIZING"


def test_zero_tick_value_is_rejected():
    decision = _engine().submit(
        _account(), _license(), _symbol(tick_value_account_ccy=0), _proposal()
    )
    assert not decision.accepted
    assert _codes(decision)[0] == "SYMBOL_SPEC"


def test_fourth_open_position_is_rejected():
    positions = {
        f"SYM{index}": OpenPosition(f"SYM{index}", f"id-{index}", "long", 0.1)
        for index in range(3)
    }
    decision = _engine(positions=positions).submit(_account(), _license(), _symbol(), _proposal())
    assert _codes(decision)[0] == "MAX_POSITIONS"


def test_sixth_trade_of_the_day_is_rejected():
    decision = _engine(trades_today=5).submit(_account(), _license(), _symbol(), _proposal())
    assert _codes(decision)[0] == "MAX_TRADES_DAY"


def test_daily_loss_flattens_and_blocks():
    engine = _engine(
        positions={"GBPUSD": OpenPosition("GBPUSD", "held", "long", 0.1)}
    )
    decision = engine.submit(_account(equity=9_800), _license(), _symbol(), _proposal())
    assert not decision.accepted
    assert "DAILY_LOSS" in _codes(decision)
    assert decision.flatten
    assert engine.state.positions == {}
    assert engine.state.daily_locked


def test_drawdown_lock_persists_across_the_next_day():
    engine = _engine()
    first = engine.submit(_account(equity=9_000), _license(), _symbol(), _proposal())
    assert "DRAWDOWN" in _codes(first)
    assert first.flatten
    assert engine.state.drawdown_locked
    second = engine.submit(
        _account(equity=9_000, broker_date=DAY + timedelta(days=1)),
        _license(),
        _symbol(),
        _proposal(),
    )
    assert not second.accepted
    assert engine.state.drawdown_locked
    assert "DRAWDOWN" in _codes(second)


def test_three_losses_pause_until_the_next_broker_date():
    engine = _engine(
        positions={"GBPUSD": OpenPosition("GBPUSD", "held", "long", 0.1)}
    )
    for _ in range(3):
        engine.record_close("EURUSD", net_profit=-10, closed_on=DAY)
    paused = engine.submit(_account(), _license(), _symbol(), _proposal())
    assert _codes(paused)[0] == "PAUSED"
    assert not paused.flatten
    assert "GBPUSD" in engine.state.positions
    resumed = engine.submit(
        _account(broker_date=DAY + timedelta(days=1)),
        _license(),
        _symbol(),
        _proposal(),
    )
    assert resumed.accepted


def test_same_signal_identity_is_sent_once():
    engine = _engine()
    first = engine.submit(_account(), _license(), _symbol(), _proposal())
    second = engine.submit(_account(), _license(), _symbol(), _proposal())
    assert first.accepted
    assert not second.accepted
    assert _codes(second)[0] == "DUPLICATE"
    assert len(engine.state.positions) == 1


def test_real_account_is_live_disabled():
    decision = _engine().submit(
        _account(trade_mode="real"), _license(), _symbol(), _proposal()
    )
    assert _codes(decision)[0] == "LIVE_DISABLED"
    assert not decision.accepted


def test_five_percent_risk_is_rejected_by_the_ceiling():
    with pytest.raises(ProfileError) as caught:
        _profile({"riskPerTradePct": 5})
    assert caught.value.code == "RISK_CEILING"


def test_netting_account_with_volume_is_rejected():
    decision = _engine().submit(
        _account(),
        _license(),
        _symbol(hedging_account=False, net_volume=1),
        _proposal(),
    )
    assert _codes(decision)[0] == "SYMBOL_OCCUPIED"


def test_wide_spread_is_rejected():
    decision = _engine().submit(
        _account(),
        _license(),
        _symbol(bid=1.1, ask=1.1003),
        _proposal(),
    )
    assert "SPREAD" in _codes(decision)
    assert not decision.accepted
