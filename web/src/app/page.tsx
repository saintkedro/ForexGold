import Link from "next/link";

import { Logo } from "@/components/logo";

export default function HomePage() {
  return (
    <div className="site">
      <header className="site-nav">
        <Logo />
        <nav className="nav-links">
          <a href="#product">Product</a>
          <a href="#plans">Plans</a>
          <Link className="btn" href="/login">Open workspace</Link>
        </nav>
      </header>
      <section className="hero">
        <div>
          <div className="kicker">Trade Smarter. Automate Better.</div>
          <h1>A Forex and Gold assistant you can try before a broker is involved.</h1>
          <p className="lede">
            ForexGold shows the entry, the stop, and the target on a $10,000 practice balance.
            Risk stays inside a ceiling. Live trading is off in this product.
          </p>
          <div className="actions">
            <Link className="btn" href="/login">Start practice workspace</Link>
            <a className="btn btn-ghost" href="#product">See a sample ticket</a>
          </div>
        </div>
        <aside className="product-card" id="product">
          <header>
            <strong>EURUSD</strong>
            <span className="badge">Practice long</span>
          </header>
          <div className="product-body">
            <div className="quote-row"><span>Entry</span><strong>1.08520</strong></div>
            <div className="quote-row"><span>Stop</span><strong className="bad">1.08400</strong></div>
            <div className="quote-row"><span>Target</span><strong className="good">1.08760</strong></div>
            <div className="quote-row"><span>If the target is reached</span><strong className="good">about 2× the risk</strong></div>
            <p className="fine">Sample prices for the product preview. Not a live quote.</p>
          </div>
        </aside>
      </section>
      <section className="section">
        <h2>How a practice session works</h2>
        <div className="steps">
          <article className="card"><div className="step-no">01</div><h3>Open a workspace</h3><p>The session stays on this computer. There is no broker sign-in.</p></article>
          <article className="card"><div className="step-no">02</div><h3>Pick Forex or Gold</h3><p>Each setup already has a stop. The target sits at the multiple you saved.</p></article>
          <article className="card"><div className="step-no">03</div><h3>Record the result</h3><p>The practice balance moves. A skipped setup, such as a wide spread, does not.</p></article>
        </div>
      </section>
      <section className="section">
        <h2>Built for a first account</h2>
        <div className="cards">
          <article className="card"><h3>Stop on every order</h3><p>The assistant will not drop the stop or raise the lot size to fit a risk ceiling.</p></article>
          <article className="card"><h3>A visible target</h3><p>The default target is twice the stop distance. You can set that multiple from 1 to 5.</p></article>
          <article className="card"><h3>Risk ceilings</h3><p>Risk per trade stays at or below 1%. Daily loss, drawdown, and trade count have ceilings too.</p></article>
          <article className="card"><h3>Account number only</h3><p>A linked MetaTrader account stores the number and the broker name.</p></article>
          <article className="card"><h3>Activity log</h3><p>Each saved preset and practice result is written in plain language.</p></article>
          <article className="card"><h3>Live trading off</h3><p>This build has no live switch and no Expert Advisor download.</p></article>
        </div>
      </section>
      <section className="section" id="plans">
        <h2>Plans</h2>
        <div className="plans">
          <article className="plan">
            <span className="badge">Available now</span>
            <h2>Practice</h2>
            <p>A local workspace with sample Forex and Gold tickets, risk controls, and an activity log.</p>
            <Link className="btn" href="/login">Open practice</Link>
          </article>
          <article className="plan plan-quiet">
            <span className="badge badge-off">Not offered</span>
            <h3>Live</h3>
            <p>A live plan is not part of this build. The current rules were not approved for a terminal port.</p>
          </article>
        </div>
      </section>
      <footer className="site-footer">
        <span>ForexGold</span>
        <span>Trading can lose money. Practice results are not a forecast.</span>
      </footer>
    </div>
  );
}
