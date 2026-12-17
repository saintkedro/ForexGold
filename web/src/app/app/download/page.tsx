export default function DownloadPage() {
  return (
    <>
      <header className="page-head">
        <div>
          <div className="kicker">Terminal</div>
          <h1>Expert Advisor</h1>
          <p className="lede">There is no terminal build to install. The current rules were not approved for a strategy-tester port.</p>
        </div>
        <span className="badge badge-off">Unavailable</span>
      </header>
      <section className="cards">
        <article className="card">
          <h3>Practice stays in the browser</h3>
          <p>Setups, stops, and targets run in this workspace.</p>
        </article>
        <article className="card">
          <h3>No download</h3>
          <p>A MetaTrader file is not offered until a later version passes research.</p>
        </article>
        <article className="card">
          <h3>Live trading off</h3>
          <p>A real account still cannot be switched on from this product.</p>
        </article>
      </section>
    </>
  );
}
