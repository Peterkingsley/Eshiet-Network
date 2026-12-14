import "dotenv/config";
import { createHash, createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import postgres from "postgres";
import { z } from "zod";

const key = z.string().min(32);
const amount = z.preprocess(
  (x) => (x === "" ? undefined : x),
  z.coerce.number().int().nonnegative().max(1000000000).optional(),
);
export const config = z
  .object({
    APP_MODE: z.enum(["local", "staging"]),
    ORIGIN: z.url(),
    PORT: z.coerce.number().int().positive(),
    DATABASE_URL: z.url(),
    APP_KEY: key,
    WEBHOOK_KEY: key,
    GATEWAY_KEY: key,
    DEMO_PASSWORD: key.optional(),
    TOPUP_MIN: amount,
    TOPUP_MAX: amount,
    TOPUP_FEE: amount,
    APPROVAL_THRESHOLD: amount,
  })
  .parse(process.env);
export const local = config.APP_MODE === "local";
if (!local && !config.ORIGIN.startsWith("https://")) throw Error("HTTPS required");
export const sql = postgres(config.DATABASE_URL, { max: 12, onnotice: () => {} });
export type Tx = postgres.TransactionSql;
export const token = () => randomBytes(32).toString("hex");
export const hash = (value: string) => createHash("sha256").update(value).digest("hex");
export const sign = (value: string, key = config.APP_KEY) =>
  createHmac("sha256", key).update(value).digest("hex");
export function matches(actual: string, expected: string) {
  const a = Buffer.from(actual),
    b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}
export class Problem extends Error {
  constructor(
    message: string,
    readonly statusCode = 400,
  ) {
    super(message);
  }
}
export function check(condition: unknown, message: string, status = 400): asserts condition {
  if (!condition) throw new Problem(message, status);
}
export type Plan = {
  id: string;
  name: string;
  price: number;
  days: number;
  coupons: number;
  mbps: number;
  version: number;
};
export const plans = () => sql<Plan[]>`select * from plans where active order by days`;
export const money = (value: number) =>
  `₦${(value / 100).toLocaleString("en-NG", { maximumFractionDigits: 2 })}`;
