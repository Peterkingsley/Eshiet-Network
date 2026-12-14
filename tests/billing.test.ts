import test, { after } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { buildApp } from "../src/app.js";
import { config, sql, plans, sign } from "../src/core.js";
import { checkout, reconcile, walletFor } from "../src/billing.js";
import { account, intent } from "./fixtures.js";
const app = buildApp();
after(async () => {
  await app.close();
  await sql.end();
});
test("signed webhook races reconciliation, credits once and rejects forgeries", async () => {
  const a = await account(),
    ref = await intent(a);
  const webhook = (amount = 700, sig?: string) => {
    const data = { reference: ref, currency: "NGN", status: "success", amount };
    return app.inject({
      method: "POST",
      url: "/api/v1/webhooks/payments/kora",
      headers: { "x-korapay-signature": sig ?? sign(JSON.stringify(data), config.WEBHOOK_KEY) },
      payload: { data },
    });
  };
  assert.equal((await webhook(700, "bad")).statusCode, 401);
  assert.equal((await webhook(800)).statusCode, 400);
  assert.equal((await walletFor(a.u.id)).balance, 0);
  const responses = await Promise.all([webhook(), webhook(), reconcile(ref)]);
  assert.equal(responses[0].statusCode, 200);
  assert.equal(responses[1].statusCode, 200);
  assert.equal((await walletFor(a.u.id)).balance, 70000);
  await assert.rejects(sql`update wallet_ledger_entries set amount_minor=1 where false`, /Append-only/);
  await sql`update payments set mock_result='reversed' where provider_reference=${ref}`;
  await Promise.all([reconcile(ref), reconcile(ref)]);
  assert.equal((await walletFor(a.u.id)).balance, 0);
});
test("concurrent wallet debits serialize, retry is safe and spent reversal freezes", async () => {
  const a = await account(),
    p = (await plans())[0];
  const buy = (key: string) => checkout(a.u, { kind: "wallet", key, planId: p.id, version: p.version });
  await assert.rejects(buy(randomUUID()), /Insufficient/);
  const ref = await intent(a);
  await reconcile(ref);
  const keys = [randomUUID(), randomUUID()];
  const results = await Promise.allSettled(keys.map(buy));
  assert.equal(results.filter((r) => r.status === "fulfilled").length, 1);
  await buy(keys[results.findIndex((r) => r.status === "fulfilled")]);
  assert.equal((await walletFor(a.u.id)).balance, 0);
  assert.equal((await sql`select * from orders where user_id=${a.u.id}`).length, 1);
  await sql`update payments set mock_result='reversed' where provider_reference=${ref}`;
  await reconcile(ref);
  assert.equal((await walletFor(a.u.id)).frozen, true);
});
test("redirect, abandoned and failed intents grant nothing, payment owner and CSRF enforced", async () => {
  const a = await account(),
    b = await account(),
    url = await checkout(a.u, { kind: "topup", key: randomUUID(), amount: 70000, fee: 0 });
  assert.equal((await app.inject({ url, headers: b.headers })).statusCode, 404);
  assert.equal((await app.inject({ url, headers: a.headers })).statusCode, 200);
  const fail = (csrf: string) =>
    app.inject({
      method: "POST",
      url: `${url}/simulate`,
      headers: a.headers,
      payload: { result: "failed", csrf },
    });
  assert.equal((await fail("bad")).statusCode, 403);
  assert.equal((await fail(a.csrf)).statusCode, 303);
  assert.equal((await walletFor(a.u.id)).balance, 0);
  assert.equal((await app.inject({ url: "/api/v1/me/payments", headers: b.headers })).json().length, 0);
});
test("two pending direct payments create one subscription and flag the other", async () => {
  const a = await account();
  const refs = await Promise.all([intent(a, "Monthly"), intent(a, "Weekly")]);
  await Promise.all(refs.map((ref) => reconcile(ref)));
  assert.equal((await sql`select id from subscriptions where user_id=${a.u.id}`).length, 1);
  assert.equal(
    (await sql`select id from payments where provider_reference in ${sql(refs)} and review is not null`)
      .length,
    1,
  );
});
test("coupon insertion failure rolls back the wallet debit and paid order", async () => {
  const a = await account(),
    p = (await plans())[0];
  await reconcile(await intent(a));
  await sql`create function simulate_issue_failure() returns trigger language plpgsql as $$ begin raise exception 'issuance failure'; end $$`;
  await sql`create trigger issue_failure before insert on coupons for each row execute function simulate_issue_failure()`;
  try {
    await assert.rejects(
      checkout(a.u, { key: randomUUID(), kind: "wallet", planId: p.id, version: p.version }),
      /issuance failure/,
    );
    assert.equal((await walletFor(a.u.id)).balance, 70000);
    assert.equal((await sql`select id from orders where user_id=${a.u.id}`).length, 0);
  } finally {
    await sql`drop trigger issue_failure on coupons`;
  }
});
