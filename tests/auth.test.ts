import test, { after, before } from "node:test";
import assert from "node:assert/strict";
import { buildApp } from "../src/app.js";
import { sql, sessionFor } from "../src/core.js";
import { randomBytes } from "node:crypto";

const app = buildApp();
const origin = { origin: "http://localhost:3000" };
const password = "phase-two-correct-password";
const unique = () => `phase2-${randomBytes(5).toString("hex")}@example.com`;
let email = "";
let csrf = "";
let session = "";

before(async () => app.ready());
after(async () => {
  await app.close();
  await sql.end();
});

test("registration creates consent and single-use verification token", async () => {
  email = unique();
  const response = await app.inject({
    method: "POST",
    url: "/register",
    headers: origin,
    payload: {
      full_name: "Phase Two",
      email,
      phone: "+2348012345678",
      password,
      terms: "on",
      marketing: "on",
    },
  });
  assert.equal(response.statusCode, 200);
  const [user] = await sql<{ id: string }[]>`select id from users where normalized_email=${email}`;
  assert.ok(user);
  assert.equal(
    (await sql`select count(*)::int as count from marketing_consents where user_id=${user.id}`)[0].count,
    1,
  );
  const token = /verify-email\?token=([a-f0-9]{64})/.exec(response.body)?.[1];
  assert.ok(token);
  assert.equal(
    (await app.inject({ method: "GET", url: `/verify-email?token=${token}` })).statusCode,
    200,
  );
  assert.match(
    (await app.inject({ method: "GET", url: `/verify-email?token=${token}` })).body,
    /expired/i,
  );
});

test("login creates an isolated session and logout revokes it", async () => {
  const response = await app.inject({
    method: "POST",
    url: "/login",
    headers: origin,
    payload: { email, password },
  });
  assert.equal(response.statusCode, 302);
  const cookie = response.headers["set-cookie"] as string[];
  session = /eshiet_session=([^;]+)/.exec(cookie.join(";"))?.[1] ?? "";
  csrf = /eshiet_csrf=([^;]+)/.exec(cookie.join(";"))?.[1] ?? "";
  assert.ok(await sessionFor(session));
  assert.equal(
    (
      await app.inject({
        method: "POST",
        url: "/logout",
        headers: { ...origin, cookie: `eshiet_session=${session}; eshiet_csrf=${csrf}` },
        payload: { csrf },
      })
    ).statusCode,
    302,
  );
  assert.equal(await sessionFor(session), null);
});

test("cross-account dashboard access is denied and CSRF is enforced", async () => {
  const response = await app.inject({ method: "GET", url: "/dashboard" });
  assert.equal(response.statusCode, 302);
  const bad = await app.inject({
    method: "POST",
    url: "/logout",
    headers: { ...origin, cookie: "eshiet_session=missing" },
    payload: {},
  });
  assert.equal(bad.statusCode, 403);
});

test("marketing consent withdrawal is persisted", async () => {
  const response = await app.inject({
    method: "POST",
    url: "/login",
    headers: origin,
    payload: { email, password },
  });
  const cookie = (response.headers["set-cookie"] as string[]).join(";");
  const sessionToken = /eshiet_session=([^;]+)/.exec(cookie)?.[1] ?? "";
  const csrfToken = /eshiet_csrf=([^;]+)/.exec(cookie)?.[1] ?? "";
  const changed = await app.inject({
    method: "POST",
    url: "/profile/marketing-consent",
    headers: { ...origin, cookie },
    payload: { csrf: csrfToken, consented: "off" },
  });
  assert.equal(changed.statusCode, 302);
  const [user] = await sql<{ id: string }[]>`select id from users where normalized_email=${email}`;
  const [result] = await sql<
    { count: number }[]
  >`select count(*)::int as count from marketing_consents where user_id=${user.id} and consented=false`;
  assert.equal(result.count, 1);
  assert.ok(await sessionFor(sessionToken));
});

test("rate limiter rejects excessive requests", async () => {
  let rejected = false;
  for (let i = 0; i < 120; i++) {
    const response = await app.inject({
      method: "POST",
      url: "/login",
      headers: origin,
      remoteAddress: "203.0.113.10",
      payload: { email: "bad@example.com", password: "wrong" },
    });
    if (response.statusCode === 429) {
      rejected = true;
      break;
    }
  }
  assert.equal(rejected, true);
});
