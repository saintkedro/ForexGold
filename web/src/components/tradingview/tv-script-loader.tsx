"use client";

import { useEffect, useState } from "react";

let scriptPromise: Promise<void> | null = null;

function loadTradingViewScript(): Promise<void> {
  if (typeof window === "undefined") return Promise.resolve();
  if (window.TradingView) return Promise.resolve();
  if (scriptPromise) return scriptPromise;
  scriptPromise = new Promise((resolve, reject) => {
    const existing = document.querySelector('script[data-tv="true"]');
    if (existing) {
      existing.addEventListener("load", () => resolve());
      return;
    }
    const script = document.createElement("script");
    script.src = "https://s3.tradingview.com/tv.js";
    script.async = true;
    script.dataset.tv = "true";
    script.onload = () => resolve();
    script.onerror = () => reject(new Error("TradingView script failed"));
    document.body.appendChild(script);
  });
  return scriptPromise;
}

declare global {
  interface Window {
    TradingView?: {
      widget: new (options: Record<string, unknown>) => void;
    };
  }
}

export function useTradingViewScript(): boolean {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    loadTradingViewScript()
      .then(() => setReady(true))
      .catch(() => setReady(false));
  }, []);
  return ready;
}

export function TvAttribution() {
  return (
    <p className="tv-attribution">
      Charts by TradingView — display only; prices are not used for practice fills or signals.
    </p>
  );
}