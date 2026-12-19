import Link from "next/link";

import { closePaperPosition, openPaperPosition, refreshPaperMarks } from "@/lib/actions";
import { money } from "@/lib/practice";
import { readState } from "@/lib/store";
import { DisclaimerBanner } from "@/components/ui/disclaimer-banner";
import { PageHeader } from "@/components/ui/page-header";
import { RiskCalculator } from "@/components/paper/risk-calculator";
import { getQuote } from "@/server/market";

export const dynamic = "force-dynamic";

export default async function PaperPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; saved?: string; closed?: string; marks?: string }>;
}) {
  const q = await searchParams;
  const state = readState();
  const eur = await getQuote("EURUSD");
  return (
    <>
      <PageHeader
        kicker="Practice Trading"
        title="Paper positions"
        description="Open and close simulated positions marked with indicative server quotes."
        actions={
          <form action={refreshPaperMarks}>
            <button type="submit" className="btn btn-ghost">
              Refresh marks
            </button>
          </form>
        }
      />
      <DisclaimerBanner variant="simulated">
        Fills use indicative /api/market quotes at click time — not TradingView widget prices. No live broker
        execution.
      </DisclaimerBanner>
      {q.error ? <p className="error">{q.error}</p> : null}
      {q.saved ? <p className="notice">Paper position opened.</p> : null}
      {q.closed ? <p className="notice">Position closed.</p> : null}
      <RiskCalculator
        equity={state.equity}
        riskPct={state.risk.riskPerTradePct}
        symbol="EURUSD"
        defaultEntry={eur?.mid}
      />
      <section className="panel">
        <header>
          <h2>Open position</h2>
        </header>
        <form action={openPaperPosition} className="form-card">
          <label htmlFor="symbol">Symbol</label>
          <select id="symbol" name="symbol" defaultValue="EURUSD">
            <option value="EURUSD">EURUSD</option>
            <option value="GBPUSD">GBPUSD</option>
            <option value="XAUUSD">XAUUSD</option>
          </select>
          <label htmlFor="side">Side</label>
          <select id="side" name="side">
            <option value="buy">Buy</option>
            <option value="sell">Sell</option>
          </select>
          <label htmlFor="lots">Lots</label>
          <input id="lots" name="lots" type="number" step="0.01" defaultValue="0.1" />
          <label htmlFor="stop">Stop (required)</label>
          <input id="stop" name="stop" type="number" step="0.0001" required />
          <label htmlFor="target">Target</label>
          <input id="target" name="target" type="number" step="0.0001" required />
          <button type="submit" className="btn">
            Open paper trade
          </button>
        </form>
      </section>
      <section className="panel">
        <header>
          <h2>Open ({state.openPositions.length})</h2>
          <span className="muted">Balance {money(state.equity)}</span>
        </header>
        {state.openPositions.length === 0 ? (
          <p className="product-body">No open paper positions.</p>
        ) : (
          <table>
            <thead>
              <tr>
                <th>Symbol</th>
                <th>Side</th>
                <th className="num">Entry</th>
                <th className="num">Floating</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {state.openPositions.map((p) => (
                <tr key={p.id}>
                  <td>{p.symbol}</td>
                  <td>{p.side}</td>
                  <td className="num">{p.entry}</td>
                  <td className="num">{p.floatingPnl != null ? money(p.floatingPnl) : "—"}</td>
                  <td>
                    <form action={closePaperPosition}>
                      <input type="hidden" name="id" value={p.id} />
                      <button type="submit" className="btn btn-ghost">
                        Close
                      </button>
                    </form>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
      <section className="panel">
        <header>
          <h2>Trade history (closed)</h2>
        </header>
        {state.closedPositions.length === 0 ? (
          <p className="product-body">No closed paper trades yet.</p>
        ) : (
          <table>
            <thead>
              <tr>
                <th>Symbol</th>
                <th>Side</th>
                <th className="num">PnL</th>
                <th>Closed</th>
              </tr>
            </thead>
            <tbody>
              {state.closedPositions.slice(0, 15).map((p) => (
                <tr key={p.id}>
                  <td>{p.symbol}</td>
                  <td>{p.side}</td>
                  <td className={p.pnl < 0 ? "num bad" : "num good"}>{money(p.pnl)}</td>
                  <td className="muted">{p.closedAt}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
      <p className="fine">
        <Link href="/app/practice/analytics">View analytics</Link> — sim costs: spread multiplier, slippage, round-turn
        commission per plan in lib/paper.ts.
      </p>
    </>
  );
}