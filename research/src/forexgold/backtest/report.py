"""Write the M3 research report. Numbers in that file are not marketing copy."""

from __future__ import annotations

import json
from dataclasses import dataclass
from datetime import datetime
from pathlib import Path

from forexgold.backtest.costs import DISCLAIMER, MATERIAL_PNL, MIN_ACTIVE_SYMBOLS, MIN_BARS, MIN_CLOSED_TRADES, MIN_TRADES_PER_SYMBOL, START_EQUITY, SYMBOLS, assumptions_payload
from forexgold.backtest.engine import BookResult


@dataclass(frozen=True)
class Decision:
    outcome: str
    reasons: tuple[str, ...]
    total_pnl: float
    closed_trades: int


def decide(
    isolated: dict[str, BookResult],
    perturbations: dict[str, dict[str, BookResult]],
    stress: dict[str, BookResult],
) -> Decision:
    reasons: list[str] = []
    short = [symbol for symbol in SYMBOLS if isolated[symbol].bars < MIN_BARS]
    if short:
        reasons.append(f"Fewer than {MIN_BARS} M15 bars: {', '.join(short)}.")
    unprotected = [
        trade.symbol
        for result in isolated.values()
        for trade in result.trades
        if trade.stop is None
    ]
    if unprotected:
        reasons.append("At least one closed trade has no stop.")
    closed = sum(len(result.trades) for result in isolated.values())
    if closed < MIN_CLOSED_TRADES:
        reasons.append(f"Closed trades are {closed}, below {MIN_CLOSED_TRADES}.")
    active = [symbol for symbol, result in isolated.items() if len(result.trades) >= MIN_TRADES_PER_SYMBOL]
    if len(active) < MIN_ACTIVE_SYMBOLS:
        reasons.append(f"{len(active)} symbols have at least {MIN_TRADES_PER_SYMBOL} closes, below {MIN_ACTIVE_SYMBOLS}.")
    total = sum(result.final_equity - START_EQUITY for result in isolated.values())
    if abs(total) <= MATERIAL_PNL:
        reasons.append("Isolated book result is inside the flat band, so this version shows no material edge.")
    elif total < 0:
        reasons.append("Isolated book result is negative under the stated costs.")
    for name, books in perturbations.items():
        pnl = sum(book.final_equity - START_EQUITY for book in books.values())
        if _sign(pnl) != _sign(total) and abs(total) > MATERIAL_PNL:
            reasons.append(f"Perturbation {name} flips the sign of the book result.")
    stress_pnl = sum(book.final_equity - START_EQUITY for book in stress.values())
    if abs(total) > MATERIAL_PNL and _sign(stress_pnl) != _sign(total):
        reasons.append("Adding the stress spread flips the sign of the book result.")
    outcome = "CONTINUE_TO_M4" if not reasons else "REVISE"
    return Decision(outcome, tuple(reasons), total, closed)


