"use client";

import { useEffect, useId, useRef } from "react";

import { TvAttribution, useTradingViewScript } from "./tv-script-loader";

export function TvAdvancedChart({ symbol = "FX:EURUSD" }: { symbol?: string }) {
  const ready = useTradingViewScript();
  const id = useId().replace(/:/g, "");
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!ready || !ref.current || !window.TradingView) return;
    ref.current.innerHTML = "";
    new window.TradingView.widget({
      autosize: true,
      symbol,
      interval: "60",
      timezone: "Etc/UTC",
      theme: "dark",
      style: "1",
      locale: "en",
      enable_publishing: false,
      hide_top_toolbar: false,
      container_id: id,
      studies: ["RSI@tv-basicstudies", "MACD@tv-basicstudies"],
    });
  }, [ready, symbol, id]);

  return (
    <div>
      <div className="tv-widget-wrap" style={{ height: 480 }}>
        <div id={id} ref={ref} style={{ height: "100%", width: "100%" }} />
        {!ready ? <p className="fine product-body">Loading TradingView…</p> : null}
      </div>
      <TvAttribution />
    </div>
  );
}