import type { MarketDataProvider } from "../types";
import { stubProvider } from "./stub";

/** Future broker feed — not implemented in v2. */
export const mt5FeedStub: MarketDataProvider = {
  ...stubProvider,
  attribution: {
    id: "mt5-stub",
    label: "MT5 feed (not connected)",
    redistributionAllowed: false,
  },
};