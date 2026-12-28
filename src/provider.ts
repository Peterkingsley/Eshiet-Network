import { z } from "zod";
import { check, config, sign, matches, hash, sql } from "./core.js";
export const provider = config.PAYMENT_PROVIDER;
// Normalize common Render/.env copy formatting issues before sending the key.
const secretKey = process.env.KORA_SECRET_KEY?.trim().replace(/^KORA_SECRET_KEY\s*=\s*/, "");
if (
  provider === "kora" &&
  (!secretKey?.match(/^sk_(test|live)_/) ||
    !config.KORA_MERCHANT_ID ||
    !config.ORIGIN.startsWith("https://"))
)
  throw Error("Kora requires a valid test/live secret key, merchant identifier and HTTPS origin");
const key = provider === "mock" ? config.WEBHOOK_KEY : (secretKey ?? "");
const merchant = provider === "mock" ? "eshiet-demo" : (config.KORA_MERCHANT_ID ?? "");
export function kobo(raw: string | number) {
  const value = String(raw);
  check(/^\d{1,10}(\.\d{1,2})?$/.test(value), "Enter a valid naira amount.");
  const [whole, part = ""] = value.split(".");
  return Number(whole) * 100 + Number(part.padEnd(2, "0"));
}
const referenceValue = z.string().regex(/^[\w-]{1,100}$/);
const references = z
  .object({
    reference: referenceValue.optional(),
    payment_reference: referenceValue.optional(),
  })
  .refine((data) => Boolean(data.reference ?? data.payment_reference), "Missing payment reference")
  .refine(
    (data) => !data.reference || !data.payment_reference || data.reference === data.payment_reference,
    "Conflicting payment references",
  );
const amountValue = z.union([z.number(), z.string()]);
const charge = z
  .object({
    reference: referenceValue.optional(),
    payment_reference: referenceValue.optional(),
    currency: z.literal("NGN"),
    amount: amountValue.optional(),
    amount_paid: amountValue.optional(),
    amount_accepted: amountValue.optional(),
    status: z.enum(["success", "failed", "reversed", "pending"]),
    merchant_id: z.string().optional(),
    metadata: z.object({ merchant: z.string() }).passthrough().optional().nullable(),
  })
  .transform((data) => ({
    ...data,
    reference: references.parse(data).reference ?? data.payment_reference ?? "",
    amount: amountValue.parse(data.amount_accepted ?? data.amount_paid ?? data.amount),
  }));
export type Result = {
  reference: string;
  amount: number;
  status: "succeeded" | "failed" | "reversed" | "pending";
  event: string;
};
export function webhook(body: unknown, signature: unknown) {
  const { data } = z.object({ data: z.record(z.string(), z.unknown()) }).parse(body);
  const digest = sign(JSON.stringify(data), key);
  check(typeof signature === "string" && matches(signature, digest), "Invalid provider signature.", 401);
  const parsed = charge.parse(data);
  check(!parsed.merchant_id || parsed.merchant_id === merchant, "Merchant mismatch.");
  return { reference: parsed.reference, amount: kobo(parsed.amount), event: hash(digest) };
}
export class KoraRequestError extends Error {
  constructor(
    readonly httpStatus: number,
    detail: string,
  ) {
    super(`Checkout provider returned ${httpStatus}: ${detail}`);
  }
  get rejected() {
    return (
      this.httpStatus >= 400 && this.httpStatus < 500 && ![408, 409, 425, 429].includes(this.httpStatus)
    );
  }
}
async function request(path: string, payload?: unknown) {
  const response = await fetch(`https://api.korapay.com/merchant/api/v1/charges/${path}`, {
    method: payload ? "POST" : "GET",
    redirect: "error",
    signal: AbortSignal.timeout(10000),
    headers: {
      Accept: "application/json",
      Authorization: `Bearer ${key}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(payload),
  });
  const body = await response.text();
  if (!response.ok) {
    let detail = "unknown provider error";
    try {
      const parsed = JSON.parse(body) as { message?: string; error?: string };
      detail = parsed.message ?? parsed.error ?? detail;
    } catch {
      detail = body.slice(0, 180) || detail;
    }
    detail = String(detail).replaceAll(key, "[redacted]").slice(0, 180);
    console.error(`[kora] ${response.status} ${path}: ${detail}`);
    throw new KoraRequestError(response.status, detail);
  }
  return z.object({ status: z.literal(true), data: z.unknown() }).parse(JSON.parse(body)).data;
}
export async function initialize(
  reference: string,
  amount: number,
  email: string,
  name: string,
  context?: { purpose: "wallet-funding" | "data-plan"; userId: string; planId?: string },
) {
  check(provider === "kora" && amount % 100 === 0, "Hosted checkout requires whole naira.");
  const result = z.object({ reference: z.literal(reference), checkout_url: z.url() }).parse(
    await request("initialize", {
      reference,
      amount: amount / 100,
      currency: "NGN",
      customer: { email, name },
      narration:
        context?.purpose === "wallet-funding"
          ? "Eshiet Network wallet funding"
          : context?.purpose === "data-plan"
            ? "Eshiet Network unlimited data purchase"
            : "Eshiet Network payment",
      channels: ["card", "bank_transfer", "pay_with_bank"],
      merchant_bears_cost: true,
      metadata: { merchant, ...(context ?? {}) },
      redirect_url: `${config.ORIGIN}/payments/${reference}`,
      notification_url: `${config.ORIGIN}/api/v1/webhooks/payments/kora`,
    }),
  );
  check(
    new URL(result.checkout_url).origin === "https://checkout.korapay.com",
    "Invalid checkout destination.",
  );
  return result.checkout_url;
}
// A signed notification is a lookup hint. Only the merchant's own charge query can settle.
export async function lookup(reference: string): Promise<Result> {
  const [payment] =
    await sql`select amount_minor,mock_result from payments where provider_reference=${reference} and provider=${provider}`;
  check(payment, "Unknown payment.", 404);
  const amount = Number(payment.amount_minor);
  let status: Result["status"] = payment.mock_result ?? "pending";
  if (provider === "kora") {
    const data = charge.parse(await request(encodeURIComponent(reference)));
    check(data.reference === reference && kobo(data.amount) === amount, "Charge mismatch.");
    check(
      (!data.merchant_id || data.merchant_id === merchant) &&
        (!data.metadata || data.metadata.merchant === merchant),
      "Merchant mismatch.",
    );
    status = data.status === "success" ? "succeeded" : data.status;
  }
  return { reference, amount, status, event: hash(`${provider}:${reference}:${status}`) };
}
