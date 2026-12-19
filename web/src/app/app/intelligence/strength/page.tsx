import { DisclaimerBanner } from "@/components/ui/disclaimer-banner";
import { PageHeader } from "@/components/ui/page-header";
import { currencyStrengthFromBars } from "@/lib/currency-strength";
import { getBars } from "@/server/market";
import { TvForexCrossRates } from "@/components/tradingview/tv-forex-cross-rates";

export const dynamic = "force-dynamic";

export default async function StrengthPage() {
  const symbols = ["EURUSD", "GBPUSD", "USDJPY", "USDCHF", "AUDUSD", "USDCAD", "NZDUSD"];
  const series: Record<string, Awaited<ReturnType<typeof getBars>>> = {};
  for (const s of symbols) {
    series[s] = await getBars(s, "H1", 48);
  }
  const rows = currencyStrengthFromBars(series);
  return (
    <>
      <PageHeader
        kicker="Market Intelligence"
        title="Currency strength"
        description="Ranked average normalized moves from indicative H1 bars — informational, not predictive."
      />
      <DisclaimerBanner variant="indicative">
        See docs/CURRENCY_STRENGTH.md. Public cross rates below use TradingView for display only.
      </DisclaimerBanner>
      <section className="panel">
        <header>
          <h2>Strength ranking (server bars)</h2>
        </header>
        <table>
          <thead>
            <tr>
              <th>Rank</th>
              <th>Currency</th>
              <th className="num">Score (% avg)</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row, i) => (
              <tr key={row.currency}>
                <td>{i + 1}</td>
                <td>{row.currency}</td>
                <td className={row.score < 0 ? "num bad" : "num good"}>{row.score.toFixed(3)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
      <section className="panel">
        <header>
          <h2>TradingView cross rates</h2>
        </header>
        <div className="product-body">
          <TvForexCrossRates />
        </div>
      </section>
    </>
  );
}