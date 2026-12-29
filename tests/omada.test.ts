import test, { after } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { buildApp } from "../src/app.js";
import { checkout, reconcile } from "../src/billing.js";
import { purchased } from "../src/coupons.js";
import { plans, sql } from "../src/core.js";
import { account } from "./fixtures.js";

const app = buildApp();
after(async () => { await app.close(); await sql.end(); });

test("Omada redirects to Eshiet and grants only the purchased device", async () => {
  const a = await account();
  const topup = await checkout(a.u, { kind: "topup", key: randomUUID(), amount: 70000, fee: 0 });
  const ref = topup.split("/").pop();
  assert.ok(ref);
  await sql`update payments set mock_result='succeeded' where provider_reference=${ref}`;
  await reconcile(ref);
  const plan = (await plans()).find((p) => p.name === "Daily");
  assert.ok(plan);
  const order = await app.inject({ method: "POST", url: "/orders/wallet", headers: a.headers,
    payload: { csrf: a.csrf, key: randomUUID(), planId: plan.id, version: plan.version } });
  assert.equal(order.statusCode, 303);
  const [coupon] = await purchased(a.u.id);
  assert.ok(coupon.code);

  const arrival = (mac: string, t = String(Date.now())) => `/omada/connect?${new URLSearchParams({
    clientMac: mac, apMac: "10:5A:95:52:0E:52", ssidName: "Eshiet Network",
    radioId: "0", site: "Ecosystem One", t,
  })}`;
  for (const t of [String(Math.floor(Date.now() / 1000)), String(Date.now() * 1000)]) {
    const redirect = await app.inject({ url: arrival("AA:BB:CC:DD:EE:03", t), headers: a.headers });
    assert.equal(redirect.statusCode, 303);
  }
  const first = await app.inject({ url: arrival("AA:BB:CC:DD:EE:01"), headers: a.headers });
  assert.equal(first.statusCode, 303);
  const contextCookie = String(first.headers["set-cookie"]).split(";", 1)[0];
  assert.match(contextCookie, /^omada_portal=/);
  const claimHeaders = { ...a.headers, cookie: `${a.headers.cookie}; ${contextCookie}` };
  const originalFetch = globalThis.fetch;
  const controllerCalls: { path: string; body: Record<string, unknown> }[] = [];
  globalThis.fetch = async (input, init) => {
    const path = String(input);
    const body = JSON.parse(String(init?.body)) as Record<string, unknown>;
    controllerCalls.push({ path, body });
    return new Response(JSON.stringify(path.endsWith("/login")
      ? { errorCode: 0, result: { token: "csrf-test" } }
      : { errorCode: 0 }), { status: 200,
        headers: path.endsWith("/login") ? { "set-cookie": "TPOMADA_SESSIONID=test-session; Path=/; Secure" } : {} });
  };
  try {
    const claim = await app.inject({ method: "POST", url: "/omada/claim", headers: claimHeaders,
      payload: { csrf: a.csrf, code: coupon.code } });
    assert.equal(claim.statusCode, 200);
    assert.match(claim.body, /You’re connected/);
    assert.equal(controllerCalls.length, 2);
    assert.match(controllerCalls[1].path, /\/extPortal\/auth$/);
    assert.equal(controllerCalls[1].body.clientMac, "AA:BB:CC:DD:EE:01");
    assert.equal(controllerCalls[1].body.ssidName, "Eshiet Network");
    assert.equal(controllerCalls[1].body.site, "Ecosystem One");
    const [redemption] = await sql`select state from coupon_redemptions where coupon_id=${coupon.id}`;
    assert.equal(redemption.state, "authorized");
    assert.equal((await sql`select id from network_sessions where coupon_id=${coupon.id}`).length, 1);
    const portal = await app.inject({ url: "/portal", headers: claimHeaders });
    assert.equal(portal.headers.location, "/omada/connect");

    const second = await app.inject({ url: arrival("AA:BB:CC:DD:EE:02"), headers: a.headers });
    const secondCookie = String(second.headers["set-cookie"]).split(";", 1)[0];
    const rejected = await app.inject({ method: "POST", url: "/omada/claim",
      headers: { ...a.headers, cookie: `${a.headers.cookie}; ${secondCookie}` },
      payload: { csrf: a.csrf, code: coupon.code } });
    assert.equal(rejected.statusCode, 409);
    assert.equal(controllerCalls.length, 2);
  } finally {
    globalThis.fetch = originalFetch;
  }
});
