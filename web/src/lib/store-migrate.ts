import type { DemoState, PaperTrade } from "./store";
import { DEFAULT_RISK } from "./presets";

export function migrateLegacyState(saved: Partial<DemoState>, base: DemoState): DemoState {
  const state: DemoState = {
    ...base,
    ...saved,
    risk: { ...base.risk, ...saved.risk },
    accounts: saved.accounts ?? [],
    notes: saved.notes ?? base.notes,
    equity: typeof saved.equity === "number" ? saved.equity : base.equity,
    paperTrades: saved.paperTrades ?? [],
    openPositions: saved.openPositions ?? [],
    closedPositions: saved.closedPositions ?? [],
    orders: saved.orders ?? [],
  };

  if (!saved.migratedFromLegacy && saved.paperTrades && saved.paperTrades.length > 0) {
    const alreadyClosed = new Set(state.closedPositions.map((p) => p.id));
    for (const trade of saved.paperTrades) {
      const id = `legacy-${trade.id}-${trade.symbol}`;
      if (alreadyClosed.has(id)) continue;
      state.closedPositions.push({
        id,
        symbol: trade.symbol,
        side: "buy",
        lots: 0.1,
        entry: 0,
        stop: 0,
        target: 0,
        openedAt: trade.title,
        indicativeEntry: true,
        closedAt: trade.title,
        exit: 0,
        pnl: trade.pnl,
        strategy: base.strategy,
      });
    }
    state.migratedFromLegacy = true;
  }
  return state;
}

export function freshDemoState(): DemoState {
  return {
    strategy: "forex",
    risk: DEFAULT_RISK,
    accounts: [],
    notes: [],
    equity: 10_000,
    paperTrades: [],
    openPositions: [],
    closedPositions: [],
    orders: [],
  };
}

export function legacyTradesSample(): PaperTrade[] {
  return [{ id: "t1", title: "Euro target", symbol: "EURUSD", pnl: 42, equityAfter: 10_042 }];
}