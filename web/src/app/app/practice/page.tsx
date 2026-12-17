import { recordPractice } from "@/lib/actions";
import { money, practicePlan, price } from "@/lib/practice";
import { readState } from "@/lib/store";

export const dynamic = "force-dynamic";

const CHOICES = [
  ["eurusd-target", "Euro target", "A long that reaches the target"],
  ["eurusd-stop", "Euro stop", "The same long, closed at the stop"],
  ["gold-target", "Gold target", "A wider stop for XAUUSD"],
  ["spread-skip", "Spread skip", "The bot refuses a wide spread"],
] as const;

export default async function PracticePage({
  searchParams,
}: {
  searchParams: Promise<{ setup?: string; done?: string; error?: string }>;
}) {
  const query = await searchParams;
  const state = readState();
  const setup = query.setup ?? "eurusd-target";
  const plan = practicePlan(setup, state.risk, state.equity) ?? practicePlan("eurusd-target", state.risk, state.equity);
  if (!plan) {
    return null;
  }
  const digits = plan.symbol === "XAUUSD" ? 2 : 5;
  return (
    <>
      <header className="page-head">
        <div>
          <div className="kicker">Practice desk</div>
          <h1>Run a setup</h1>
          <p className="lede">The ticket uses your saved risk. Recording it changes only this practice balance.</p>
        </div>
        <div className="stat">
          <span>Balance</span>
          <strong>{money(state.equity)}</strong>
        </div>
      </header>
      {query.error ? <p className="error">{query.error}</p> : null}
      {query.done ? <p className="notice">Recorded in this workspace.</p> : null}
      <div className="split">
        <div className="setup-list">
          {CHOICES.map(([id, label, hint]) => (
            <a key={id} className={id === plan.id ? "active" : ""} href={`/app/practice?setup=${id}`}>
              {label}
              <small>{hint}</small>
            </a>
          ))}
        </div>
        <section className="panel">
          <header>
            <h2>{plan.symbol}</h2>
            <span className={plan.outcome === "skipped" ? "badge badge-off" : "badge"}>{plan.title}</span>
          </header>
          <div className="product-body">
            <p>{plan.story}</p>
            {plan.entry !== null && plan.stop !== null && plan.target !== null ? (
              <>
                <div className="track" aria-hidden="true">
                  <div className="track-bar">
                    <i className="stop" />
                    <i className="entry" />
                    <i className="target" />
                  </div>
                  <div className="track-labels">
                    <span>Stop<b>{price(plan.stop, digits)}</b></span>
                    <span>Entry<b>{price(plan.entry, digits)}</b></span>
                    <span>Target<b>{price(plan.target, digits)}</b></span>
                  </div>
                </div>
                <div className="quote-row"><span>Size</span><strong>{plan.lots} lots</strong></div>
              </>
            ) : (
              <p>No order is placed.</p>
            )}
            <div className="quote-row">
              <span>Practice result</span>
              <strong className={plan.pnl < 0 ? "bad" : "good"}>{money(plan.pnl)}</strong>
            </div>
            <p>{plan.reason}</p>
            <form action={recordPractice}>
              <input type="hidden" name="setup" value={plan.id} />
              <button type="submit">Record in workspace</button>
            </form>
            <p className="fine">Example prices. Not a broker quote and not a prediction.</p>
          </div>
        </section>
      </div>
    </>
  );
}
