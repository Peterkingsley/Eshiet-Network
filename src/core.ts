import "dotenv/config";
import { createHash, createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import postgres from "postgres";
import { z } from "zod";
import argon2 from "argon2";

const key = z.string().min(32);
const amount = z.preprocess(
  (x) => (x === "" ? undefined : x),
  z.coerce.number().int().nonnegative().max(1000000000).optional(),
);
export const config = z
  .object({
    APP_MODE: z.enum(["local", "staging"]),
    PAYMENT_PROVIDER: z.enum(["mock", "kora"]).default("mock"),
    KORA_MERCHANT_ID: z.string().optional(),
    OMADA_OPERATOR_NAME: z.string().optional(),
    OMADA_OPERATOR_PASSWORD: z.string().optional(),
    OMADA_API_VERSION: z.enum(["auto", "5", "6"]).default("auto"),
    ORIGIN: z.url(),
    PORT: z.coerce.number().int().positive(),
    HOST: z.string().default("127.0.0.1"),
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
export const allowedOrigins = new Set(
  local
    ? [config.ORIGIN, `http://localhost:${config.PORT}`, `http://127.0.0.1:${config.PORT}`]
    : [config.ORIGIN],
);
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
  device_limit?: number;
  coupon_count?: number;
  mbps: number;
  version: number;
};
// The legacy plans.coupons column stores the device allowance, not code count.
export const deviceLimit = (plan: { device_limit?: number; coupons: number }) =>
  plan.device_limit ?? plan.coupons;
export const plans = async () =>
  (await sql<Plan[]>`select * from plans where active order by days`).map((plan) => ({
    ...plan,
    device_limit: plan.coupons,
    coupon_count: 1,
  }));
export const money = (value: number) =>
  `₦${(value / 100).toLocaleString("en-NG", { maximumFractionDigits: 2 })}`;
export const normalizeEmail = (value: string) => value.trim().toLowerCase();
export const normalizePhone = (value: string) => value.replace(/[\s()-]/g, "");
export const passwordHash = (value: string) => argon2.hash(value, { type: argon2.argon2id });
export const passwordMatches = (value: string, stored: string) => argon2.verify(stored, value);
export type AuthUser = {
  id: string;
  full_name: string;
  normalized_email: string;
  phone_e164: string;
  email_verified_at: string | null;
  status: string;
  role: string;
};
export async function sessionFor(tokenValue: string | undefined) {
  if (!tokenValue) return null;
  const [row] = await sql<AuthUser[]>`
    select u.id,u.full_name,u.normalized_email,u.phone_e164,u.email_verified_at,u.status,u.role
    from sessions s join users u on u.id=s.user_id
    where s.token_hash=${hash(tokenValue)} and s.revoked_at is null and s.expires_at>now() and u.status='active'`;
  return row ?? null;
}
export async function createSession(userId: string) {
  const sessionToken = token();
  const csrfToken = token();
  await sql`insert into sessions(user_id,token_hash,csrf_hash,expires_at) values(${userId},${hash(sessionToken)},${hash(csrfToken)},now()+interval '30 days')`;
  return { sessionToken, csrfToken };
}
export async function sessionCsrf(sessionToken: string | undefined, csrfToken: string | undefined) {
  if (!sessionToken || !csrfToken) return false;
  const [row] = await sql<
    { csrf_hash: string }[]
  >`select csrf_hash from sessions where token_hash=${hash(sessionToken)} and revoked_at is null and expires_at>now()`;
  return !!row && matches(hash(csrfToken), row.csrf_hash);
}
export async function requireVerified(user: AuthUser | null) {
  check(user, "Please log in first.", 401);
  check(user.email_verified_at, "Verify your email before using this feature.", 403);
  return user;
}
