import { instrument } from "@/server/market/instruments";

export function InstrumentChip({ symbol }: { symbol: string }) {
  const ins = instrument(symbol);
  return (
    <span className="badge">
      {symbol}
      {ins?.group === "metal" ? " · Metal" : ins?.group === "cross" ? " · Cross" : ""}
    </span>
  );
}