import { PageHeader } from "@/components/ui/page-header";
import { TvEconomicCalendar } from "@/components/tradingview/tv-economic-calendar";

export default function CalendarPage() {
  return (
    <>
      <PageHeader
        kicker="Market Intelligence"
        title="Economic calendar"
        description="TradingView economic calendar embed for visitors."
      />
      <TvEconomicCalendar />
    </>
  );
}