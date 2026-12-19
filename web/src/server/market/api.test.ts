import assert from "node:assert/strict";
import test from "node:test";

import { clearMarketCacheForTests } from "./cache";
import { getMarketMeta, getQuotes, SYMBOLS } from "./index";

test("API layer returns quotes for all symbols via stub", async () => {
  clearMarketCacheForTests();
  const quotes = await getQuotes(SYMBOLS);
  assert.equal(quotes.length, SYMBOLS.length);
  assert.ok(quotes.every((q) => q.mid > 0));
});

test("market meta includes provider and key flag", async () => {
  clearMarketCacheForTests();
  const meta = await getMarketMeta();
  assert.ok(meta.provider.id);
  assert.equal(typeof meta.apiKeyConfigured, "boolean");
});