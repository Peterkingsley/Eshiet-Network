import test, { after } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { buildApp } from "../src/app.js";
import { checkout, reconcile, walletFor } from "../src/billing.js";
import { createSession, passwordHash, passwordMatches, plans, sessionFor, sql } from "../src/core.js";
import { account } from "./fixtures.js";
const app = buildApp();
after(async () => {
  await app.close();
  await sql.end();
});
test("three-stage deposit credits only after settlement and receipts stay private", async () => {
  const a = await account(),
    b = await account();
  const target = await checkout(a.u, { kind: "topup", key: randomUUID(), amount: 350000, fee: 0 });
  let response = await app.inject({ url: target, headers: a.headers });
  assert.equal(response.statusCode, 200);
  assert.match(response.body, /Complete your deposit/);
  assert.equal((await walletFor(a.u.id)).balance, 0);
  const ref = target.split("/").pop();
  assert.ok(ref);
  await sql`update payments set mock_result='succeeded' where provider_reference=${ref}`;
  await reconcile(ref);
  response = await app.inject({ url: target, headers: a.headers });
  assert.equal(response.statusCode, 200);
  assert.match(response.body, /Deposit successful/);
  assert.equal((await walletFor(a.u.id)).balance, 350000);
  const [entry] =
    await sql`select l.id from wallet_ledger_entries l join wallets w on w.id=l.wallet_id where w.user_id=${a.u.id}`;
  const receipt = await app.inject({ url: `/transactions/${entry.id}`, headers: a.headers });
  assert.equal(receipt.statusCode, 200);
  assert.match(receipt.body, /Balance before/);
  assert.match(receipt.body, /₦3,500.00/);
  assert.equal(
    (await app.inject({ url: `/transactions/${entry.id}`, headers: b.headers })).statusCode,
    404,
  );
  assert.equal(
    (
      await app.inject({
        url: `${target}/check`,
        method: "POST",
        headers: b.headers,
        payload: { csrf: b.csrf },
      })
    ).statusCode,
    404,
  );
  assert.equal((await app.inject({ url: "/notifications", headers: a.headers })).statusCode, 200);
});
test("purchase success, subscription, coupons and history use owned records", async () => {
  const a = await account(),
    b = await account();
  const plan = (await plans()).find((p) => p.name === "Weekly");
  assert.ok(plan);
  const target = await checkout(a.u, { kind: "topup", key: randomUUID(), amount: 350000, fee: 0 });
  const ref = target.split("/").pop();
  assert.ok(ref);
  await sql`update payments set mock_result='succeeded' where provider_reference=${ref}`;
  await reconcile(ref);
  const bought = await app.inject({
    method: "POST",
    url: "/orders/wallet",
    headers: a.headers,
    payload: { csrf: a.csrf, key: randomUUID(), planId: plan.id, version: plan.version },
  });
  assert.equal(bought.statusCode, 303);
  assert.match(String(bought.headers.location), /^\/orders\//);
  const order = await app.inject({ url: String(bought.headers.location), headers: a.headers });
  assert.equal(order.statusCode, 200);
  assert.match(order.body, /Purchase successful/);
  assert.equal((order.body.match(/<code>/g) ?? []).length, 1);
  assert.match(order.body, /0 of 2 device slots used/);
  assert.equal(
    (await app.inject({ url: String(bought.headers.location), headers: b.headers })).statusCode,
    404,
  );
  const [sub] = await sql`select id from subscriptions where user_id=${a.u.id}`;
  assert.equal(
    (await app.inject({ url: `/subscriptions/${sub.id}`, headers: b.headers })).statusCode,
    404,
  );
  const review = await app.inject({ url: `/buy/confirm?planId=${plan.id}`, headers: a.headers });
  assert.match(review.body, /already have an active plan/);
  assert.doesNotMatch(review.body, /Pay with wallet/);
  const funding = await app.inject({ url: "/history?type=funding", headers: a.headers });
  assert.match(funding.body, /Deposit received/);
  assert.doesNotMatch(funding.body, /Unlimited data bundle/);
  const purchases = await app.inject({ url: "/history?type=purchases", headers: a.headers });
  assert.match(purchases.body, /Unlimited data bundle/);
  assert.doesNotMatch(purchases.body, /Deposit received/);
  const marketplace = await app.inject({ url: "/marketplace", headers: a.headers });
  assert.match(marketplace.body, /Explore products/);
  assert.match(marketplace.body, /Sample listings/);
  assert.doesNotMatch(marketplace.body, /checkout|Add to cart/i);
});
test("support tickets are private and password change revokes other sessions", async () => {
  const a = await account(),
    b = await account();
  await sql`update users set password_hash=${await passwordHash("old-test-password")} where id=${a.u.id}`;
  const second = await createSession(a.u.id);
  const [ticket] =
    await sql`insert into support_requests(user_id,message) values(${a.u.id},'Please help with my device') returning id`;
  assert.equal((await app.inject({ url: `/support/${ticket.id}`, headers: a.headers })).statusCode, 200);
  assert.equal((await app.inject({ url: `/support/${ticket.id}`, headers: b.headers })).statusCode, 404);
  const payload = {
    csrf: a.csrf,
    current_password: "old-test-password",
    password: "new-test-password",
    confirm_password: "new-test-password",
  };
  assert.equal(
    (
      await app.inject({
        method: "POST",
        url: "/settings/password",
        headers: a.headers,
        payload: { ...payload, csrf: "bad" },
      })
    ).statusCode,
    403,
  );
  assert.equal(
    (await app.inject({ method: "POST", url: "/settings/password", headers: a.headers, payload }))
      .statusCode,
    303,
  );
  assert.equal(await sessionFor(second.sessionToken), null);
  const [user] = await sql`select password_hash from users where id=${a.u.id}`;
  assert.ok(await passwordMatches(payload.password, user.password_hash));
  assert.equal((await app.inject({ url: "/profile", headers: a.headers })).statusCode, 200);
  assert.equal((await app.inject({ url: "/admin?view=payments", headers: a.headers })).statusCode, 403);
});