def write_report(
    path: Path,
    *,
    isolated: dict[str, BookResult],
    combined: BookResult,
    perturbations: dict[str, dict[str, BookResult]],
    stress: dict[str, BookResult],
    decision: Decision,
    window: str,
    strategy_version: str = "fg-trend-0.1.0",
    hashes: dict[str, str],
    bar_counts: dict[str, int],
    sources: dict[str, str],
) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    lines = [
        "# M3 historical research report",
        "",
        DISCLAIMER.replace("fg-trend-0.1.0", strategy_version),
        "",
        "Live trading is not enabled. This file stays out of product and marketing pages.",
        "",
    ]
    if strategy_version == "fg-trend-0.5.0":
        lines.extend(
            [
                "This version keeps the fg-trend-0.1.0 higher-timeframe confirmation, stop, and target. It drops the M15 pullback, the RSI band, and the session filter. A new entry requires a fresh M15 MACD histogram cross in the direction of that trend, with price still on the trend side of the slow EMA. Parameters were not searched.",
                "",
            ]
        )
    elif strategy_version == "fg-trend-0.4.0":
        lines.extend(
            [
                "This version keeps the fg-trend-0.1.0 entries, stop, and target. A new entry is allowed only when the M15 bar opens inside the profile session, measured in UTC: Forex 07:00–20:00, Gold 08:00–20:00. The 20:00 bar is outside the window. An open trade still exits at its stop or target. Parameters were not searched.",
                "",
            ]
        )
    elif strategy_version == "fg-trend-0.3.0":
        lines.extend(
            [
                "This version keeps the fg-trend-0.1.0 stop, target, and higher-timeframe rules. The one entry change is that a pullback must reach the slow EMA, not only the fast EMA, before a resume can enter. The 0.2.0 regime exit stays off. Parameters were not searched.",
                "",
            ]
        )
    elif strategy_version == "fg-trend-0.2.0":
        lines.extend(
            [
                "This version keeps the fg-trend-0.1.0 entry rules. The one change is an exit when the closed H4 regime is no longer in the trade's direction. The exit fills at the next M15 open. A stop that is already through the open still fills as a gap stop. Parameters were not searched.",
                "",
            ]
        )
    lines.extend(
        [
        "## Decision rule",
        "",
        "The rule was fixed in code before the 2024 run. Continue to M4 only when all of these hold:",
        "",
        f"- Every symbol has at least {MIN_BARS} M15 bars, a named source, and timezone UTC.",
        "- Every closed trade has a stop.",
        f"- Isolated runs close at least {MIN_CLOSED_TRADES} trades, and at least {MIN_ACTIVE_SYMBOLS} symbols close at least {MIN_TRADES_PER_SYMBOL}.",
        f"- The sum of isolated profits is above {MATERIAL_PNL:.0f} USD (0.5% of the ten separate 10,000 USD accounts).",
        "- RSI shifts of +2 and -2, stop-multiple shifts of 10%, and reward multiples 1.5 and 2.5 keep that sign.",
        "- A stress that adds 0.5 pip on FX and 0.10 on Gold keeps that sign.",
        "",
        f"Anything else is REVISE: do not start the M4 Expert Advisor port on `{strategy_version}`.",
        "CONTINUE_TO_M4 only authorizes a strategy-tester port of this same version. It does not enable live trading.",
        "",
        "## Outcome",
        "",
        f"**{decision.outcome}**",
        "",
        ]
    )
    if decision.reasons:
        lines.extend(f"- {reason}" for reason in decision.reasons)
    else:
        lines.append("The frozen book met the sample, stop, stability, and cost-stress checks above.")
    lines.extend(
        [
            "",
            "## Data",
            "",
            f"- Window: {window}",
            "- Timezone: UTC. Broker day is the UTC date. H4 bars are built here on 00:00, 04:00, 08:00, 12:00, 16:00, 20:00 UTC.",
            "- Cached vendor files stay under `research/data/` and are not committed.",
            "",
            "| Symbol | M15 bars | Source | SHA-256 |",
            "| --- | ---: | --- | --- |",
        ]
    )
    for symbol in SYMBOLS:
        lines.append(
            f"| {symbol} | {bar_counts.get(symbol, 0)} | {sources.get(symbol, '')} | `{hashes.get(symbol, '')}` |"
        )
    lines.extend(["", "## Costs", "", "```json", json.dumps(assumptions_payload(), indent=2), "```", ""])
    lines.extend(_table("Isolated frozen runs", isolated))
    reasons: dict[str, int] = {}
    for result in isolated.values():
        for trade in result.trades:
            reasons[trade.reason] = reasons.get(trade.reason, 0) + 1
    if reasons:
        lines.extend(["", "Close reasons on the isolated books:", ""])
        for reason, count in sorted(reasons.items()):
            lines.append(f"- {reason}: {count}")
    lines.extend(["", "### Combined account", ""])
    lines.extend(_table("One shared 10,000 USD account", {"book": combined}))
    lines.extend(["", "## Perturbations", "", "Each column is the sum of isolated final equity minus 10,000 USD.", ""])
    lines.append("| Run | Book PnL USD | Closed trades |")
    lines.append("| --- | ---: | ---: |")
    lines.append(f"| frozen | {decision.total_pnl:.2f} | {decision.closed_trades} |")
    for name, books in perturbations.items():
        pnl = sum(book.final_equity - START_EQUITY for book in books.values())
        trades = sum(len(book.trades) for book in books.values())
        lines.append(f"| {name} | {pnl:.2f} | {trades} |")
    stress_pnl = sum(book.final_equity - START_EQUITY for book in stress.values())
    stress_trades = sum(len(book.trades) for book in stress.values())
    lines.append(f"| stress spread | {stress_pnl:.2f} | {stress_trades} |")
    lines.extend(
        [
            "",
            "## What this does not say",
            "",
            "A positive or negative book does not establish a future return. Spread, slippage, and swap are assumptions.",
            "Gap fills can lose more than the stop distance. Parameter knobs were not searched for a better version.",
            "",
        ]
    )
    path.write_text("\n".join(lines), encoding="utf-8")
    payload = {
        "disclaimer": DISCLAIMER.replace("fg-trend-0.1.0", strategy_version),
        "strategyVersion": strategy_version,
        "decision": decision.outcome,
        "reasons": list(decision.reasons),
        "totalPnl": decision.total_pnl,
        "closedTrades": decision.closed_trades,
        "generatedAt": datetime.now().astimezone().isoformat(timespec="seconds"),
    }
    path.with_suffix(".json").write_text(json.dumps(payload, indent=2) + "\n", encoding="utf-8")


def _sign(value: float) -> int:
    if value > 0:
        return 1
    if value < 0:
        return -1
    return 0


def _table(title: str, books: dict[str, BookResult]) -> list[str]:
    lines = [
        f"### {title}",
        "",
        "| Book | Closed | Net USD | Max DD % | Signals | Open at end | Final equity |",
        "| --- | ---: | ---: | ---: | ---: | ---: | ---: |",
    ]
    for name, book in books.items():
        net = book.final_equity - START_EQUITY
        lines.append(
            f"| {name} | {len(book.trades)} | {net:.2f} | {book.max_drawdown_pct:.2f} | {book.signals} | {book.open_positions} | {book.final_equity:.2f} |"
        )
    return lines
