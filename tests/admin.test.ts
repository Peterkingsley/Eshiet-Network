import test, { after } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { sql } from "../src/core.js";
import { walletFor, reconcile } from "../src/billing.js";
import { account, intent } from "./fixtures.js";
import { buildApp } from "../src/app.js";
const app = buildApp();
after(async () => {
  await app.close();
  await sql.end();
});
const post = (a: Awaited<ReturnType<typeof account>>, url: string, payload: object) =>
  app.inject({ url, method: "POST", headers: a.headers, payload: { ...payload, csrf: a.csrf } });
test("staff roles and dual-controlled adjustments are audited and idempotent", async () => {
  const customer = await account(),
    agent = await account("support"),
    a = await account("admin"),
    b = await account("admin");
  const key = randomUUID(),
    request = { customer: customer.u.id, amount: 3000, key, reason: "Reconciliation case" };
  assert.equal((await app.inject({ url: "/admin", headers: customer.headers })).statusCode, 403);
  assert.equal((await post(agent, "/admin/adjustments", request)).statusCode, 403);
  assert.equal((await post(a, "/admin/adjustments", request)).statusCode, 303);
  assert.equal((await post(a, "/admin/approve", { id: key })).statusCode, 403);
  assert.equal((await walletFor(customer.u.id)).balance, 0);
  for (let i = 0; i < 2; i++)
    assert.equal((await post(b, "/admin/approve", { id: key })).statusCode, 303);
  assert.equal((await walletFor(customer.u.id)).balance, 3000);
  assert.equal((await sql`select * from admin_audit_logs where target=${key}`).length, 2);
  assert.equal((await app.inject({ url: "/admin", headers: a.headers })).statusCode, 200);
});
test("confirmed preview extends only selected subscriptions once and rejects stale grants", async () => {
  const a = await account("admin"),
    c = await account();
  await reconcile(await intent(c, "Daily"));
  const [s] = await sql`select * from subscriptions where user_id=${c.u.id}`;
  const key = randomUUID(),
    stale = randomUUID();
  for (const id of [key, stale]) {
    const preview = await post(a, "/admin/preview", {
      key: id,
      scope: "selected",
      ids: s.id,
      kind: "free time",
      days: 7,
      reason: "Outage recovery",
    });
    assert.equal(preview.statusCode, 303);
  }
  for (let i = 0; i < 2; i++)
    assert.equal((await post(a, "/admin/confirm", { id: key })).statusCode, 303);
  assert.equal((await post(a, "/admin/confirm", { id: stale })).statusCode, 409);
  const [result] = await sql`select * from subscriptions where id=${s.id}`;
  assert.equal(+result.expires_at - +s.expires_at, 7 * 86400000);
});
test("only admins may hold or release a settled wallet payment", async () => {
  const a = await account("admin"),
    c = await account();
  const reference = await intent(c);
  await reconcile(reference);
  const data = { reference, action: "hold", reason: "Provider review" };
  assert.equal((await post(c, "/admin/disputes", data)).statusCode, 403);
  assert.equal((await post(a, "/admin/disputes", data)).statusCode, 303);
  assert.equal((await walletFor(c.u.id)).frozen, true);
  assert.equal((await post(a, "/admin/disputes", { ...data, action: "release" })).statusCode, 303);
  assert.deepEqual(await walletFor(c.u.id), { balance: 70000, frozen: false });
});
test("versioned settings cannot change an existing quote", async () => {
  const a = await account("admin"),
    c = await account();
  const ref = await intent(c, "Monthly");
  const [p] = await sql`select * from plans where name='Monthly'`;
  const edit = { ...p, price: 1, coupons: 1, mbps: 4, active: "on", reason: "Test snapshot" };
  try {
    assert.equal((await post(a, "/admin/plans", edit)).statusCode, 303);
    assert.equal((await post(a, "/admin/plans", edit)).statusCode, 409);
    await reconcile(ref);
    const [s] = await sql`select * from subscriptions where user_id=${c.u.id}`;
    assert.equal(s.speed_policy_snapshot.mbps, 9);
    assert.equal(s.speed_policy_snapshot.price, 1000000);
    const issued = await sql`select * from coupons where subscription_id=${s.id}`;
    assert.equal(issued.length, 1);
    assert.equal(issued[0].device_limit, 2);
  } finally {
    await post(a, "/admin/plans", {
      ...p,
      version: p.version + 1,
      active: "on",
      reason: "Restore test terms",
    });
  }
});
