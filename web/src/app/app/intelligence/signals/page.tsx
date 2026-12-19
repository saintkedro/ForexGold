import { DisclaimerBanner } from "@/components/ui/disclaimer-banner";
import { PageHeader } from "@/components/ui/page-header";
import { runSignalCentre } from "@/server/signals/engine";

export const dynamic = "force-dynamic";

export default async function SignalsPage() {
  const signals = await runSignalCentre("H1");
  return (
    <>
      <PageHeader
        kicker="Market Intelligence"
        title="Signal Centre"
        description="Informational BUY / SELL / WAIT from closed H1 candles — separate from research backtests."
      />
      <DisclaimerBanner variant="indicative">
        No auto-execution. Signals use server bars and web/src/lib/indicators only.
      </DisclaimerBanner>
      <section className="panel">
        <table>
          <thead>
            <tr>
              <th>Symbol</th>
              <th>Action</th>
              <th>Summary</th>
              <th>As of (closed bar)</th>
            </tr>
          </thead>
          <tbody>
            {signals.map((s) => (
              <tr key={s.symbol}>
                <td>{s.symbol}</td>
                <td>
                  <span className="badge">{s.action}</span>
                </td>
                <td>{s.summary}</td>
                <td className="muted">{s.asOf}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </>
  );
}