import { saveAccount } from "@/lib/actions";
import { readState } from "@/lib/store";

export const dynamic = "force-dynamic";

export default async function AccountsPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; saved?: string }>;
}) {
  const query = await searchParams;
  const state = readState();
  return (
    <>
      <header className="page-head">
        <div>
          <div className="kicker">Connections</div>
          <h1>Accounts</h1>
          <p className="lede">Link a MetaTrader account by number and broker name. This form has no password field.</p>
        </div>
      </header>
      {query.error ? <p className="error">{query.error}</p> : null}
      {query.saved ? <p className="notice">Account saved.</p> : null}
      <section className="cards">
        {state.accounts.length === 0 ? (
          <article className="card">
            <h3>No account linked</h3>
            <p>Add a demo account number when you want the workspace to remember it.</p>
          </article>
        ) : (
          state.accounts.map((account) => (
            <article className="card" key={account.accountLogin}>
              <span className="badge">Recorded</span>
              <h3>{account.brokerName}</h3>
              <p>Account {account.accountLogin}</p>
            </article>
          ))
        )}
      </section>
      <form action={saveAccount} className="panel">
        <header>
          <h2>Add an account</h2>
          <span className="badge badge-neutral">Number only</span>
        </header>
        <div className="form-card">
          <label htmlFor="accountLogin">Account number</label>
          <input id="accountLogin" name="accountLogin" inputMode="numeric" required />
          <label htmlFor="brokerName">Broker name</label>
          <input id="brokerName" name="brokerName" required maxLength={80} />
          <button type="submit">Save account</button>
        </div>
      </form>
    </>
  );
}
