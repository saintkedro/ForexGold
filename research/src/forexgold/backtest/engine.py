"""Event-driven bar loop for one account.

Orders stay inside this process. Nothing here reaches a broker.
"""

from __future__ import annotations

from bisect import bisect_right
from dataclasses import dataclass, field
from datetime import datetime, timedelta

from forexgold.backtest.bars import Series
from forexgold.backtest.costs import (
    LOGIN,
    SPECS,
    START_EQUITY,
    slippage_price,
    swap_usd,
    tick_value_usd,
)
from forexgold.backtest.dukascopy import QuoteBar
from forexgold.risk import (
    AccountView,
    EntryProposal,
    LicenseView,
    RiskEngine,
    RiskProfile,
    RiskState,
    SymbolSpec,
)
from forexgold.strategy import StrategyProfile, evaluate_signal, regime, regime_broken


@dataclass
class Trade:
    symbol: str
    direction: str
    opened_at: datetime
    closed_at: datetime
    entry: float
    exit: float
    stop: float | None
    take_profit: float | None
    lots: float
    reason: str
    net: float
    swap: float
    slippage: float


@dataclass
class BookResult:
    label: str
    trades: list[Trade] = field(default_factory=list)
    final_equity: float = START_EQUITY
    max_drawdown_pct: float = 0.0
    bars: int = 0
    signals: int = 0
    rejections: dict[str, int] = field(default_factory=dict)
    open_positions: int = 0
    unrealized: float = 0.0
    swap_usd: float = 0.0
    slippage_usd: float = 0.0
    first_ready: datetime | None = None
    last_bar: datetime | None = None
    skipped_conversion: int = 0


@dataclass
class _Position:
    symbol: str
    direction: str
    lots: float
    entry: float
    stop: float
    take_profit: float
    opened_at: datetime
    swap_usd: float = 0.0
    last_swap_boundary: datetime | None = None
    slip_price: float = 0.0


@dataclass
class _Pending:
    bar_index: int
    direction: str
    atr: float
    sl_mult: float
    max_spread_fraction: float
    bar_open_time: datetime


@dataclass(frozen=True)
class ForcedSignal:
    direction: str
    atr: float


