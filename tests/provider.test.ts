import test, { after } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { config, sql, sign } from "../src/core.js";
config.PAYMENT_PROVIDER = "kora";
config.KORA_MERCHANT_ID = "fixture";
config.ORIGIN = "https://wifi.example.test";
const key = `sk_test_${randomUUID()}`;
process.env.KORA_SECRET_KEY = key;
const { initialize, lookup, webhook } = await import("../src/provider.js");
after(() => sql.end());
test("Kora test adapter uses hosted checkout and merchant-scoped charge verification", async (t) => {
  const reference = randomUUID();
  const [u] =
    await sql`insert into users(full_name,normalized_email,phone_e164,password_hash) values('Test user',${`${reference}@example.test`},'+2348000000000','disabled') returning id`;
  const [w] = await sql`insert into wallets(user_id) values(${u.id}) returning id`;
  const [topup] =
    await sql`insert into wallet_topups(user_id,wallet_id,amount_minor,provider_reference) values(${u.id},${w.id},70000,${reference}) returning id`;
  await sql`insert into payments(wallet_topup_id,provider,provider_reference,status,amount_minor) values(${topup.id},'kora',${reference},'pending',70000)`;
  const charge = {
    reference,
    status: "success",
    currency: "NGN",
    amount: "700.00",
    metadata: { merchant: "fixture" },
  };
  t.mock.method(globalThis, "fetch", async (url: string, options: RequestInit) => {
    assert.equal(new Headers(options.headers).get("authorization"), `Bearer ${key}`);
    assert.equal(
      url,
      `https://api.korapay.com/merchant/api/v1/charges/${options.method === "POST" ? "initialize" : reference}`,
    );
    if (options.method === "POST") {
      const payload = JSON.parse(String(options.body));
      assert.equal(payload.amount, 700);
      assert.equal(payload.metadata.merchant, "fixture");
      assert.deepEqual(payload.channels, ["card", "bank_transfer", "pay_with_bank"]);
      assert.equal(payload.narration, "Eshiet Network payment");
      assert.equal(payload.merchant_bears_cost, true);
      return Response.json({
        status: true,
        data: { reference, checkout_url: "https://checkout.korapay.com/test/pay" },
      });
    }
    return Response.json({ status: true, data: charge });
  });
  await initialize(reference, 70000, "user@example.test", "Demo");
  assert.equal(webhook({ data: charge }, sign(JSON.stringify(charge), key)).amount, 70000);
  assert.equal((await lookup(reference)).status, "succeeded");
  charge.metadata.merchant = "wrong";
  await assert.rejects(lookup(reference), /Merchant/);
  charge.amount = "699.99";
  await assert.rejects(lookup(reference), /Charge mismatch/);
  charge.currency = "USD";
  await assert.rejects(lookup(reference));
  t.mock.method(globalThis, "fetch", async () =>
    Response.json({
      status: true,
      data: {
        payment_reference: reference,
        status: "success",
        currency: "NGN",
        amount: 700,
        amount_accepted: 100,
        metadata: { merchant: "fixture" },
      },
    }),
  );
  await assert.rejects(lookup(reference), /Charge mismatch/);
  t.mock.method(globalThis, "fetch", async () =>
    Response.json({
      status: true,
      data: {
        payment_reference: reference,
        status: "success",
        currency: "NGN",
        amount_paid: "700.00",
        metadata: { merchant: "fixture" },
      },
    }),
  );
  assert.equal((await lookup(reference)).status, "succeeded");
});

test("Kora webhook accepts legacy references and alternate paid amounts but rejects ambiguity", () => {
  const reference = randomUUID();
  const data: Record<string, unknown> = {
    payment_reference: reference,
    currency: "NGN",
    status: "success",
    amount_paid: "100.00",
  };
  const signed = () => webhook({ data }, sign(JSON.stringify(data), key));
  assert.deepEqual(
    { reference: signed().reference, amount: signed().amount },
    { reference, amount: 10000 },
  );
  data.reference = "different-reference";
  assert.throws(signed, /Conflicting payment references/);
  data.reference = reference;
  data.amount_accepted = "99.00";
  assert.equal(signed().amount, 9900);
  data.amount_accepted = "invalid";
  assert.throws(signed, /valid naira amount/);
  data.amount_accepted = 100;
  data.merchant_id = "another-merchant";
  assert.throws(signed, /Merchant mismatch/);
});
