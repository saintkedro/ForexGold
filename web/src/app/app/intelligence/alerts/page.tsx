import { AlertsPanel } from "@/components/alerts/alerts-panel";
import { DisclaimerBanner } from "@/components/ui/disclaimer-banner";
import { PageHeader } from "@/components/ui/page-header";

export default function AlertsPage() {
  return (
    <>
      <PageHeader
        kicker="Market Intelligence"
        title="Alerts"
        description="Price alerts evaluated against /api/market quotes with in-app and browser notifications."
      />
      <DisclaimerBanner variant="indicative">
        Alert storage is local to this browser for the demo phase. Deduped by alert id and bar time bucket.
      </DisclaimerBanner>
      <AlertsPanel />
    </>
  );
}