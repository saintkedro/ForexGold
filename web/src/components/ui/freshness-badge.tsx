import type { DataFreshness } from "@/server/market/types";

const LABEL: Record<DataFreshness, string> = {
  live: "Live",
  delayed: "Delayed",
  indicative: "Indicative",
  stale: "Stale",
};

export function FreshnessBadge({ freshness }: { freshness: DataFreshness }) {
  return (
    <span className={`badge badge-neutral freshness-${freshness}`}>{LABEL[freshness]}</span>
  );
}