def run_book(
    traded: list[str],
    market: dict[str, Series],
    profiles: dict[str, StrategyProfile],
    risk_profile: RiskProfile,
    *,
    label: str,
    spread_extra: dict[str, float] | None = None,
    signal_override=None,
) -> BookResult:
    extras = spread_extra or {}
    events: list[tuple[datetime, str, int]] = []
    for symbol in traded:
        for index, bar in enumerate(market[symbol].bars):
            events.append((bar.open_time, symbol, index))
    events.sort()
    if not events:
        return BookResult(label=label)

    first_day = events[0][0].date()
    engine = RiskEngine(
        risk_profile,
        RiskState(day=first_day, day_start_equity=START_EQUITY, equity_peak=START_EQUITY),
    )
    cash = START_EQUITY
    positions: dict[str, _Position] = {}
    pending: dict[str, _Pending | None] = {symbol: None for symbol in traded}
    regime_exit_from: dict[str, int | None] = {symbol: None for symbol in traded}
    last_quote: dict[str, QuoteBar] = {}
    result = BookResult(label=label)
    peak = START_EQUITY
    license_view = LicenseView(valid_within_grace=True, modes="demo")
    usdjpy_times = [bar.open_time for bar in market["USDJPY"].bars] if "USDJPY" in market else []
    usdjpy_prices = [bar.bid_close for bar in market["USDJPY"].bars] if "USDJPY" in market else []

    def rate_at(moment: datetime) -> float | None:
        if not usdjpy_times:
            return None
        index = bisect_right(usdjpy_times, moment) - 1
        if index < 0:
            return None
        return usdjpy_prices[index]

    def price_pnl(position: _Position, exit_price: float, moment: datetime) -> float:
        spec = SPECS[position.symbol]
        value = tick_value_usd(position.symbol, exit_price, rate_at(moment))
        if value is None:
            value = tick_value_usd(position.symbol, position.entry, rate_at(moment))
        if value is None:
            return 0.0
        delta = exit_price - position.entry if position.direction == "long" else position.entry - exit_price
        return (delta / spec.tick_size) * value * position.lots

    def floating(mark: str, current: str) -> float:
        total = 0.0
        for position in positions.values():
            raw = last_quote.get(position.symbol)
            if raw is None:
                continue
            quote = _shift(raw, extras.get(position.symbol, 0.0))
            use_open = mark == "open" and position.symbol == current
            if position.direction == "long":
                exit_price = quote.bid_open if use_open else quote.bid_close
            else:
                exit_price = quote.ask_open if use_open else quote.ask_close
            total += price_pnl(position, exit_price, quote.open_time) + position.swap_usd
        return total

    def equity_at(mark: str, current: str) -> float:
        return cash + floating(mark, current)

    def remember_drawdown(equity: float) -> None:
        nonlocal peak
        if equity > peak:
            peak = equity
        if peak > 0:
            result.max_drawdown_pct = max(result.max_drawdown_pct, (peak - equity) / peak * 100)

    for moment, symbol, index in events:
        bar = market[symbol].bars[index]
        last_quote[symbol] = bar
        result.bars += 1
        result.last_bar = bar.open_time
        if result.first_ready is None and _ready(market[symbol], index):
            result.first_ready = bar.open_time
        engine.roll_day(bar.open_time.date(), equity_at("open", symbol))
        _fill_pending(
            engine,
            symbol,
            index,
            bar,
            extras.get(symbol, 0.0),
            pending,
            positions,
            risk_profile,
            license_view,
            equity_at("open", symbol),
            rate_at(moment),
            result,
        )
        quote = _shift(bar, extras.get(symbol, 0.0))
        regime_due = regime_exit_from.get(symbol)
        if regime_due == index - 1 and symbol in positions:
            opened = _regime_open_exit(symbol, quote, positions[symbol], risk_profile)
            _close_position(
                engine, positions, symbol, opened[0], opened[1], bar.open_time, moment, cash_box := _Cash(cash), result, price_pnl, rate_at
            )
            cash = cash_box.value
            regime_exit_from[symbol] = None
        else:
            closed = _stop_exit(symbol, quote, positions.get(symbol), risk_profile)
            if closed is not None and symbol in positions:
                _close_position(
                    engine, positions, symbol, closed[0], closed[1], bar.open_time, moment, cash_box := _Cash(cash), result, price_pnl, rate_at
                )
                cash = cash_box.value
        _apply_swap(positions.get(symbol), bar, rate_at(moment))
        marked = equity_at("close", symbol)
        remember_drawdown(marked)
        if engine.update_limits(marked) and positions:
            reason = "flatten_drawdown" if engine.state.drawdown_locked else "flatten_daily"
            for held in list(positions):
                held_bar = last_quote.get(held)
                if held_bar is None:
                    continue
                quote = _shift(held_bar, extras.get(held, 0.0))
                position = positions[held]
                slip = slippage_price(held, risk_profile)
                position.slip_price += slip
                if position.direction == "long":
                    exit_price = quote.bid_close - slip
                else:
                    exit_price = quote.ask_close + slip
                _close_position(
                    engine, positions, held, exit_price, reason, held_bar.open_time, moment, cash_box := _Cash(cash), result, price_pnl, rate_at
                )
                cash = cash_box.value
            pending = {name: None for name in pending}
            remember_drawdown(equity_at("close", symbol))
            continue
        if symbol in positions:
            pending[symbol] = None
            regime_exit_from[symbol] = (
                index if _regime_break(market[symbol], index, positions[symbol], profiles[symbol]) else None
            )
            continue
        regime_exit_from[symbol] = None
        pending[symbol] = _make_pending(
            market[symbol], index, bar, profiles[symbol], extras.get(symbol, 0.0), signal_override, result
        )

    result.unrealized = floating("close", traded[-1])
    result.final_equity = cash + result.unrealized
    result.open_positions = len(positions)
    result.swap_usd = sum(trade.swap for trade in result.trades) + sum(pos.swap_usd for pos in positions.values())
    result.slippage_usd = sum(trade.slippage for trade in result.trades)
    for position in positions.values():
        result.slippage_usd += _slippage_amount(position, rate_at(position.opened_at))
    return result


class _Cash:
    def __init__(self, value: float) -> None:
        self.value = value


def _ready(series: Series, index: int) -> bool:
    return (
        series.entry[index] is not None
        and series.previous[index] is not None
        and series.higher[index] is not None
        and series.confirmation[index] is not None
    )


