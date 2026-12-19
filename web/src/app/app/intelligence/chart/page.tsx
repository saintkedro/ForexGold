import { PriceChart } from "@/components/charts/price-chart";
import { DisclaimerBanner } from "@/components/ui/disclaimer-banner";
import { PageHeader } from "@/components/ui/page-header";

export default function ChartLabPage() {
  return (
    <>
      <PageHeader
        kicker="Market Intelligence"
        title="Chart lab"
        description="Pick any of ten instruments and M1–D1 timeframes. EMA, ATR, RSI, MACD on completed candles."
      />
      <DisclaimerBanner variant="indicative">
        Bar data is indicative and not for redistribution. TradingView widgets are not used as a price feed here.
      </DisclaimerBanner>
      <section className="panel">
        <div className="product-body">
          <PriceChart />
        </div>
      </section>
    </>
  );
}