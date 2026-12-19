export type DataFreshness = "live" | "delayed" | "indicative" | "stale";

export type Timeframe = "M1" | "M5" | "M15" | "M30" | "H1" | "H4" | "D1";

export type ProviderAttribution = {
  id: string;
  label: string;
  redistributionAllowed: boolean;
};

export type Quote = {
  symbol: string;
  bid: number;
  ask: number;
  mid: number;
  spread: number;
  changePct: number;
  changeAbs: number;
  lastUpdate: string;
  freshness: DataFreshness;
  provider: ProviderAttribution;
};

export type Bar = {
  time: number;
  open: number;
  high: number;
  low: number;
  close: number;
  volume?: number;
};

export type MarketMeta = {
  provider: ProviderAttribution;
  latencyMs: number;
  serverTime: string;
  apiKeyConfigured: boolean;
};

export interface MarketDataProvider {
  readonly attribution: ProviderAttribution;
  fetchQuotes(symbols: string[]): Promise<Quote[]>;
  fetchBars(symbol: string, tf: Timeframe, limit?: number): Promise<Bar[]>;
}