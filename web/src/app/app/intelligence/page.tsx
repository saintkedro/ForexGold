import Link from "next/link";

import { DisclaimerBanner } from "@/components/ui/disclaimer-banner";
import { PageHeader } from "@/components/ui/page-header";
import { TvAdvancedChart } from "@/components/tradingview/tv-advanced-chart";
import { TvHeatmap } from "@/components/tradingview/tv-heatmap";
import { getMarketMeta } from "@/server/market";

export const dynamic = "force-dynamic";

export default async function IntelligenceOverviewPage() {
  const meta = await getMarketMeta();
  return (
    <>
      <PageHeader
        kicker="Market Intelligence"
        title="Overview"
        description="Charts and context for FX and metals. Trade ideas are informational only."
        actions={<Link className="btn" href="/app/intelligence/chart">Open chart lab</Link>}
      />
      <DisclaimerBanner variant="tv">
        Visitor charts use TradingView embeds. Practice fills and signals use server /api/market data with{" "}
        {meta.apiKeyConfigured ? "Twelve Data (indicative)" : "dev stub"} — not widget prices.
      </DisclaimerBanner>
      <section className="split">
        <div className="panel">
          <header>
            <h2>Provider status</h2>
          </header>
          <div className="product-body">
            <p>
              <strong>{meta.provider.label}</strong> — latency {meta.latencyMs}ms
            </p>
            <p className="muted">Server time {meta.serverTime}</p>
            <Link href="/app/watch" className="btn btn-ghost">
              Market Watch
            </Link>
          </div>
        </div>
        <div className="panel">
          <header>
            <h2>Quick links</h2>
          </header>
          <div className="product-body setup-list">
            <Link href="/app/intelligence/signals">Signal Centre</Link>
            <Link href="/app/intelligence/strength">Currency strength</Link>
            <Link href="/app/intelligence/sessions">Session monitor</Link>
            <Link href="/app/intelligence/calendar">Economic calendar</Link>
            <Link href="/app/intelligence/alerts">Alerts</Link>
          </div>
        </div>
      </section>
      <section className="panel" style={{ marginTop: 16 }}>
        <header>
          <h2>TradingView heatmap</h2>
        </header>
        <div className="product-body">
          <TvHeatmap />
        </div>
      </section>
      <section className="panel">
        <header>
          <h2>TradingView chart preview</h2>
        </header>
        <div className="product-body">
          <TvAdvancedChart symbol="FX:EURUSD" />
        </div>
      </section>
    </>
  );
}