import test, { after } from "node:test";
import assert from "node:assert/strict";
import { buildApp } from "../src/app.js";
import { sql, config, sign } from "../src/core.js";
import { promoActive, promoStart, promoEnd } from "../src/new-year-promo.js";
import { account, intent } from "./fixtures.js";
import { reconcile } from "../src/billing.js";
import { purchased } from "../src/coupons.js";

const app = buildApp();
after(async () => {
  await app.close();
  await sql.end();
});

function arrival(mac: string, ip = false) {
  return `/omada/connect?${new URLSearchParams({
    clientMac: mac,
    apMac: "10:5A:95:52:0E:52",
    ssidName: "Eshiet Network",
    radioId: "0",
    site: "Ecosystem One",
    t: String(Date.now()),
    ...(ip ? { clientIp: "192.168.0.100" } : {}),
  })}`;
}
async function enter(mac: string, ip = false) {
  const response = await app.inject({ url: arrival(mac, ip) });
  assert.equal(response.statusCode, 200);
  const cookie = String(response.headers["set-cookie"]).split(";", 1)[0];
  assert.match(cookie, /^omada_portal=/);
  const csrf = response.body.match(/name="csrf" value="([^"]+)"/)?.[1];
  return { response, cookie, csrf };
}

test("promo window contains exactly four WAT calendar days", () => {
  assert.equal(promoEnd - promoStart, 4 * 24 * 60 * 60 * 1000);
  assert.equal(promoActive(promoStart - 1), false);
  assert.equal(promoActive(promoStart), true);
  assert.equal(promoActive(promoEnd - 1), true);
  assert.equal(promoActive(promoEnd), false);
});

test("one-tap guest access requires portal context, never charges, and expires globally", async (t) => {
  const now = t.mock.method(Date, "now", () => promoStart + 60_000);
  const { response, cookie, csrf } = await enter("AA:BB:CC:DD:01:01");
  assert.match(response.body, /Happy New Year/);
  assert.match(response.body, /Claim free access/);
  assert.match(response.body, /action="\/omada\/free-claim"/);
  assert.doesNotMatch(response.body, /\/login\?next=omada/);
  assert.match(response.body, /Buy an Eshiet Unlimited Bundle/);
  assert.match(response.body, /Enter your access code/);
  assert.ok(csrf);
  const headers = { origin: config.ORIGIN, cookie };
  const post = (h = headers, token = csrf) =>
    app.inject({ method: "POST", url: "/omada/free-claim", headers: h, payload: { csrf: token } });
  assert.equal((await post({ ...headers, origin: "https://unknown.example" })).statusCode, 403);
  assert.equal((await post(headers, "bad")).statusCode, 403);
  assert.equal((await post({ origin: config.ORIGIN, cookie: "" })).statusCode, 403);
  const second = await enter("AA:BB:CC:DD:01:02");
  assert.equal((await post({ ...headers, cookie: second.cookie })).statusCode, 403);
  const counts = async () => (await sql`select
    (select count(*) from users) as users,
    (select count(*) from orders) as orders,
    (select count(*) from wallets) as wallets,
    (select count(*) from coupons) as coupons`)[0];
  const before = await counts();
  const identity = sign("omada-device:AA:BB:CC:DD:01:01", config.GATEWAY_KEY);
  const claims = () => sql`select c.* from new_year_promo_claims c join devices d on d.id=c.device_id
    where d.identity_hash=${identity}`;
  const calls: Record<string, unknown>[] = [];
  let fail = true;
  const original = globalThis.fetch;
  globalThis.fetch = async (input, init) => {
    if (String(input).endsWith("/login"))
      return new Response(JSON.stringify({ errorCode: 0, result: { token: "token" } }), {
        headers: { "set-cookie": "TPOMADA_SESSIONID=test; Path=/; Secure" },
      });
    calls.push(JSON.parse(String(init?.body)));
    return new Response(JSON.stringify({ errorCode: fail ? 1 : 0 }));
  };
  try {
    const pending = await post();
    assert.match(pending.body, /Activation pending/);
    assert.equal((await claims())[0].authorized_at, null);
    fail = false;
    const result = await post();
    assert.equal(result.statusCode, 200);
    assert.match(result.body, /You’re connected!/);
    assert.equal(calls[1].clientMac, "AA:BB:CC:DD:01:01");
    assert.equal(calls[1].time, (promoEnd - Date.now()) * 1000);
    const [row] = await claims();
    assert.equal(row.user_id, null);
    assert.equal(row.expires_at.getTime(), promoEnd);
    assert.ok(row.authorized_at);

    now.mock.mockImplementation(() => promoStart + 120_000);
    assert.match((await post()).body, /You’re connected!/);
    assert.equal(calls[2].time, (promoEnd - Date.now()) * 1000);
    assert.equal((await claims()).length, 1);
    assert.match((await post({ ...headers, cookie: second.cookie }, second.csrf)).body, /You’re connected!/);
    assert.deepEqual(await counts(), before);

    // Existing account-linked claims are not lost or replaced by guest reclaims.
    const legacy = await account();
    await sql`update new_year_promo_claims set user_id=${legacy.u.id} where device_id=${row.device_id}`;
    assert.match((await post()).body, /You’re connected!/);
    assert.equal((await claims())[0].user_id, legacy.u.id);
    assert.equal((await claims())[0].expires_at.getTime(), promoEnd);

    now.mock.mockImplementation(() => promoEnd);
    const expired = await enter("AA:BB:CC:DD:01:03");
    assert.doesNotMatch(expired.response.body, /Claim free access/);
    assert.match(expired.response.body, /Buy an Eshiet Unlimited Bundle/);
    assert.equal((await post()).statusCode, 409);
    assert.equal(calls.length, 5);
  } finally {
    globalThis.fetch = original;
  }
});

