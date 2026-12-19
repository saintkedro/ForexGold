/** Client-safe instrument list (mirrors server/market/instruments). */
export const WATCH_SYMBOLS = [
  "EURUSD",
  "GBPUSD",
  "USDJPY",
  "USDCHF",
  "AUDUSD",
  "USDCAD",
  "NZDUSD",
  "EURJPY",
  "XAUUSD",
  "XAGUSD",
] as const;

export type WatchSymbol = (typeof WATCH_SYMBOLS)[number];