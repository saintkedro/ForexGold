import { saveAccount } from "@/lib/actions";
import { readState } from "@/lib/store";

export default async function AccountsPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; saved?: string }>;
}) {
  const query = await searchParams;
  const state = readState();
  return (
    <>
      <h1>MT5 account</h1>
      <p className="lede">Record the account number and the broker name. This form has no password field.</p>
      {query.error ? <p className="error">{query.error}</p> : null}
      {query.saved ? <p>Saved.</p> : null}
      <ul>
        {state.accounts.map((account) => (
          <li key={account.accountLogin}>
            {account.accountLogin} · {account.brokerName}
          </li>
        ))}
      </ul>
      <form action={saveAccount} className="card">
        <label htmlFor="accountLogin">Account number</label>
        <input id="accountLogin" name="accountLogin" inputMode="numeric" required />
        <label htmlFor="brokerName">Broker name</label>
        <input id="brokerName" name="brokerName" required maxLength={80} />
        <button type="submit">Save account</button>
      </form>
    </>
  );
}