def _shift(bar: QuoteBar, extra: float) -> QuoteBar:
    half = extra / 2
    return QuoteBar(
        open_time=bar.open_time,
        bid_open=bar.bid_open - half,
        bid_high=bar.bid_high - half,
        bid_low=bar.bid_low - half,
        bid_close=bar.bid_close - half,
        ask_open=bar.ask_open + half,
        ask_high=bar.ask_high + half,
        ask_low=bar.ask_low + half,
        ask_close=bar.ask_close + half,
        ticks=bar.ticks,
    )


def _slippage_amount(position: _Position, usdjpy: float | None) -> float:
    value = tick_value_usd(position.symbol, position.entry, usdjpy)
    if value is None:
        return 0.0
    spec = SPECS[position.symbol]
    return (position.slip_price / spec.tick_size) * value * position.lots


def _fill_pending(
    engine: RiskEngine,
    symbol: str,
    index: int,
    bar: QuoteBar,
    extra: float,
    pending: dict[str, _Pending | None],
    positions: dict[str, _Position],
    risk_profile: RiskProfile,
    license_view: LicenseView,
    equity: float,
    usdjpy: float | None,
    result: BookResult,
) -> None:
    order = pending.get(symbol)
    if order is None or order.bar_index != index - 1 or symbol in positions:
        return
    pending[symbol] = None
    if bar.ask_open < bar.bid_open:
        return
    quote = _shift(bar, extra)
    value = tick_value_usd(symbol, quote.bid_open, usdjpy)
    if value is None:
        result.skipped_conversion += 1
        return
    spec = SPECS[symbol]
    slip = slippage_price(symbol, risk_profile)
    proposal = EntryProposal(
        direction=order.direction,
        bar_open_time=order.bar_open_time,
        atr=order.atr,
        sl_atr_mult=order.sl_mult,
        max_spread_atr_fraction=order.max_spread_fraction,
    )
    if slip >= order.atr * order.sl_mult:
        result.rejections["SLIPPAGE_INSIDE_STOP"] = result.rejections.get("SLIPPAGE_INSIDE_STOP", 0) + 1
        return
    symbol_spec = SymbolSpec(
        logical_symbol=symbol,
        broker_symbol=symbol,
        bid=quote.bid_open,
        ask=quote.ask_open,
        point=spec.point,
        digits=spec.digits,
        tick_size=spec.tick_size,
        tick_value_account_ccy=value,
        volume_min=spec.volume_min,
        volume_step=spec.volume_step,
        volume_max=spec.volume_max,
    )
    account = AccountView(
        login=LOGIN,
        equity=equity,
        trade_mode="demo",
        broker_date=bar.open_time.date(),
        live_trading_input=False,
    )
    decision = engine.submit(account, license_view, symbol_spec, proposal)
    if decision.flatten:
        return
    if not decision.accepted or decision.lots is None or decision.entry_reference is None:
        for rejection in decision.rejections:
            result.rejections[rejection.code] = result.rejections.get(rejection.code, 0) + 1
        return
    if decision.stop_loss is None or decision.take_profit is None:
        return
    fill = decision.entry_reference + slip if order.direction == "long" else decision.entry_reference - slip
    positions[symbol] = _Position(
        symbol=symbol,
        direction=order.direction,
        lots=decision.lots,
        entry=fill,
        stop=decision.stop_loss,
        take_profit=decision.take_profit,
        opened_at=bar.open_time,
        slip_price=slip,
    )


def _regime_break(series: Series, index: int, position: _Position, profile: StrategyProfile) -> bool:
    if not profile.parameters.exit_on_regime_break:
        return False
    higher = series.higher[index]
    if higher is None:
        return False
    return regime_broken(position.direction, regime(higher))


def _regime_open_exit(
    symbol: str, quote: QuoteBar, position: _Position, risk_profile: RiskProfile
) -> tuple[float, str]:
    slip = slippage_price(symbol, risk_profile)
    position.slip_price += slip
    if position.direction == "long":
        if quote.bid_open <= position.stop:
            return quote.bid_open - slip, "gap_stop"
        return quote.bid_open - slip, "regime_exit"
    if quote.ask_open >= position.stop:
        return quote.ask_open + slip, "gap_stop"
    return quote.ask_open + slip, "regime_exit"


