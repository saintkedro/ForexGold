"use client";

import { useCallback, useEffect, useMemo, useState } from "react";

import { FreshnessBadge } from "@/components/ui/freshness-badge";
import { InstrumentChip } from "@/components/ui/instrument-chip";
import type { Quote } from "@/server/market/types";

type SortKey = "symbol" | "mid" | "changePct" | "spread";

const FAV_KEY = "fg_market_favourites";

function loadFavourites(): Set<string> {
  if (typeof window === "undefined") return new Set();
  try {
    const raw = localStorage.getItem(FAV_KEY);
    return new Set(raw ? (JSON.parse(raw) as string[]) : []);
  } catch {
    return new Set();
  }
}

function saveFavourites(fav: Set<string>) {
  localStorage.setItem(FAV_KEY, JSON.stringify([...fav]));
}

function formatPrice(symbol: string, value: number): string {
  const digits = symbol.includes("JPY") ? 3 : symbol.startsWith("XAU") ? 2 : symbol.startsWith("XAG") ? 3 : 5;
  return value.toFixed(digits);
}

export function MarketWatchTable() {
  const [quotes, setQuotes] = useState<Quote[]>([]);
  const [search, setSearch] = useState("");
  const [sortKey, setSortKey] = useState<SortKey>("symbol");
  const [sortAsc, setSortAsc] = useState(true);
  const [favourites, setFavourites] = useState<Set<string>>(() => loadFavourites());

  const refresh = useCallback(async () => {
    const res = await fetch("/api/market/quotes");
    const json = (await res.json()) as { quotes: Quote[] };
    setQuotes(json.quotes);
  }, []);

  useEffect(() => {
    refresh();
    const id = setInterval(refresh, 30_000);
    return () => clearInterval(id);
  }, [refresh]);

  const rows = useMemo(() => {
    let list = quotes.filter((q) => {
      const term = search.trim().toUpperCase();
      return !term || q.symbol.includes(term);
    });
    list = [...list].sort((a, b) => {
      let cmp = 0;
      if (sortKey === "symbol") cmp = a.symbol.localeCompare(b.symbol);
      else cmp = (a[sortKey] as number) - (b[sortKey] as number);
      return sortAsc ? cmp : -cmp;
    });
    return list;
  }, [quotes, search, sortKey, sortAsc]);

  function toggleFav(symbol: string) {
    setFavourites((prev) => {
      const next = new Set(prev);
      if (next.has(symbol)) next.delete(symbol);
      else next.add(symbol);
      saveFavourites(next);
      return next;
    });
  }

  function header(label: string, key: SortKey) {
    return (
      <th>
        <button
          type="button"
          className="btn btn-ghost"
          style={{ padding: "4px 8px", fontSize: "0.78rem" }}
          onClick={() => {
            if (sortKey === key) setSortAsc(!sortAsc);
            else {
              setSortKey(key);
              setSortAsc(true);
            }
          }}
        >
          {label}
        </button>
      </th>
    );
  }

  const grouped = {
    metal: rows.filter((r) => r.symbol.startsWith("XAU") || r.symbol.startsWith("XAG")),
    fx: rows.filter((r) => !r.symbol.startsWith("XAU") && !r.symbol.startsWith("XAG")),
  };

  function renderSection(title: string, items: Quote[]) {
    if (items.length === 0) return null;
    return (
      <>
        <tr>
          <td colSpan={9} style={{ fontWeight: 700, paddingTop: 16 }}>
            {title}
          </td>
        </tr>
        {items.map((q) => (
          <tr key={q.symbol}>
            <td>
              <button type="button" aria-label="Favourite" onClick={() => toggleFav(q.symbol)}>
                {favourites.has(q.symbol) ? "★" : "☆"}
              </button>
            </td>
            <td>
              <InstrumentChip symbol={q.symbol} />
            </td>
            <td className="num">{formatPrice(q.symbol, q.bid)}</td>
            <td className="num">{formatPrice(q.symbol, q.ask)}</td>
            <td className="num">{formatPrice(q.symbol, q.mid)}</td>
            <td className="num">{formatPrice(q.symbol, q.spread)}</td>
            <td className={q.changePct < 0 ? "num bad" : "num good"}>
              {q.changePct.toFixed(2)}%
            </td>
            <td className="muted">{new Date(q.lastUpdate).toLocaleTimeString()}</td>
            <td>
              <FreshnessBadge freshness={q.freshness} />
            </td>
          </tr>
        ))}
      </>
    );
  }

  return (
    <div>
      <label htmlFor="watch-search">Search symbols</label>
      <input
        id="watch-search"
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        placeholder="EUR, XAU…"
      />
      <table style={{ marginTop: 16 }}>
        <thead>
          <tr>
            <th>Fav</th>
            {header("Symbol", "symbol")}
            <th className="num">Bid</th>
            <th className="num">Ask</th>
            {header("Mid", "mid")}
            {header("Spread", "spread")}
            {header("Day %", "changePct")}
            <th>Updated</th>
            <th>Freshness</th>
          </tr>
        </thead>
        <tbody>
          {renderSection("Gold & metals", grouped.metal)}
          {renderSection("FX majors & crosses", grouped.fx)}
        </tbody>
      </table>
    </div>
  );
}