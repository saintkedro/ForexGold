"use client";

import { useCallback, useEffect, useState } from "react";

import { WATCH_SYMBOLS } from "@/lib/market-symbols";
import {
  loadEvents,
  loadFiredKeys,
  loadRules,
  markFiredBatch,
  pushEvent,
  saveRules,
  type AlertEvent,
  type AlertRule,
  type AlertType,
} from "@/lib/alerts";
import type { Timeframe } from "@/server/market/types";

const RULE_PRESETS: { type: AlertType; label: string; defaultValue: number }[] = [
  { type: "price_above", label: "Price above", defaultValue: 1.09 },
  { type: "price_below", label: "Price below", defaultValue: 1.08 },
  { type: "pct_move", label: "Day % move", defaultValue: 0.5 },
  { type: "rsi_above", label: "RSI above", defaultValue: 70 },
  { type: "rsi_below", label: "RSI below", defaultValue: 30 },
  { type: "ema_cross_bull", label: "EMA bull cross", defaultValue: 0 },
  { type: "ema_cross_bear", label: "EMA bear cross", defaultValue: 0 },
  { type: "macd_cross_bull", label: "MACD bull cross", defaultValue: 0 },
  { type: "macd_cross_bear", label: "MACD bear cross", defaultValue: 0 },
  { type: "atr_above", label: "ATR above", defaultValue: 0.001 },
  { type: "spread_wide", label: "Spread wide", defaultValue: 0.0003 },
];

export function AlertsPanel() {
  const [rules, setRules] = useState<AlertRule[]>([]);
  const [events, setEvents] = useState<AlertEvent[]>([]);
  const [symbol, setSymbol] = useState("EURUSD");
  const [tf, setTf] = useState<Timeframe>("H1");
  const [inApp, setInApp] = useState<{ message: string; ts: string }[]>([]);

  const refreshEvents = useCallback(() => setEvents(loadEvents()), []);

  useEffect(() => {
    setRules(loadRules());
    refreshEvents();
  }, [refreshEvents]);

  function persist(next: AlertRule[]) {
    setRules(next);
    saveRules(next);
  }

  function addPreset(preset: (typeof RULE_PRESETS)[number]) {
    const rule: AlertRule = {
      id: `al-${Date.now()}-${preset.type}`,
      symbol,
      type: preset.type,
      value: preset.defaultValue,
      timeframe: tf,
      enabled: true,
      createdAt: new Date().toISOString(),
    };
    persist([...rules, rule]);
  }

  function toggleRule(id: string) {
    persist(rules.map((r) => (r.id === id ? { ...r, enabled: !r.enabled } : r)));
  }

  function deleteRule(id: string) {
    persist(rules.filter((r) => r.id !== id));
  }

  async function evaluate() {
    const firedKeys = [...loadFiredKeys()];
    const res = await fetch("/api/market/alerts/evaluate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ rules, firedKeys, tf }),
    });
    const json = (await res.json()) as {
      fires: { alertId: string; message: string; barTime: number; dedupeKey: string }[];
    };
    if (!json.fires?.length) return;

    const keys: string[] = [];
    for (const fire of json.fires) {
      keys.push(fire.dedupeKey);
      pushEvent({
        id: `ev-${Date.now()}-${fire.alertId}`,
        alertId: fire.alertId,
        firedAt: new Date().toISOString(),
        barTime: fire.barTime,
        message: fire.message,
      });
      setInApp((prev) => [{ message: fire.message, ts: new Date().toISOString() }, ...prev].slice(0, 20));
      if ("Notification" in window && Notification.permission === "granted") {
        new Notification("ForexGold alert", { body: fire.message });
      }
    }
    markFiredBatch(keys);
    refreshEvents();
  }

  return (
    <div>
      <div className="form-card">
        <label htmlFor="al-symbol">Symbol</label>
        <select id="al-symbol" value={symbol} onChange={(e) => setSymbol(e.target.value)}>
          {WATCH_SYMBOLS.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>
        <label htmlFor="al-tf">Timeframe (indicators)</label>
        <select id="al-tf" value={tf} onChange={(e) => setTf(e.target.value as Timeframe)}>
          {["M15", "H1", "H4"].map((t) => (
            <option key={t} value={t}>
              {t}
            </option>
          ))}
        </select>
      </div>
      <div className="locked" style={{ flexWrap: "wrap" }}>
        {RULE_PRESETS.map((p) => (
          <button key={p.type} type="button" className="btn btn-ghost" onClick={() => addPreset(p)}>
            + {p.label}
          </button>
        ))}
        <button type="button" className="btn" onClick={evaluate}>
          Evaluate now
        </button>
        <button type="button" className="btn btn-ghost" onClick={() => Notification.requestPermission()}>
          Browser notifications
        </button>
      </div>
      {inApp.length > 0 ? (
        <section className="panel">
          <header>
            <h2>In-app feed</h2>
          </header>
          <ul className="product-body">
            {inApp.map((n) => (
              <li key={n.ts + n.message}>
                {n.ts}: {n.message}
              </li>
            ))}
          </ul>
        </section>
      ) : null}
      <section className="panel">
        <header>
          <h2>Rules ({rules.length})</h2>
        </header>
        <table>
          <thead>
            <tr>
              <th>Symbol</th>
              <th>Type</th>
              <th>Value</th>
              <th>TF</th>
              <th>Status</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {rules.map((r) => (
              <tr key={r.id}>
                <td>{r.symbol}</td>
                <td>{r.type}</td>
                <td className="num">{r.value}</td>
                <td>{r.timeframe ?? "H1"}</td>
                <td>{r.enabled ? "Active" : "Paused"}</td>
                <td>
                  <button type="button" className="btn btn-ghost" onClick={() => toggleRule(r.id)}>
                    {r.enabled ? "Pause" : "Resume"}
                  </button>
                  <button type="button" className="btn btn-ghost" onClick={() => deleteRule(r.id)}>
                    Delete
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
      <section className="panel">
        <header>
          <h2>Recent events</h2>
        </header>
        <ul className="product-body">
          {events.map((e) => (
            <li key={e.id}>
              {e.firedAt}: {e.message}
            </li>
          ))}
        </ul>
        <p className="fine product-body">Optional notifyEmail field on rules is reserved for a future email channel.</p>
      </section>
    </div>
  );
}