def _stop_exit(symbol: str, quote: QuoteBar, position: _Position | None, risk_profile: RiskProfile) -> tuple[float, str] | None:
    if position is None:
        return None
    slip = slippage_price(symbol, risk_profile)
    if position.direction == "long":
        if quote.bid_open <= position.stop:
            position.slip_price += slip
            return quote.bid_open - slip, "gap_stop"
        if quote.bid_low <= position.stop:
            position.slip_price += slip
            return position.stop - slip, "stop"
        if quote.bid_open >= position.take_profit:
            return quote.bid_open, "gap_take_profit"
        if quote.bid_high >= position.take_profit:
            return position.take_profit, "take_profit"
        return None
    if quote.ask_open >= position.stop:
        position.slip_price += slip
        return quote.ask_open + slip, "gap_stop"
    if quote.ask_high >= position.stop:
        position.slip_price += slip
        return position.stop + slip, "stop"
    if quote.ask_open <= position.take_profit:
        return quote.ask_open, "gap_take_profit"
    if quote.ask_low <= position.take_profit:
        return position.take_profit, "take_profit"
    return None


def _close_position(
    engine: RiskEngine,
    positions: dict[str, _Position],
    symbol: str,
    exit_price: float,
    reason: str,
    closed_at: datetime,
    moment: datetime,
    cash: _Cash,
    result: BookResult,
    price_pnl,
    rate_at,
) -> None:
    position = positions.pop(symbol)
    pnl = price_pnl(position, exit_price, moment)
    net = pnl + position.swap_usd
    cash.value += net
    engine.record_close(symbol, net, closed_at.date())
    result.trades.append(
        Trade(
            symbol=symbol,
            direction=position.direction,
            opened_at=position.opened_at,
            closed_at=closed_at,
            entry=position.entry,
            exit=exit_price,
            stop=position.stop,
            take_profit=position.take_profit,
            lots=position.lots,
            reason=reason,
            net=net,
            swap=position.swap_usd,
            slippage=_slippage_amount(position, rate_at(moment)),
        )
    )


def _apply_swap(position: _Position | None, bar: QuoteBar, usdjpy: float | None) -> None:
    if position is None:
        return
    boundary = _rollover_boundary(bar.open_time)
    if position.last_swap_boundary is not None and boundary <= position.last_swap_boundary:
        return
    position.last_swap_boundary = boundary
    if position.opened_at >= boundary or boundary.weekday() >= 5:
        return
    nights = 3 if boundary.weekday() == 2 else 1
    per_lot = swap_usd(
        position.symbol,
        position.entry,
        usdjpy,
        long=position.direction == "long",
        nights=nights,
    )
    position.swap_usd += per_lot * position.lots


def _rollover_boundary(moment: datetime) -> datetime:
    candidate = moment.replace(hour=21, minute=0, second=0, microsecond=0)
    if moment < candidate:
        candidate -= timedelta(days=1)
    return candidate


def _make_pending(
    series: Series,
    index: int,
    bar: QuoteBar,
    profile: StrategyProfile,
    extra: float,
    signal_override,
    result: BookResult,
) -> _Pending | None:
    if bar.ask_close < bar.bid_close:
        return None
    if signal_override is not None:
        forced = signal_override(series.symbol, index, bar)
        if forced is None:
            return None
        result.signals += 1
        return _Pending(
            bar_index=index,
            direction=forced.direction,
            atr=forced.atr,
            sl_mult=profile.parameters.sl_atr_mult,
            max_spread_fraction=profile.parameters.max_spread_atr_fraction,
            bar_open_time=bar.open_time,
        )
    if not _ready(series, index):
        return None
    entry = series.entry[index]
    assert entry is not None and series.previous[index] is not None
    assert series.higher[index] is not None and series.confirmation[index] is not None
    spread = (bar.ask_close - bar.bid_close) + extra
    signal = evaluate_signal(
        profile,
        series.symbol,
        series.higher[index],
        series.confirmation[index],
        series.previous[index],
        entry,
        spread,
    )
    if signal.direction not in {"long", "short"}:
        return None
    result.signals += 1
    return _Pending(
        bar_index=index,
        direction=signal.direction,
        atr=entry.atr,
        sl_mult=profile.parameters.sl_atr_mult,
        max_spread_fraction=profile.parameters.max_spread_atr_fraction,
        bar_open_time=bar.open_time,
    )


