"use client";

import {
  CandlestickSeries,
  ColorType,
  createChart,
  HistogramSeries,
  LineSeries,
  type IChartApi,
  type LineData,
  type UTCTimestamp,
} from "lightweight-charts";
import { useEffect, useRef, useState } from "react";

import { WATCH_SYMBOLS, type WatchSymbol } from "@/lib/market-symbols";
import { atr, completedBars, ema, macd, rsi } from "@/lib/indicators";
import type { Bar, Timeframe } from "@/server/market/types";

const ALL_TFS: Timeframe[] = ["M1", "M5", "M15", "M30", "H1", "H4", "D1"];

export function PriceChart({ initialSymbol = "EURUSD", initialTf = "H1" }: { initialSymbol?: WatchSymbol; initialTf?: Timeframe }) {
  const [symbol, setSymbol] = useState<WatchSymbol>(initialSymbol);
  const [tf, setTf] = useState<Timeframe>(initialTf);
  const mainRef = useRef<HTMLDivElement>(null);
  const atrRef = useRef<HTMLDivElement>(null);
  const rsiRef = useRef<HTMLDivElement>(null);
  const macdRef = useRef<HTMLDivElement>(null);
  const [loading, setLoading] = useState(true);
  const chartsRef = useRef<IChartApi[]>([]);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      setLoading(true);
      const res = await fetch(`/api/market/bars?symbol=${symbol}&tf=${tf}&limit=220`);
      const json = (await res.json()) as { bars: Bar[] };
      if (cancelled) return;
      const bars = completedBars(json.bars, tf);
      const closes = bars.map((b) => b.close);

      chartsRef.current.forEach((c) => c.remove());
      chartsRef.current = [];

      const makeChart = (el: HTMLDivElement, height: number) => {
        const chart = createChart(el, {
          height,
          layout: { background: { type: ColorType.Solid, color: "#151d2e" }, textColor: "#8b9bb5" },
          grid: { vertLines: { color: "#243047" }, horzLines: { color: "#243047" } },
          rightPriceScale: { borderColor: "#243047" },
          timeScale: { borderColor: "#243047" },
        });
        chartsRef.current.push(chart);
        return chart;
      };

      if (mainRef.current) {
        const chart = makeChart(mainRef.current, 320);
        const candle = chart.addSeries(CandlestickSeries, {
          upColor: "#3d9a6e",
          downColor: "#c94d6a",
          borderVisible: false,
          wickUpColor: "#3d9a6e",
          wickDownColor: "#c94d6a",
        });
        candle.setData(
          bars.map((b) => ({
            time: b.time as UTCTimestamp,
            open: b.open,
            high: b.high,
            low: b.low,
            close: b.close,
          })),
        );
        const ema20 = chart.addSeries(LineSeries, { color: "#c9a227", lineWidth: 2, title: "EMA20" });
        const ema50 = chart.addSeries(LineSeries, { color: "#6b8cff", lineWidth: 2, title: "EMA50" });
        const e20 = ema(closes, 20);
        const e50 = ema(closes, 50);
        ema20.setData(
          bars
            .map((b, i) => (e20[i] == null ? null : { time: b.time as UTCTimestamp, value: e20[i]! }))
            .filter(Boolean) as LineData[],
        );
        ema50.setData(
          bars
            .map((b, i) => (e50[i] == null ? null : { time: b.time as UTCTimestamp, value: e50[i]! }))
            .filter(Boolean) as LineData[],
        );
      }

      if (atrRef.current) {
        const chart = makeChart(atrRef.current, 100);
        const series = chart.addSeries(LineSeries, { color: "#e4c65a", lineWidth: 2 });
        const a = atr(bars, 14);
        series.setData(
          bars
            .map((b, i) => (a[i] == null ? null : { time: b.time as UTCTimestamp, value: a[i]! }))
            .filter(Boolean) as LineData[],
        );
      }

      if (rsiRef.current) {
        const chart = makeChart(rsiRef.current, 100);
        const series = chart.addSeries(LineSeries, { color: "#c9a227", lineWidth: 2 });
        const r = rsi(closes, 14);
        series.setData(
          bars
            .map((b, i) => (r[i] == null ? null : { time: b.time as UTCTimestamp, value: r[i]! }))
            .filter(Boolean) as LineData[],
        );
      }

      if (macdRef.current) {
        const chart = makeChart(macdRef.current, 100);
        const hist = chart.addSeries(HistogramSeries, { color: "#3d9a6e" });
        const { histogram, macd: mLine, signal } = macd(closes);
        hist.setData(
          bars
            .map((b, i) =>
              histogram[i] == null
                ? null
                : {
                    time: b.time as UTCTimestamp,
                    value: histogram[i]!,
                    color: histogram[i]! >= 0 ? "#3d9a6e" : "#c94d6a",
                  },
            )
            .filter(Boolean) as { time: UTCTimestamp; value: number; color: string }[],
        );
        const macdSeries = chart.addSeries(LineSeries, { color: "#6b8cff", lineWidth: 2 });
        macdSeries.setData(
          bars
            .map((b, i) => (mLine[i] == null ? null : { time: b.time as UTCTimestamp, value: mLine[i]! }))
            .filter(Boolean) as LineData[],
        );
        const sigSeries = chart.addSeries(LineSeries, { color: "#c9a227", lineWidth: 1 });
        sigSeries.setData(
          bars
            .map((b, i) => (signal[i] == null ? null : { time: b.time as UTCTimestamp, value: signal[i]! }))
            .filter(Boolean) as LineData[],
        );
      }

      setLoading(false);
    }
    load();
    return () => {
      cancelled = true;
      chartsRef.current.forEach((c) => c.remove());
    };
  }, [symbol, tf]);

  return (
    <div>
      <h2 className="panel" style={{ padding: 0, marginBottom: 8 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap", padding: "12px 18px" }}>
          <span className="muted">Symbol</span>
          <select value={symbol} onChange={(e) => setSymbol(e.target.value as WatchSymbol)}>
            {WATCH_SYMBOLS.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </div>
      </h2>
      <div className="locked" style={{ marginBottom: 12, flexWrap: "wrap" }}>
        {ALL_TFS.map((t) => (
          <button
            key={t}
            type="button"
            className={t === tf ? "btn" : "btn btn-ghost"}
            onClick={() => setTf(t)}
          >
            {t}
          </button>
        ))}
        {loading ? <span className="muted">Loading bars…</span> : null}
      </div>
      <div ref={mainRef} />
      <p className="fine muted">ATR (14)</p>
      <div ref={atrRef} />
      <p className="fine muted">RSI (14)</p>
      <div ref={rsiRef} />
      <p className="fine muted">MACD (12, 26, 9)</p>
      <div ref={macdRef} />
      <p className="fine">
        Indicators use completed candles from /api/market/bars only — not TradingView widgets.
      </p>
    </div>
  );
}