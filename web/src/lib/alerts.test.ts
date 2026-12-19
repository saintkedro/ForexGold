import assert from "node:assert/strict";
import test from "node:test";

import { alertDedupeKey } from "./alerts-eval";

test("shared dedupe key combines alert and bar time", () => {
  assert.equal(alertDedupeKey("a1", 1700000000), "a1:1700000000");
});