"""Direction rules on closed-bar snapshots.

fg-trend-0.1.0 holds a trade until its stop or target.
fg-trend-0.2.0 uses the same entries and also exits when the closed H4 regime
is no longer in the trade's direction. That exit was reserved in the 0.1.0 spec.
fg-trend-0.3.0 keeps the 0.1.0 stop and target, and requires the pullback to
reach the slow EMA before a resume can enter. The 0.2.0 exit stays off.
fg-trend-0.4.0 keeps the 0.1.0 entries and only allows a new one while the
UTC clock is inside the profile session. Open trades still exit at the stop
or the target.
fg-trend-0.5.0 drops the pullback, RSI band, and session filter. A new entry
requires the confirmed higher-timeframe trend and a fresh M15 MACD histogram
cross in that direction. The stop and target stay as in 0.1.0.
"""

from __future__ import annotations

from dataclasses import dataclass

from forexgold.types import IndicatorSnapshot, Reason, Signal

STRATEGY_VERSION = "fg-trend-0.1.0"


@dataclass(frozen=True)
class StrategyParameters:
    ema_fast_period: int
    ema_slow_period: int
    rsi_period: int
    rsi_long_min: float
    rsi_long_max: float
    rsi_short_min: float
    rsi_short_max: float
    macd_fast: int
    macd_slow: int
    macd_signal: int
    atr_period: int
    sl_atr_mult: float
    reward_multiple: float
    max_spread_atr_fraction: float
    min_atr_price: float
    max_atr_price: float
    require_session: bool
    exit_on_regime_break: bool = False
    pullback_to_slow_ema: bool = False
    session_start: str | None = None
    session_end: str | None = None
    entry_mode: str = "pullback"


@dataclass(frozen=True)
class StrategyProfile:
    version: str
    name: str
    logical_symbols: tuple[str, ...]
    parameters: StrategyParameters


def load_strategy_profile(data: dict) -> StrategyProfile:
    parameters = data["parameters"]
    return StrategyProfile(
        version=data["version"],
        name=data["profile"],
        logical_symbols=tuple(data["logicalSymbols"]),
        parameters=StrategyParameters(
            ema_fast_period=parameters["emaFastPeriod"],
            ema_slow_period=parameters["emaSlowPeriod"],
            rsi_period=parameters["rsiPeriod"],
            rsi_long_min=parameters["rsiLongMin"],
            rsi_long_max=parameters["rsiLongMax"],
            rsi_short_min=parameters["rsiShortMin"],
            rsi_short_max=parameters["rsiShortMax"],
            macd_fast=parameters["macdFast"],
            macd_slow=parameters["macdSlow"],
            macd_signal=parameters["macdSignal"],
            atr_period=parameters["atrPeriod"],
            sl_atr_mult=parameters["slAtrMult"],
            reward_multiple=parameters["rewardMultiple"],
            max_spread_atr_fraction=parameters["maxSpreadAtrFraction"],
            min_atr_price=parameters["minAtrPrice"],
            max_atr_price=parameters["maxAtrPrice"],
            require_session=parameters["requireSession"],
            exit_on_regime_break=bool(parameters.get("exitOnRegimeBreak", False)),
            pullback_to_slow_ema=bool(parameters.get("pullbackToSlowEma", False)),
            session_start=parameters.get("sessionStart"),
            session_end=parameters.get("sessionEnd"),
            entry_mode=str(parameters.get("entryMode", "pullback")),
        ),
    )


def regime(snapshot: IndicatorSnapshot) -> str:
    if snapshot.close > snapshot.ema_slow and snapshot.ema_fast > snapshot.ema_slow:
        return "bullish"
    if snapshot.close < snapshot.ema_slow and snapshot.ema_fast < snapshot.ema_slow:
        return "bearish"
    return "neutral"


def regime_broken(direction: str, higher_regime: str) -> bool:
    """True when a closed H4 regime no longer supports the open trade."""
    if direction == "long":
        return higher_regime != "bullish"
    if direction == "short":
        return higher_regime != "bearish"
    return False


def finalize_direction(long_ok: bool, short_ok: bool) -> tuple[str, tuple[Reason, ...]]:
    if long_ok and short_ok:
        return "flat", (
            Reason("CONFLICTING_RULES", False, "Long and short rules both passed."),
        )
    if long_ok:
        return "long", (Reason("DIRECTION", True, "Long rules passed."),)
    if short_ok:
        return "short", (Reason("DIRECTION", True, "Short rules passed."),)
    return "flat", (Reason("DIRECTION", False, "Entry rules did not pass."),)


