"use client";

import { useMemo, useState } from "react";

import { lotsForRisk, pipSizeFor } from "@/lib/risk-calculator";

export function RiskCalculator({
  equity,
  riskPct,
  symbol,
  defaultEntry,
}: {
  equity: number;
  riskPct: number;
  symbol: string;
  defaultEntry?: number;
}) {
  const [entry, setEntry] = useState(defaultEntry ?? 1.085);
  const [stop, setStop] = useState((defaultEntry ?? 1.085) - pipSizeFor(symbol) * 20);

  const result = useMemo(
    () => lotsForRisk({ equity, riskPct, entry, stop, symbol }),
    [equity, riskPct, entry, stop, symbol],
  );

  return (
    <div className="form-card">
      <h3>Position size calculator</h3>
      <p className="muted">Uses your saved risk ceiling (max 1%) and stop distance in pips.</p>
      <label htmlFor="rc-entry">Entry (indicative)</label>
      <input id="rc-entry" type="number" step="0.0001" value={entry} onChange={(e) => setEntry(Number(e.target.value))} />
      <label htmlFor="rc-stop">Stop (required)</label>
      <input id="rc-stop" type="number" step="0.0001" value={stop} onChange={(e) => setStop(Number(e.target.value))} />
      {result.error ? <p className="error">{result.error}</p> : null}
      <p>
        Suggested lots: <strong>{result.lots}</strong> — risk ~<strong>${result.riskUsd}</strong>
      </p>
    </div>
  );
}