test("guest activation in version 6 receives remaining time and rate limits", async (t) => {
  t.mock.method(Date, "now", () => promoEnd - 60_000);
  const { cookie, csrf } = await enter("AA:BB:CC:DD:01:04", true);
  assert.ok(csrf);
  const headers = { origin: config.ORIGIN, cookie };
  const calls: Record<string, unknown>[] = [];
  const original = globalThis.fetch;
  globalThis.fetch = async (input, init) => {
    if (String(input).endsWith("/login"))
      return new Response(JSON.stringify({ errorCode: 0, result: { token: "token" } }), {
        headers: { "set-cookie": "TPOMADA_SESSIONID=test; Path=/; Secure" },
      });
    calls.push(JSON.parse(String(init?.body)));
    return new Response(JSON.stringify({ errorCode: 0 }));
  };
  try {
    const result = await app.inject({
      method: "POST",
      url: "/omada/free-claim",
      headers,
      payload: { csrf },
    });
    assert.match(result.body, /You’re connected!/);
    assert.equal(calls[0].clientIp, "192.168.0.100");
    assert.equal(calls[0].time, 60_000);
    assert.equal(calls[0].downloadRateLimitKbps, 9000);
    assert.equal(calls[0].uploadRateLimitKbps, 9000);
  } finally {
    globalThis.fetch = original;
  }
});

test("free guest activation preserves a longer paid access entitlement", async (t) => {
  t.mock.method(Date, "now", () => promoStart + 180_000);
  const a = await account();
  const reference = await intent(a, "Monthly");
  await reconcile(reference);
  const [coupon] = await purchased(a.u.id);
  assert.ok(coupon.code);
  const { cookie, csrf } = await enter("AA:BB:CC:DD:01:05");
  assert.ok(csrf);
  const headers = { origin: config.ORIGIN, cookie };
  const calls: Record<string, unknown>[] = [];
  const original = globalThis.fetch;
  globalThis.fetch = async (input, init) => {
    if (String(input).endsWith("/login"))
      return new Response(JSON.stringify({ errorCode: 0, result: { token: "token" } }), {
        headers: { "set-cookie": "TPOMADA_SESSIONID=test; Path=/; Secure" },
      });
    calls.push(JSON.parse(String(init?.body)));
    return new Response(JSON.stringify({ errorCode: 0 }));
  };
  try {
    const paid = await app.inject({
      method: "POST", url: "/omada/claim", headers, payload: { code: coupon.code },
    });
    assert.match(paid.body, /You’re connected/);
    const [before] = await sql`select id,device_id,expires_at from coupon_device_status where coupon_id=${coupon.id}`;
    assert.ok(before.expires_at.getTime() > promoEnd);
    const free = await app.inject({
      method: "POST", url: "/omada/free-claim", headers, payload: { csrf },
    });
    assert.match(free.body, /Your existing data bundle is active/);
    const [after] = await sql`select id,device_id,expires_at from coupon_device_status where coupon_id=${coupon.id}`;
    assert.deepEqual(after, before);
    assert.equal(calls[1].time, calls[0].time);
    assert.equal((await sql`select 1 from new_year_promo_claims where device_id=${before.device_id}`).length, 0);
  } finally {
    globalThis.fetch = original;
  }
});
