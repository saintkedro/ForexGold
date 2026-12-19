import assert from "node:assert/strict";
import test from "node:test";

import { FX_SESSIONS, isSessionOpen, minutesToSessionClose } from "./sessions";

test("London session recognizes UTC business hour", () => {
  const london = FX_SESSIONS.find((s) => s.id === "london")!;
  const winter = new Date("2026-01-15T12:00:00.000Z");
  assert.equal(isSessionOpen(london, winter), true);
});

test("New York DST summer vs winter offset", () => {
  const ny = FX_SESSIONS.find((s) => s.id === "newYork")!;
  const summer = new Date("2026-07-15T15:00:00.000Z");
  const winter = new Date("2026-01-15T15:00:00.000Z");
  assert.equal(isSessionOpen(ny, summer), true);
  assert.equal(isSessionOpen(ny, winter), true);
  assert.ok(minutesToSessionClose(ny, summer) >= 0);
});

test("Sydney session closed outside local hours (DST-aware)", () => {
  const sydney = FX_SESSIONS.find((s) => s.id === "sydney")!;
  const eveningLocal = new Date("2026-01-15T10:00:00.000Z");
  assert.equal(isSessionOpen(sydney, eveningLocal), false);
});