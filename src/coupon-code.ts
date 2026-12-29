import { randomBytes } from "node:crypto";

// Twelve independent five-bit symbols provide 60 bits of randomness.
const alphabet = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ";

export function generateCouponCode() {
  return Array.from(randomBytes(12), (byte) => alphabet[byte & 31]).join("");
}

export const normalizeCouponCode = (code: string) => code.replace(/[\s-]/g, "").toUpperCase();

// Both new 12-character and existing 32-character codes use groups of four.
export const formatCouponCode = (code: string) => code.match(/.{4}/g)?.join("-") ?? "";
