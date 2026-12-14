import assert from "node:assert/strict";
import test from "node:test";
import { matches, money, sign } from "../src/core.js";

test("money is rendered from integer kobo", () => assert.equal(money(350000), "₦3,500"));
test("signatures compare in constant-time shape", () => {
  const value = "event:123",
    signature = sign(value);
  assert.equal(matches(signature, sign(value)), true);
  assert.equal(matches(signature, sign("event:124")), false);
});
