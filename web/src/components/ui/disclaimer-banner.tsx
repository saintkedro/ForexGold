import type { ReactNode } from "react";

export function DisclaimerBanner({
  children,
  variant = "indicative",
}: {
  children: ReactNode;
  variant?: "simulated" | "indicative" | "tv";
}) {
  const title =
    variant === "simulated"
      ? "Simulated trading"
      : variant === "tv"
        ? "TradingView display"
        : "Indicative data";
  return (
    <div className="disclaimer-banner" role="note">
      <strong className="text-fg-accent">{title}: </strong>
      {children}
    </div>
  );
}