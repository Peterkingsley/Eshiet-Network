import test from "node:test";
import assert from "node:assert/strict";
import { formatCouponCode, generateCouponCode, normalizeCouponCode } from "../src/coupon-code.js";

test("new coupon codes are twelve random readable characters", () => {
  const codes = Array.from({ length: 1000 }, generateCouponCode);
  assert.equal(new Set(codes).size, codes.length);
  for (const code of codes) {
    assert.match(code, /^[2-9A-HJ-NP-Z]{12}$/);
    assert.match(formatCouponCode(code), /^(?:[2-9A-HJ-NP-Z]{4}-){2}[2-9A-HJ-NP-Z]{4}$/);
  }
});

test("existing thirty-two-character coupons remain readable and accepted", () => {
  const oldCode = "0123456789ABCDEF0123456789ABCDEF";
  const displayed = formatCouponCode(oldCode);
  assert.equal(displayed, "0123-4567-89AB-CDEF-0123-4567-89AB-CDEF");
  assert.equal(normalizeCouponCode(` ${displayed.toLowerCase()} `), oldCode);
});
