import test, { after } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";

// Exercise the live route selection using only the isolated local test database.
assert.equal(process.env.APP_MODE, "local");
assert.equal(process.env.PAYMENT_PROVIDER, "mock");
assert.ok(["127.0.0.1", "localhost", "[::1]"].includes(new URL(process.env.DATABASE_URL ?? "").hostname));
process.env.APP_MODE = "staging";
process.env.ORIGIN = "https://eshiet.example.test";
const { buildApp } = await import("../src/app.js");
const { sql, createSession, sessionFor, plans, config } = await import("../src/core.js");
const { checkout, reconcile } = await import("../src/billing.js");
const { purchased } = await import("../src/coupons.js");

const app = buildApp();
after(async () => { await app.close(); await sql.end(); });

test("purchased coupon links use real network instructions and block all simulator claims in production", async () => {
  const [row] = await sql`insert into users(full_name,normalized_email,phone_e164,password_hash,email_verified_at,role)
    values('Portal Test',${`${randomUUID()}@example.test`},'+2348000000000','disabled',now(),'customer') returning id`;
  const auth = await createSession(row.id);
  const user = await sessionFor(auth.sessionToken);
  assert.ok(user);
  const headers = { origin: config.ORIGIN, cookie: `eshiet_session=${auth.sessionToken}; eshiet_csrf=${auth.csrfToken}` };
  const topup = await checkout(user, { kind: "topup", key: randomUUID(), amount: 70000, fee: 0 });
  const ref = topup.split("/").pop();
  assert.ok(ref);
  await sql`update payments set mock_result='succeeded' where provider_reference=${ref}`;
  await reconcile(ref);
  const plan = (await plans()).find(p => p.name === "Daily");
  assert.ok(plan);
  const order = await app.inject({ method: "POST", url: "/orders/wallet", headers,
    payload: { csrf: auth.csrfToken, key: randomUUID(), planId: plan.id, version: plan.version } });
  assert.equal(order.statusCode, 303);
  assert.ok(order.headers.location);
  const details = await app.inject({ url: order.headers.location, headers });
  assert.equal(details.statusCode, 200);
  assert.match(details.body, /href="\/connect">Claim coupon/);
  assert.doesNotMatch(details.body, /href="\/portal"/);
  assert.doesNotMatch(details.body, /wi[-‐‑– ]fi/i);
  const [coupon] = await purchased(user.id);
  assert.equal(coupon.devices_used, 0);

  const oldLink = await app.inject({ url: "/portal", headers });
  assert.equal(oldLink.headers.location, "/connect");
  const legacy = await app.inject({ url: "/wifi", headers });
  assert.equal(legacy.headers.location, "/connect");
  const instructions = await app.inject({ url: "/connect", headers });
  assert.equal(instructions.statusCode, 200);
  assert.match(instructions.body, /wireless network settings/);
  assert.doesNotMatch(instructions.body, /simulator|Connect to demo site|wi[-‐‑– ]fi/i);
  for (const route of ["connect", "preview", "redeem", "reconnect"]) {
    const blocked = await app.inject({ method: "POST", url: `/portal/${route}`, headers,
      payload: { csrf: auth.csrfToken, code: coupon.code ?? "" } });
    assert.equal(blocked.statusCode, 303);
    assert.equal(blocked.headers.location, "/connect");
  }
  assert.equal((await purchased(user.id))[0].devices_used, 0);
  const expired = await app.inject({ url: "/omada/connect", headers: { ...headers, cookie: `${headers.cookie}; omada_portal=invalid` } });
  assert.equal(expired.headers.location, "/connect");
  assert.equal((await app.inject({ url: "/connect", headers: { ...headers, cookie: `${headers.cookie}; omada_portal=invalid` } })).statusCode, 200);
  const arrival = await app.inject({ url: `/omada/connect?${new URLSearchParams({
    clientMac: "02:00:00:00:00:11", apMac: "10:5A:95:52:0E:52", ssidName: "Eshiet Network",
    radioId: "0", site: "Ecosystem One", t: String(Date.now()),
  })}`, headers });
  assert.equal(arrival.statusCode, 200);
  const context = String(arrival.headers["set-cookie"]).split(";", 1)[0];
  const connectedHeaders = { ...headers, cookie: `${headers.cookie}; ${context}` };
  const continueClaim = await app.inject({ url: "/connect", headers: connectedHeaders });
  assert.equal(continueClaim.headers.location, "/omada/connect");
  const portal = await app.inject({ url: "/omada/connect", headers: connectedHeaders });
  assert.equal(portal.statusCode, 200);
  assert.match(portal.body, /action="\/omada\/claim"/);
  assert.doesNotMatch(portal.body, /simulator|Connect to demo site|wi[-‐‑– ]fi/i);
  assert.match(portal.body, /Buy an Eshiet Unlimited Bundle/);
  assert.equal((await purchased(user.id))[0].devices_used, 0);

  for (const url of ["/", "/help", "/support", "/dashboard", "/buy", `/buy/confirm?planId=${plan.id}`, "/devices", "/subscriptions", "/orders", "/terms"]) {
    const response = await app.inject({ url, headers });
    assert.equal(response.statusCode, 200, url);
    assert.doesNotMatch(response.body, /wi[-‐‑– ]fi/i, url);
  }
  const landing = await app.inject({ url: "/" });
  assert.match(landing.body, /Eshiet Unlimited Bundles/);
  assert.match(landing.body, /Unlimited data/);
  assert.match(landing.body, /within Eshiet Network coverage/);
});
