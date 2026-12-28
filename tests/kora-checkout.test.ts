import test, { after } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { config, sql, sessionFor, createSession, sign } from "../src/core.js";

assert.equal(config.APP_MODE, "local");
config.PAYMENT_PROVIDER = "kora";
config.KORA_MERCHANT_ID = "fixture";
config.ORIGIN = "https://wifi.example.test";
const key = `sk_test_${randomUUID()}`;
process.env.KORA_SECRET_KEY = key;
const { checkout, reconcile, walletFor } = await import("../src/billing.js");
const { webhook } = await import("../src/provider.js");
const { buildApp } = await import("../src/app.js");
const app = buildApp();
after(async () => {
  await app.close();
  await sql.end();
});

async function user() {
  const [row] =
    await sql`insert into users(full_name,normalized_email,phone_e164,password_hash,email_verified_at)
    values('Kora Test',${`${randomUUID()}@example.test`},'+2348000000000','disabled',now()) returning id`;
  const auth = await createSession(row.id);
  const u = await sessionFor(auth.sessionToken);
  assert.ok(u);
  return { u, cookie: `eshiet_session=${auth.sessionToken}; eshiet_csrf=${auth.csrfToken}` };
}

test("rejected initialization fails the funding intent and retry cannot initialize twice", async (t) => {
  const a = await user();
  let calls = 0;
  t.mock.method(globalThis, "fetch", async () => {
    calls++;
    return Response.json({ status: false, message: "Unauthorized" }, { status: 401 });
  });
  const intent = { kind: "topup" as const, key: randomUUID(), amount: 10000, fee: 0 };
  const url = await checkout(a.u, intent);
  assert.equal(await checkout(a.u, intent), url);
  assert.equal(calls, 1);
  const [payment] = await sql`select p.status,t.status as funding_status,p.checkout_url,p.review
    from payments p join wallet_topups t on t.id=p.wallet_topup_id where p.provider_reference=${url.split("/").pop() ?? ""}`;
  assert.equal(payment.status, "failed");
  assert.equal(payment.funding_status, "failed");
  assert.equal(payment.checkout_url, null);
  assert.equal(payment.review, null);
  assert.equal((await walletFor(a.u.id)).balance, 0);
  const page = await app.inject({ url, headers: { cookie: a.cookie } });
  assert.match(page.body, /Unable to open checkout/);
  assert.match(page.body, /Contact support/);
  assert.match(page.body, /not a declined card or bank transfer/);
  assert.doesNotMatch(page.body, /Check your payment details and try again/);
});

test("uncertain initialization stays pending; signed legacy webhook and lookup credit once", async (t) => {
  const a = await user();
  let calls = 0;
  t.mock.method(globalThis, "fetch", async () => {
    calls++;
    throw new TypeError("fetch failed");
  });
  const intent = { kind: "topup" as const, key: randomUUID(), amount: 10000, fee: 0 };
  const url = await checkout(a.u, intent);
  const reference = url.split("/").pop();
  assert.ok(reference);
  assert.equal(await checkout(a.u, intent), url);
  assert.equal(calls, 1);
  const [pending] = await sql`select p.status,t.status as funding_status,p.review
    from payments p join wallet_topups t on t.id=p.wallet_topup_id where p.provider_reference=${reference}`;
  assert.equal(pending.status, "pending");
  assert.equal(pending.funding_status, "pending");
  assert.match(pending.review, /confirmation pending/);
  const page = await app.inject({ url, headers: { cookie: a.cookie } });
  assert.match(page.body, /Check payment status/);
  const data = {
    payment_reference: reference,
    amount_accepted: "100.00",
    currency: "NGN",
    status: "success",
    metadata: { merchant: "fixture" },
  };
  t.mock.method(globalThis, "fetch", async () => Response.json({ status: true, data }));
  const hint = webhook({ data }, sign(JSON.stringify(data), key));
  await Promise.all([reconcile(reference, hint), reconcile(reference, hint)]);
  assert.equal((await walletFor(a.u.id)).balance, 10000);
  const [count] =
    await sql`select count(*) as n from wallet_ledger_entries l join wallets w on w.id=l.wallet_id where w.user_id=${a.u.id}`;
  assert.equal(Number(count.n), 1);
  const [subscriptions] = await sql`select count(*) as n from subscriptions where user_id=${a.u.id}`;
  assert.equal(Number(subscriptions.n), 0);
});

test("checkout sends funding context and provider 5xx remains pending", async (t) => {
  const a = await user();
  t.mock.method(globalThis, "fetch", async (_url: string, options: RequestInit) => {
    const payload = JSON.parse(String(options.body));
    assert.equal(payload.amount, 100);
    assert.equal(payload.narration, "Eshiet Network wallet funding");
    assert.deepEqual(payload.channels, ["card", "bank_transfer", "pay_with_bank"]);
    assert.deepEqual(payload.metadata, {
      merchant: "fixture",
      purpose: "wallet-funding",
      userId: a.u.id,
    });
    return Response.json({ status: false, message: "Unavailable" }, { status: 503 });
  });
  const url = await checkout(a.u, { kind: "topup", key: randomUUID(), amount: 10000, fee: 0 });
  const [payment] =
    await sql`select status from payments where provider_reference=${url.split("/").pop() ?? ""}`;
  assert.equal(payment.status, "pending");
  assert.equal((await walletFor(a.u.id)).balance, 0);
});
