import assert from "node:assert/strict";
import test from "node:test";
import { logOutboundIp } from "../src/outbound-ip.js";

test("outbound probe sends no credentials and calculates the containing /28", async (t) => {
  const messages: string[] = [];
  t.mock.method(console, "info", (message: string) => messages.push(message));
  t.mock.method(globalThis, "fetch", async (url: string, options: RequestInit) => {
    assert.equal(url, "https://api.ipify.org");
    assert.equal(options.headers, undefined);
    assert.equal(options.body, undefined);
    assert.equal(options.redirect, "error");
    return new Response("74.220.56.31\n");
  });
  await logOutboundIp();
  assert.equal(messages.length, 1);
  assert.match(messages[0], /74\.220\.56\.16\/28/);
  assert.match(messages[0], /Kora route may differ/);
});

test("outbound probe rejects invalid responses without logging response content", async (t) => {
  const warnings: string[] = [];
  t.mock.method(console, "warn", (message: string) => warnings.push(message));
  t.mock.method(globalThis, "fetch", async () => new Response("untrusted response"));
  await logOutboundIp();
  assert.equal(warnings.length, 1);
  assert.doesNotMatch(warnings[0], /untrusted response/);
});

test("outbound probe failure does not interrupt the server", async (t) => {
  t.mock.method(console, "warn", () => {});
  t.mock.method(globalThis, "fetch", async () => {
    throw Error("network unavailable");
  });
  await assert.doesNotReject(logOutboundIp());
});
