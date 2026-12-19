import assert from "node:assert/strict";
import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import test from "node:test";

const ROOT = path.resolve(import.meta.dirname, "..");

function files(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const full = path.join(dir, name);
    if (statSync(full).isDirectory()) {
      return files(full);
    }
    return full.endsWith(".ts") || full.endsWith(".tsx") || full.endsWith(".css") ? [full] : [];
  });
}

test("the dashboard source has no service key, paystack secret, or password input", () => {
  const banned = [
    /service_role/i,
    /sk_live/,
    /type=["']password["']/i,
    /brokerPassword/,
    /TWELVE_DATA_API_KEY/,
  ];
  const serverOk = /server[/\\]market|app[/\\]api[/\\]market/;
  for (const file of files(ROOT)) {
    if (file.endsWith("secrets.test.ts") || file.endsWith("presets.test.ts")) {
      continue;
    }
    const text = readFileSync(file, "utf8");
    for (const pattern of banned) {
      if (pattern.source.includes("TWELVE_DATA") && serverOk.test(file.replace(/\\/g, "/"))) {
        continue;
      }
      assert.equal(pattern.test(text), false, `${file} matched ${pattern}`);
    }
  }
});
