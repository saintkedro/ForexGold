import assert from "node:assert/strict";
import { generateKeyPairSync, sign, verify } from "node:crypto";
import test from "node:test";

import { entryDecision } from "./license";

const HOUR = 3600;

test("demo entries work inside the 72 hour window", () => {
  const exp = 1_000_000;
  const decision = entryDecision({
    exp,
    modes: "demo",
    now: exp + 10 * HOUR,
    lastVerifiedAt: exp,
  });
  assert.equal(decision.entriesAllowed, true);
  assert.equal(decision.restoreStops, true);
});

test("entries stop after 72 hours and stops stay on", () => {
  const exp = 1_000_000;
  const decision = entryDecision({
    exp,
    modes: "demo",
    now: exp + 73 * HOUR,
    lastVerifiedAt: exp,
  });
  assert.equal(decision.entriesAllowed, false);
  assert.equal(decision.restoreStops, true);
});

test("a stale verification blocks entries even before expiry", () => {
  const now = 1_000_000;
  const decision = entryDecision({
    exp: now + 10 * 24 * HOUR,
    modes: "demo",
    now,
    lastVerifiedAt: now - 73 * HOUR,
  });
  assert.equal(decision.entriesAllowed, false);
  assert.equal(decision.restoreStops, true);
});

test("live mode does not open entries in this milestone", () => {
  const now = 1_000_000;
  const decision = entryDecision({
    exp: now + HOUR,
    modes: "demo_and_live",
    now,
    lastVerifiedAt: now,
  });
  assert.equal(decision.entriesAllowed, false);
  assert.equal(decision.restoreStops, true);
});

test("an ed25519 signature matches the payload and fails if a byte changes", () => {
  const { publicKey, privateKey } = generateKeyPairSync("ed25519");
  const payload = Buffer.from(
    JSON.stringify({ licenseId: "lic_demo", modes: "demo", graceHours: 72 }),
  );
  const signature = sign(null, payload, privateKey);
  assert.equal(verify(null, payload, publicKey, signature), true);
  payload[0] = payload[0] ^ 1;
  assert.equal(verify(null, payload, publicKey, signature), false);
});
