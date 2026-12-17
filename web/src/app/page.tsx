import Link from "next/link";

export default function HomePage() {
  return (
    <main>
      <h1>ForexGold</h1>
      <p className="lede">
        A demo assistant for major Forex pairs and Gold. It waits for a trend, then places one trade with a
        stop loss and a target twice as far away. It does not add to a losing trade.
      </p>
      <section className="card">
        <h2>What you control</h2>
        <p>You pick Forex or Gold, and how much of the account each trade may risk. The default is 0.5%.</p>
        <p>The stop is required. You cannot turn it off, and you cannot raise risk above 1% per trade.</p>
        <p>Live trading is off. This shell does not send orders and does not ask for a broker password.</p>
      </section>
      <Link className="button" href="/login">
        Open the demo
      </Link>
      <footer>
        Trading can lose money. A backtest is not a promise of profit. ForexGold does not give investment advice.
      </footer>
    </main>
  );
}
