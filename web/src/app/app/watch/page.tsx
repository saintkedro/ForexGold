import { MarketWatchTable } from "@/components/market-watch/market-watch-table";
import { DisclaimerBanner } from "@/components/ui/disclaimer-banner";
import { PageHeader } from "@/components/ui/page-header";

export default function MarketWatchPage() {
  return (
    <>
      <PageHeader
        kicker="Market Watch"
        title="Watchlist"
        description="Ten instruments with search, sort, favourites, and freshness badges."
      />
      <DisclaimerBanner variant="indicative">
        Quotes from /api/market are indicative until a commercial display plan is approved. Compare with
        TradingView widgets on Market Intelligence for visitor-facing display.
      </DisclaimerBanner>
      <section className="panel">
        <div className="product-body">
          <MarketWatchTable />
        </div>
      </section>
    </>
  );
}