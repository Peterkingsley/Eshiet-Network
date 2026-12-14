import test, { after } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { sql, sign } from "../src/core.js";
import { reconcile } from "../src/billing.js";
import { devices, reserve, purchased } from "../src/coupons.js";
import { account, intent } from "./fixtures.js";
after(() => sql.end());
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
  test(`${plan} snapshot issuance, gift race, reuse and reversal`, async () => {
    const a = await account(),
      b = await account();
    const ref = await intent(a, plan);
    await Promise.all([reconcile(ref), reconcile(ref)]);
    const codes = await purchased(a.u.id);
    assert.equal(codes.length, count);
    assert.equal(new Set(codes.map((c) => c.code)).size, count);
    const [s] =
      await sql`select s.*,p.verified_at from subscriptions s join payments p on p.order_id=s.order_id where s.user_id=${a.u.id}`;
    assert.equal(+s.starts_at, +s.verified_at);
    assert.equal(+s.expires_at - +s.starts_at, hours * 3600000);
    const code = codes[0].code;
    assert.ok(code);
    const clients = await Promise.all([client(b.u.id), client(b.u.id)]);
    const results = await Promise.allSettled(clients.map((c) => reserve(code, c)));
    assert.equal(results.filter((r) => r.status === "fulfilled").length, 1);
    assert.equal((await purchased(b.u.id)).length, 0);
    assert.equal((await devices(b.u.id)).length, 1);
    if (codes[1]?.code)
      await reserve(codes[1].code, clients[results.findIndex((r) => r.status === "rejected")]);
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
  assert.equal((await purchased(a.u.id)).filter((c) => c.state === "unclaimed").length, 2);
});
