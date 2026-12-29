import test from "node:test";
import assert from "node:assert/strict";
import { omadaTimestampMillis } from "../src/omada-time.js";

test("normalizes Omada portal redirect timestamps", () => {
  const now = 1_798_502_310_000;
  for (const value of [now / 1000, now, now * 1000])
    assert.equal(omadaTimestampMillis(value), now);
  assert.ok(now - omadaTimestampMillis(now / 1000 - 900) > 600_000);
});
