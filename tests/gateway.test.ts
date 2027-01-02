import assert from "node:assert/strict";
import test, { after } from "node:test";
import { randomUUID } from "node:crypto";
import { sql } from "../src/core.js";
import { purchased, reserve } from "../src/coupons.js";
import { reconcile } from "../src/billing.js";
import { gateway, fairShare } from "../src/gateway.js";
import { account, intent } from "./fixtures.js";
after(() => sql.end());
test("signed gateway binds login, rejects forged context and simulates outages, roaming and expiry", async () => {
  const a = await account(),
    session = randomUUID();
  await reconcile(await intent(a, "Daily"));
  const [coupon] = await purchased(a.u.id);
  assert.ok(coupon.code);
  const [site, second] = await sql`select * from sites order by name`;
  const [g] =
    await sql`insert into gateways(site_id,name,mode) values(${site.id},${randomUUID()},'timeout') returning id`;
  const [other] = await sql`select * from gateways where site_id=${second.id} and mode='online' and omada_ap_mac is null`;
  const [real] = await sql`select id from gateways where omada_ap_mac is not null limit 1`;
  await assert.rejects(gateway.issueSession(real.id, session, a.u.id), /demo site/);
  const proof = await gateway.issueSession(g.id, session, a.u.id);
  const verify = (s: string, d = proof.context) => gateway.verifyPortalSession(d, s, a.u.id);
  await assert.rejects(verify("another-session"));
  await assert.rejects(verify(session, `${proof.context}0`));
  const c = await verify(session);
  const id = await reserve(coupon.code, c);
  assert.equal(await gateway.authorizeClient(c, id), "pending");
  await sql`update gateways set mode='offline' where id=${g.id}`;
  assert.equal(await gateway.getSessionStatus(c), "pending");
  await sql`update gateways set mode='online' where id=${g.id}`;
  assert.equal(await gateway.getSessionStatus(c), "authorized");
  assert.equal(await gateway.getSessionStatus(c), "authorized");
  assert.equal((await sql`select id from network_sessions where redemption_id=${id}`).length, 1);
  const roam = await verify(
    session,
    (await gateway.issueSession(other.id, session, a.u.id, proof.device)).context,
  );
  assert.equal(await gateway.getSessionStatus(roam), "authorized");
  const changed = await verify(session, (await gateway.issueSession(other.id, session, a.u.id)).context);
  assert.equal(await gateway.getSessionStatus(changed), "denied");
  assert.equal(await gateway.authorizeClient({ ...c, expires: 0 }, id), "denied");
  await sql`update subscriptions set expires_at=now() where user_id=${a.u.id}`;
  assert.equal(await gateway.getSessionStatus(c), "denied");
});
test("simulated fair aggregate policy", () => {
  assert.deepEqual(fairShare(9, [10, 10]), [4.5, 4.5]);
  assert.deepEqual(fairShare(9, [10, 0]), [9, 0]);
  assert.deepEqual(fairShare(9, [2, 10]), [2, 7]);
});
for (const name of ["Daily", "Weekly", "Monthly"]) {
  test(`${name} permits only the purchased number of simulated clients`, async () => {
    const buyer = await account(),
      recipient = await account(),
      session = randomUUID();
    const [g] = await sql`select id from gateways where mode='online' and omada_ap_mac is null limit 1`;
    await reconcile(await intent(buyer, name));
    const codes = await purchased(buyer.u.id);
    const client = async (user: string) => {
      const proof = await gateway.issueSession(g.id, session, user);
      return gateway.verifyPortalSession(proof.context, session, user);
    };
    const excess = await client(buyer.u.id);
    const coupon = codes[0];
    const bound = [];
    let lastClaim = "";
    for (let index = 0; index < coupon.device_limit; index++) {
      const c = await client(index ? recipient.u.id : buyer.u.id);
      assert.ok(coupon.code);
      const id = await reserve(coupon.code, c);
      assert.equal(await gateway.authorizeClient(c, id), "authorized");
      assert.equal(await gateway.authorizeClient(excess, id), "denied");
      bound.push(c);
      lastClaim = id;
    }
    assert.ok(coupon.code);
    await assert.rejects(reserve(coupon.code, excess), /claimed/);
    await gateway.revokeClient(lastClaim);
    for (const c of bound) assert.equal(await gateway.getSessionStatus(c), "denied");
    assert.equal(await gateway.getSessionStatus(excess), "denied");
  });
}
