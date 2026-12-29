import test, { after } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { plans, sql, sign } from "../src/core.js";
import { checkout, reconcile } from "../src/billing.js";
import { devices, reserve, purchased, issue } from "../src/coupons.js";
import { account, intent } from "./fixtures.js";
after(() => sql.end());
test("accepted request gives one coupon to requester after recipient pays", async () => {
  const requester = await account();
  const recipient = await account();
  const plan = (await plans()).find((p) => p.name === "Weekly");
  assert.ok(plan);
  const [request] = await sql`insert into data_requests(requester_id,recipient_id,plan_id,status)
    values(${requester.u.id},${recipient.u.id},${plan.id},'accepted') returning id`;
  const url = await checkout(recipient.u, {
    kind: "kora", planId: plan.id, version: plan.version, requestId: request.id, key: randomUUID(),
  });
  const reference = url.split("/").pop() ?? "";
  assert.equal((await purchased(requester.u.id)).length, 0);
  await assert.rejects(checkout(recipient.u, {
    kind: "kora", planId: plan.id, version: plan.version, requestId: request.id, key: randomUUID(),
  }), /already in progress/);
  await sql`update payments set mock_result='succeeded' where provider_reference=${reference}`;
  await reconcile(reference);
  const [issued] = await purchased(requester.u.id);
  assert.ok(issued.code);
  assert.equal(issued.device_limit, 2);
  assert.equal((await purchased(recipient.u.id)).length, 0);
  const [row] = await sql`select status,fulfilled_order_id from data_requests where id=${request.id}`;
  assert.equal(row.status, "fulfilled");
  assert.ok(row.fulfilled_order_id);
  await assert.rejects(checkout(recipient.u, {
    kind: "kora", planId: plan.id, version: plan.version, requestId: request.id, key: randomUUID(),
  }), /unavailable/);
});
export async function client(user: string) {
  const [row] =
    await sql`select id as gateway,site_id as site from gateways where mode='online' limit 1`;
  return {
    user,
    identity: sign(randomUUID()),
    nonce: randomUUID(),
    gateway: row.gateway,
    site: row.site,
    expires: Date.now() + 60000,
  };
}
for (const [plan, count, hours] of [
  ["Daily", 1, 24],
  ["Weekly", 2, 168],
  ["Monthly", 2, 720],
] as const) {
  test(`${plan} issues one code, limits concurrent devices, allows reconnect and revokes all slots`, async () => {
    const a = await account(),
      b = await account();
    const ref = await intent(a, plan);
    await Promise.all([reconcile(ref), reconcile(ref)]);
    const codes = await purchased(a.u.id);
    assert.equal(codes.length, 1);
    assert.match(codes[0].code ?? "", /^(?:[2-9A-HJ-NP-Z]{4}-){2}[2-9A-HJ-NP-Z]{4}$/);
    assert.equal(codes[0].device_limit, count);
    assert.equal(codes[0].devices_remaining, count);
    const [s] =
      await sql`select s.*,p.verified_at from subscriptions s join payments p on p.order_id=s.order_id where s.user_id=${a.u.id}`;
    assert.equal(+s.starts_at, +s.verified_at);
    assert.equal(+s.expires_at - +s.starts_at, hours * 3600000);
    await Promise.all([
      sql.begin((tx) => issue(tx, s.id, count)),
      sql.begin((tx) => issue(tx, s.id, count)),
    ]);
    assert.equal((await purchased(a.u.id)).length, 1);
    assert.equal((await purchased(a.u.id))[0].code, codes[0].code);
    const code = codes[0].code;
    assert.ok(code);
    const clients = await Promise.all(Array.from({ length: count + 2 }, () => client(b.u.id)));
    const results = await Promise.allSettled(clients.map((c) => reserve(code, c)));
    assert.equal(results.filter((r) => r.status === "fulfilled").length, count);
    assert.equal((await purchased(b.u.id)).length, 0);
    assert.equal((await devices(b.u.id)).length, count);
    const existing = results.findIndex((r) => r.status === "fulfilled");
    assert.equal(
      await reserve(code, clients[existing]),
      (results[existing] as PromiseFulfilledResult<string>).value,
    );
    assert.equal((await purchased(a.u.id))[0].devices_used, count);
    assert.equal((await purchased(a.u.id))[0].devices_remaining, 0);
    await assert.rejects(reserve(code, await client(a.u.id)), /claimed/);
    await assert.rejects(intent(a, plan), /Renew/);
    await sql`update payments set mock_result='reversed' where provider_reference=${ref}`;
    await reconcile(ref);
    assert.ok((await purchased(a.u.id)).every((c) => c.state === "revoked" && !c.code));
  });
}
test("unused coupons expire and renewal opens only after expiry", async () => {
  const a = await account();
  await reconcile(await intent(a, "Daily"));
  const [c] = await purchased(a.u.id);
  assert.ok(c.code);
  await sql`update subscriptions set expires_at=now() where user_id=${a.u.id}`;
  await assert.rejects(reserve(c.code, await client(a.u.id)), /expired/);
  await reconcile(await intent(a, "Weekly"));
  assert.equal((await purchased(a.u.id)).filter((c) => c.state === "unclaimed").length, 1);
});

test("coupon generation does not depend on gateway availability and funding alone generates nothing", async () => {
  const a = await account();
  await reconcile(await intent(a));
  assert.equal((await purchased(a.u.id)).length, 0);
  const gateways = await sql`select id,mode from gateways`;
  try {
    await sql`update gateways set mode='offline'`;
    await reconcile(await intent(a, "Weekly"));
    const [coupon] = await purchased(a.u.id);
    assert.ok(coupon.code);
    assert.equal(coupon.device_limit, 2);
    assert.equal(coupon.devices_used, 0);
    assert.equal((await sql`select id from network_sessions`).length, 0);
  } finally {
    for (const g of gateways) await sql`update gateways set mode=${g.mode} where id=${g.id}`;
  }
});

test("weekly partial claim keeps the same code and one remaining device slot", async () => {
  const a = await account();
  await reconcile(await intent(a, "Weekly"));
  const [coupon] = await purchased(a.u.id);
  assert.ok(coupon.code);
  const c = await client(a.u.id);
  await reserve(coupon.code, c);
  const [partial] = await purchased(a.u.id);
  assert.equal(partial.code, coupon.code);
  assert.equal(partial.state, "partial");
  assert.equal(partial.devices_used, 1);
  assert.equal(partial.devices_remaining, 1);
  await reserve(coupon.code, c);
  assert.equal((await purchased(a.u.id))[0].devices_remaining, 1);
});
