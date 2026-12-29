import test, { after } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { buildApp } from "../src/app.js";
import { checkout, reconcile } from "../src/billing.js";
import { plans, sql } from "../src/core.js";
import { account } from "./fixtures.js";

const app = buildApp();
after(async () => { await app.close(); await sql.end(); });

test("data requests show sent, accepted, and paid states to the requester", async () => {
  const requester = await account();
  const recipient = await account();
  const plan = (await plans()).find((p) => p.name === "Daily");
  assert.ok(plan);

  const created = await app.inject({
    method: "POST", url: "/request-data", headers: requester.headers,
    payload: { csrf: requester.csrf, planId: plan.id, email: recipient.u.normalized_email },
  });
  assert.equal(created.statusCode, 303);
  const location = String(created.headers.location);
  assert.match(location, /^\/request-data\?sent=/);
  const id = new URL(location, "http://localhost").searchParams.get("sent");
  assert.ok(id);

  const sent = await app.inject({ url: location, headers: requester.headers });
  assert.match(sent.body, /Request sent successfully/);
  assert.match(sent.body, /Awaiting response/);

  const inbox = await app.inject({ url: "/dashboard", headers: recipient.headers });
  assert.match(inbox.body, /requested Daily data/);
  const accepted = await app.inject({
    method: "POST", url: `/data-requests/${id}/accept`, headers: recipient.headers,
    payload: { csrf: recipient.csrf },
  });
  assert.equal(accepted.statusCode, 303);
  const tracking = await app.inject({ url: "/request-data", headers: requester.headers });
  assert.match(tracking.body, /Accepted · awaiting payment/);

  const target = await checkout(recipient.u, { kind: "topup", key: randomUUID(), amount: 70000, fee: 0 });
  const ref = target.split("/").pop();
  assert.ok(ref);
  await sql`update payments set mock_result='succeeded' where provider_reference=${ref}`;
  await reconcile(ref);
  const paid = await app.inject({
    method: "POST", url: `/data-requests/${id}/pay`, headers: recipient.headers,
    payload: { csrf: recipient.csrf, key: randomUUID(), method: "wallet" },
  });
  assert.equal(paid.statusCode, 303);
  const fulfilled = await app.inject({ url: "/request-data", headers: requester.headers });
  assert.match(fulfilled.body, /Paid · coupon issued/);
});

test("orders stay unavailable for marketplace shopping while account headers remain simple", async () => {
  const user = await account();
  const orders = await app.inject({ url: "/orders", headers: user.headers });
  assert.match(orders.body, /Orders are coming soon/);
  assert.doesNotMatch(orders.body, /All your unlimited data purchases/);
  const dashboard = await app.inject({ url: "/dashboard", headers: user.headers });
  assert.match(dashboard.body, /Marketplace[\s\S]*Order[\s\S]*Profile/);
  for (const url of ["/notifications", "/profile"]) {
    const response = await app.inject({ url, headers: user.headers });
    const header = response.body.match(/<header class="page-heading">[\s\S]*?<\/header>/)?.[0];
    assert.ok(header);
    assert.doesNotMatch(header, /class="eyebrow"/);
  }
});
