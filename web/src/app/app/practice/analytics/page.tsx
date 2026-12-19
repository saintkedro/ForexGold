import Link from "next/link";

import { DisclaimerBanner } from "@/components/ui/disclaimer-banner";
import { PageHeader } from "@/components/ui/page-header";
import { money } from "@/lib/practice";
import { strategyLabel } from "@/lib/risk-calculator";
import { readState, type ClosedPosition } from "@/lib/store";
import { WATCH_SYMBOLS } from "@/lib/market-symbols";

export const dynamic = "force-dynamic";

function filterClosed(
  rows: ClosedPosition[],
  symbol?: string,
  strategy?: string,
  from?: string,
  to?: string,
): ClosedPosition[] {
  return rows.filter((c) => {
    if (symbol && symbol !== "all" && c.symbol !== symbol) return false;
    if (strategy && strategy !== "all" && c.strategy !== strategy) return false;
    if (from && c.closedAt < from) return false;
    if (to && c.closedAt > to) return false;
    return true;
  });
}

export default async function AnalyticsPage({
  searchParams,
}: {
  searchParams: Promise<{ symbol?: string; strategy?: string; from?: string; to?: string }>;
}) {
  const q = await searchParams;
  const state = readState();
  const closed = filterClosed(state.closedPositions, q.symbol, q.strategy, q.from, q.to);
  const wins = closed.filter((c) => c.pnl > 0);
  const losses = closed.filter((c) => c.pnl < 0);
  const grossWin = wins.reduce((a, c) => a + c.pnl, 0);
  const grossLoss = Math.abs(losses.reduce((a, c) => a + c.pnl, 0));
  const winRate = closed.length ? (wins.length / closed.length) * 100 : 0;
  const profitFactor = grossLoss > 0 ? grossWin / grossLoss : grossWin > 0 ? Infinity : 0;

  const byStrategy = (["forex", "gold"] as const).map((s) => ({
    strategy: s,
    count: closed.filter((c) => c.strategy === s).length,
    pnl: closed.filter((c) => c.strategy === s).reduce((a, c) => a + c.pnl, 0),
  }));

  return (
    <>
      <PageHeader
        kicker="Practice Trading"
        title="Performance analytics"
        description="Simulated stats with date, instrument, and strategy filters."
        actions={<Link href="/app/practice/paper" className="btn btn-ghost">Trade history</Link>}
      />
      <DisclaimerBanner variant="simulated">
        All metrics are simulated (spread, slippage, commission model in lib/paper.ts). Not a forecast of live results.
      </DisclaimerBanner>
      <form method="get" className="form-card panel">
        <label htmlFor="f-symbol">Instrument</label>
        <select id="f-symbol" name="symbol" defaultValue={q.symbol ?? "all"}>
          <option value="all">All</option>
          {WATCH_SYMBOLS.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>
        <label htmlFor="f-strategy">Strategy preset</label>
        <select id="f-strategy" name="strategy" defaultValue={q.strategy ?? "all"}>
          <option value="all">All</option>
          <option value="forex">Forex</option>
          <option value="gold">Gold</option>
        </select>
        <label htmlFor="f-from">Closed from (ISO)</label>
        <input id="f-from" name="from" defaultValue={q.from ?? ""} placeholder="2026-01-01" />
        <label htmlFor="f-to">Closed to (ISO)</label>
        <input id="f-to" name="to" defaultValue={q.to ?? ""} />
        <button type="submit" className="btn">
          Apply filters
        </button>
      </form>
      <section className="stats">
        <article className="stat">
          <span>Win rate</span>
          <strong>{winRate.toFixed(1)}%</strong>
        </article>
        <article className="stat">
          <span>Profit factor</span>
          <strong>{profitFactor === Infinity ? "∞" : profitFactor.toFixed(2)}</strong>
        </article>
        <article className="stat">
          <span>Net PnL (filtered)</span>
          <strong>{money(closed.reduce((a, c) => a + c.pnl, 0))}</strong>
        </article>
        <article className="stat">
          <span>Closed trades</span>
          <strong>{closed.length}</strong>
        </article>
      </section>
      <section className="panel">
        <header>
          <h2>By strategy preset</h2>
        </header>
        <table>
          <thead>
            <tr>
              <th>Preset</th>
              <th className="num">Trades</th>
              <th className="num">PnL</th>
            </tr>
          </thead>
          <tbody>
            {byStrategy.map((row) => (
              <tr key={row.strategy}>
                <td>{strategyLabel(row.strategy)}</td>
                <td className="num">{row.count}</td>
                <td className={row.pnl < 0 ? "num bad" : "num good"}>{money(row.pnl)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </>
  );
}