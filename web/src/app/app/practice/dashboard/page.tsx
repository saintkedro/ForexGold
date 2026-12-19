import Link from "next/link";

import { entryDecision } from "@/lib/license";
import { money } from "@/lib/practice";
import { PRESET_COPY } from "@/lib/presets";
import { readState } from "@/lib/store";

export const dynamic = "force-dynamic";

const START = 10_000;

export default function PracticeDashboardPage() {
  const state = readState();
  const now = Math.floor(Date.now() / 1000);
  const license = entryDecision({
    exp: 1_893_456_000,
    modes: "demo",
    now,
    lastVerifiedAt: now,
  });
  const change = Math.round((state.equity - START) * 100) / 100;
  const latest = state.paperTrades[0];
  return (
    <>
      <header className="page-head">
        <div>
          <div className="kicker">Practice Trading</div>
          <h1>Dashboard</h1>
          <p className="lede">Practice account for Forex and Gold. Live trading is off.</p>
        </div>
        <Link className="btn" href="/app/practice">Run a setup</Link>
      </header>
      <section className="stats">
        <article className="stat">
          <span>Balance</span>
          <strong>{money(state.equity)}</strong>
        </article>
        <article className="stat">
          <span>From the $10,000 start</span>
          <strong className={change < 0 ? "bad" : "good"}>{money(change)}</strong>
        </article>
        <article className="stat">
          <span>Open paper positions</span>
          <strong>{state.openPositions.length}</strong>
        </article>
        <article className="stat">
          <span>Risk per trade</span>
          <strong>{state.risk.riskPerTradePct}%</strong>
        </article>
      </section>
      <section className="panel">
        <header>
          <h2>{PRESET_COPY[state.strategy].title} preset</h2>
          <span className="badge">{license.entriesAllowed ? "Practice entries on" : "Entries paused"}</span>
        </header>
        <div className="product-body">
          <p>{PRESET_COPY[state.strategy].body}</p>
          <p className="muted">{license.reason}</p>
          <Link className="btn btn-ghost" href="/app/config">Edit risk</Link>
        </div>
      </section>
      <section className="panel">
        <header>
          <h2>Recent practice</h2>
          <Link href="/app/diagnostics">Activity</Link>
        </header>
        {state.paperTrades.length === 0 ? (
          <div className="product-body">
            <p>No practice result recorded yet.</p>
            <Link className="btn" href="/app/practice">Open the practice desk</Link>
          </div>
        ) : (
          <table>
            <thead>
              <tr>
                <th>Setup</th>
                <th>Symbol</th>
                <th className="num">Result</th>
                <th className="num">Balance after</th>
              </tr>
            </thead>
            <tbody>
              {state.paperTrades.slice(0, 5).map((trade, index) => (
                <tr key={`${trade.id}-${index}`}>
                  <td>{trade.title}</td>
                  <td>{trade.symbol}</td>
                  <td className={trade.pnl < 0 ? "num bad" : "num good"}>{money(trade.pnl)}</td>
                  <td className="num">{money(trade.equityAfter)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        {latest ? <p className="fine product-body">Latest ticket: {latest.title}.</p> : null}
      </section>
    </>
  );
}