def evaluate_signal(
    profile: StrategyProfile,
    logical_symbol: str,
    higher: IndicatorSnapshot,
    confirmation: IndicatorSnapshot,
    previous: IndicatorSnapshot,
    entry: IndicatorSnapshot,
    spread_price: float,
) -> Signal:
    parameters = profile.parameters
    higher_regime = regime(higher)
    confirmation_regime = regime(confirmation)
    reasons: list[Reason] = []

    long_trend = higher_regime == "bullish" and confirmation_regime == "bullish" and (
        confirmation.macd_main > confirmation.macd_signal
    )
    short_trend = higher_regime == "bearish" and confirmation_regime == "bearish" and (
        confirmation.macd_main < confirmation.macd_signal
    )
    reasons.append(Reason("H4_REGIME", higher_regime != "neutral", higher_regime))
    reasons.append(
        Reason(
            "H1_CONFIRM",
            long_trend or short_trend,
            confirmation_regime,
        )
    )

    spread_limit = parameters.max_spread_atr_fraction * entry.atr
    spread_ok = entry.atr > 0 and spread_price <= spread_limit
    atr_ok = _atr_ok(parameters.min_atr_price, parameters.max_atr_price, entry.atr)
    session_ok = _session_ok(parameters, entry.bar_open_time)
    reasons.append(Reason("SPREAD", spread_ok, f"{spread_price} vs {spread_limit}"))
    reasons.append(Reason("ATR", atr_ok, str(entry.atr)))
    reasons.append(Reason("SESSION", session_ok, entry.bar_open_time.strftime("%H:%M")))

    long_ok = long_trend and _long_entry(parameters, previous, entry) and spread_ok and atr_ok and session_ok
    short_ok = short_trend and _short_entry(parameters, previous, entry) and spread_ok and atr_ok and session_ok
    direction, direction_reasons = finalize_direction(long_ok, short_ok)
    reasons.extend(direction_reasons)
    return Signal(
        version=profile.version,
        logical_symbol=logical_symbol,
        direction=direction,
        bar_open_time=entry.bar_open_time,
        reasons=tuple(reasons),
    )


def _pulled_back(
    to_slow: bool,
    previous_extreme: float,
    entry_extreme: float,
    previous_fast: float,
    entry_fast: float,
    previous_slow: float,
    entry_slow: float,
    touched_from_above: bool,
) -> bool:
    if to_slow:
        level_previous, level_entry = previous_slow, entry_slow
    else:
        level_previous, level_entry = previous_fast, entry_fast
    if touched_from_above:
        return previous_extreme <= level_previous or entry_extreme <= level_entry
    return previous_extreme >= level_previous or entry_extreme >= level_entry


def _session_ok(parameters: StrategyParameters, moment) -> bool:
    if not parameters.require_session:
        return True
    start = _minutes(parameters.session_start)
    end = _minutes(parameters.session_end)
    if start is None or end is None or start >= end:
        return False
    clock = moment.hour * 60 + moment.minute
    return start <= clock < end


def _minutes(value: str | None) -> int | None:
    if value is None or len(value) != 5 or value[2] != ":":
        return None
    hour, minute = value.split(":")
    if not (hour.isdigit() and minute.isdigit()):
        return None
    return int(hour) * 60 + int(minute)


def _atr_ok(floor: float, ceiling: float, atr_value: float) -> bool:
    if atr_value <= 0:
        return False
    if floor > 0 and atr_value < floor:
        return False
    if ceiling > 0 and atr_value > ceiling:
        return False
    return True


def _long_entry(
    parameters: StrategyParameters, previous: IndicatorSnapshot, entry: IndicatorSnapshot
) -> bool:
    if parameters.entry_mode == "macd_cross":
        return entry.close > entry.ema_slow and entry.macd_hist > 0 and entry.macd_hist_previous <= 0
    pulled_back = _pulled_back(
        parameters.pullback_to_slow_ema,
        previous.low,
        entry.low,
        previous.ema_fast,
        entry.ema_fast,
        previous.ema_slow,
        entry.ema_slow,
        touched_from_above=True,
    )
    resumed = entry.close > entry.ema_fast and entry.close > entry.ema_slow
    rsi_ok = parameters.rsi_long_min <= entry.rsi <= parameters.rsi_long_max
    macd_ok = entry.macd_hist > 0 and entry.macd_hist > entry.macd_hist_previous
    return pulled_back and resumed and rsi_ok and macd_ok


def _short_entry(
    parameters: StrategyParameters, previous: IndicatorSnapshot, entry: IndicatorSnapshot
) -> bool:
    if parameters.entry_mode == "macd_cross":
        return entry.close < entry.ema_slow and entry.macd_hist < 0 and entry.macd_hist_previous >= 0
    pulled_back = _pulled_back(
        parameters.pullback_to_slow_ema,
        previous.high,
        entry.high,
        previous.ema_fast,
        entry.ema_fast,
        previous.ema_slow,
        entry.ema_slow,
        touched_from_above=False,
    )
    resumed = entry.close < entry.ema_fast and entry.close < entry.ema_slow
    rsi_ok = parameters.rsi_short_min <= entry.rsi <= parameters.rsi_short_max
    macd_ok = entry.macd_hist < 0 and entry.macd_hist < entry.macd_hist_previous
    return pulled_back and resumed and rsi_ok and macd_ok
