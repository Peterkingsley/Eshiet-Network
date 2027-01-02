import test, { after } from "node:test";
import assert from "node:assert/strict";
import { buildApp } from "../src/app.js";
import { sql, config } from "../src/core.js";
import { promoActive, promoStart, promoEnd } from "../src/new-year-promo.js";
import { account } from "./fixtures.js";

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
  return { response, cookie };
}

test("promo window contains exactly four WAT calendar days", () => {
  assert.equal(promoEnd - promoStart, 4 * 24 * 60 * 60 * 1000);
  assert.equal(promoActive(promoStart - 1), false);
  assert.equal(promoActive(promoStart), true);
  assert.equal(promoActive(promoEnd - 1), true);
  assert.equal(promoActive(promoEnd), false);
});

test("hotspot free access requires verified account and bound device, expires globally, never charges", async (t) => {
  const now = t.mock.method(Date, "now", () => promoStart + 60_000);
  const user = await account();
  const other = await account();
  const { response, cookie } = await enter("AA:BB:CC:DD:01:01");
  assert.match(response.body, /Happy New Year/);
  assert.match(response.body, /Claim free access/);
  assert.match(response.body, /\/login\?next=omada/);
  assert.match(response.body, /Buy an Eshiet Unlimited Bundle/);
  assert.match(response.body, /Enter your access code/);
  const login = await app.inject({ url: "/login?next=omada" });
  assert.match(login.body, /\/register\?next=omada/);
  const headers = { ...user.headers, cookie: `${user.headers.cookie}; ${cookie}` };
  const loggedIn = await app.inject({ url: "/omada/connect", headers });
  assert.match(loggedIn.body, /action="\/omada\/free-claim"/);
  const wrongOrigin = await app.inject({
    method: "POST",
    url: "/omada/free-claim",
    headers: { ...headers, origin: "https://unknown.example" },
    payload: { csrf: user.csrf },
  });
  assert.equal(wrongOrigin.statusCode, 403);
  const noUser = await app.inject({
    method: "POST",
    url: "/omada/free-claim",
    headers: { origin: config.ORIGIN, cookie },
  });
  assert.equal(noUser.statusCode, 401);
  const badToken = await app.inject({
    method: "POST",
    url: "/omada/free-claim",
    headers,
    payload: { csrf: "bad" },
  });
  assert.equal(badToken.statusCode, 403);
  const noContext = await app.inject({
    method: "POST",
    url: "/omada/free-claim",
    headers: user.headers,
    payload: { csrf: user.csrf },
  });
  assert.equal(noContext.statusCode, 403);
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
  const claim = () =>
    app.inject({ method: "POST", url: "/omada/free-claim", headers, payload: { csrf: user.csrf } });
  try {
    const pending = await claim();
    assert.match(pending.body, /Activation pending/);
    assert.equal(
      (await sql`select authorized_at from new_year_promo_claims where user_id=${user.u.id}`)[0]
        .authorized_at,
      null,
    );
    fail = false;
    const result = await claim();
    assert.equal(result.statusCode, 200);
    assert.match(result.body, /You’re connected!/);
    assert.equal(calls[1].clientMac, "AA:BB:CC:DD:01:01");
    assert.equal(calls[1].time, (promoEnd - Date.now()) * 1000);
    const [row] =
      await sql`select expires_at,authorized_at from new_year_promo_claims where user_id=${user.u.id}`;
    assert.equal(row.expires_at.getTime(), promoEnd);
    assert.ok(row.authorized_at);
    assert.equal((await sql`select id from orders where user_id=${user.u.id}`).length, 0);
    assert.equal((await sql`select id from wallets where user_id=${user.u.id}`).length, 0);
    const second = await enter("AA:BB:CC:DD:01:02");
    const secondClaim = await app.inject({
      method: "POST",
      url: "/omada/free-claim",
      headers: { ...user.headers, cookie: `${user.headers.cookie}; ${second.cookie}` },
      payload: { csrf: user.csrf },
    });
    assert.equal(secondClaim.statusCode, 409);
    const sameDevice = await app.inject({
      method: "POST",
      url: "/omada/free-claim",
      headers: { ...other.headers, cookie: `${other.headers.cookie}; ${cookie}` },
      payload: { csrf: other.csrf },
    });
    assert.equal(sameDevice.statusCode, 409);
    assert.equal(calls.length, 2);

    now.mock.mockImplementation(() => promoStart + 120_000);
    const reconnect = await claim();
    assert.match(reconnect.body, /You’re connected!/);
    assert.equal(calls[2].time, (promoEnd - Date.now()) * 1000);
    assert.equal(
      (await sql`select user_id from new_year_promo_claims where user_id=${user.u.id}`).length,
      1,
    );

    now.mock.mockImplementation(() => promoEnd);
    const expired = await enter("AA:BB:CC:DD:01:03");
    assert.doesNotMatch(expired.response.body, /Claim free access/);
    assert.match(expired.response.body, /Buy an Eshiet Unlimited Bundle/);
    assert.equal((await claim()).statusCode, 409);
    assert.equal(calls.length, 3);
  } finally {
    globalThis.fetch = original;
  }
});

test("new accounts return to the hotspot and version 6 receives remaining time and rate limits", async (t) => {
  t.mock.method(Date, "now", () => promoEnd - 60_000);
  const { cookie } = await enter("AA:BB:CC:DD:01:04", true);
  const origin = config.ORIGIN;
  const email = `newyear-${Date.now()}@example.test`;
  const password = "local-unique-test-password";
  const registration = await app.inject({
    method: "POST",
    url: "/register?next=omada",
    headers: { origin, cookie },
    payload: { full_name: "Promo Test", email, phone: "+2348000000001", password, terms: "on" },
  });
  assert.equal(registration.statusCode, 200);
  const link = registration.body
    .match(/href="(\/verify-email\?token=[^"]+)"/)?.[1]
    ?.replaceAll("&amp;", "&");
  assert.ok(link);
  assert.match(link, /next=omada/);
  const verified = await app.inject({ url: link, headers: { cookie } });
  assert.match(verified.body, /\/login\?next=omada/);
  const login = await app.inject({
    method: "POST",
    url: "/login?next=omada",
    headers: { origin, cookie },
    payload: { email, password },
  });
  assert.equal(login.headers.location, "/omada/connect");
  const authCookies = (
    Array.isArray(login.headers["set-cookie"])
      ? login.headers["set-cookie"]
      : [String(login.headers["set-cookie"])]
  )
    .map((value) => value.split(";", 1)[0])
    .filter((value) => /^eshiet_(session|csrf)=/.test(value));
  const csrf = authCookies.find((value) => value.startsWith("eshiet_csrf="))?.split("=")[1];
  assert.ok(csrf);
  const headers = { origin, cookie: [cookie, ...authCookies].join("; ") };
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
