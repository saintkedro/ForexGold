export type InstrumentGroup = "fx" | "metal" | "cross";

export type Instrument = {
  symbol: string;
  label: string;
  group: InstrumentGroup;
  digits: number;
  twelveDataSymbol: string;
};

export const INSTRUMENTS: Instrument[] = [
  { symbol: "EURUSD", label: "Euro / US Dollar", group: "fx", digits: 5, twelveDataSymbol: "EUR/USD" },
  { symbol: "GBPUSD", label: "British Pound / US Dollar", group: "fx", digits: 5, twelveDataSymbol: "GBP/USD" },
  { symbol: "USDJPY", label: "US Dollar / Japanese Yen", group: "fx", digits: 3, twelveDataSymbol: "USD/JPY" },
  { symbol: "USDCHF", label: "US Dollar / Swiss Franc", group: "fx", digits: 5, twelveDataSymbol: "USD/CHF" },
  { symbol: "AUDUSD", label: "Australian Dollar / US Dollar", group: "fx", digits: 5, twelveDataSymbol: "AUD/USD" },
  { symbol: "USDCAD", label: "US Dollar / Canadian Dollar", group: "fx", digits: 5, twelveDataSymbol: "USD/CAD" },
  { symbol: "NZDUSD", label: "New Zealand Dollar / US Dollar", group: "fx", digits: 5, twelveDataSymbol: "NZD/USD" },
  { symbol: "EURJPY", label: "Euro / Japanese Yen", group: "cross", digits: 3, twelveDataSymbol: "EUR/JPY" },
  { symbol: "XAUUSD", label: "Gold / US Dollar", group: "metal", digits: 2, twelveDataSymbol: "XAU/USD" },
  { symbol: "XAGUSD", label: "Silver / US Dollar", group: "metal", digits: 3, twelveDataSymbol: "XAG/USD" },
];

export const SYMBOLS = INSTRUMENTS.map((i) => i.symbol);

export function instrument(symbol: string): Instrument | undefined {
  return INSTRUMENTS.find((i) => i.symbol === symbol.toUpperCase());
}