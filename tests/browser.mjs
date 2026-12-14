import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { chromium } from "playwright";
import AxeBuilder from "@axe-core/playwright";
import { buildApp } from "../src/app.tsx";
import { config, sql } from "../src/core.ts";
const browser = await chromium.launch({
  executablePath:
    process.env.CHROMIUM_PATH || (existsSync("/usr/bin/chromium") ? "/usr/bin/chromium" : undefined),
});
const app = buildApp();
const origin = await app.listen({ host: "127.0.0.1", port: 0 });
config.ORIGIN = origin;
const issues = [];
const context = await browser.newContext({ viewport: { width: 390, height: 844 }, bypassCSP: false });
const p = await context.newPage();
p.setDefaultTimeout(12000);
p.on("response", (r) => {
  if (r.status() >= 400) issues.push([new URL(r.url()).pathname, r.status()]);
  if (r.request().resourceType() === "document") console.log(r.status(), new URL(r.url()).pathname);
});
p.on("pageerror", (e) => issues.push(e.message));
const go = async (path) => {
  const r = await p.goto(origin + path);
  assert.equal(r.status(), 200, path);
};
const click = async (name) => p.getByRole("button", { name, exact: true }).first().click();
const audit = async (path) => {
  await go(path);
  assert.equal(
    await p.evaluate(() => [...document.styleSheets].filter((s) => s.href?.includes("/assets/")).length),
    2,
    path,
  );
  const result = await new AxeBuilder({ page: p })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
    .analyze();
  for (const v of result.violations)
    issues.push([path, v.id, v.nodes.slice(0, 4).map((n) => [n.target, n.failureSummary])]);
  for (const width of [320, 390, 768, 1440]) {
    await p.setViewportSize({ width, height: 844 });
    if (await p.evaluate(() => document.documentElement.scrollWidth > innerWidth))
      issues.push([path, width, "overflow"]);
    if (width === 390 && process.env.CAPTURE)
      await p.screenshot({ path: `test-results/${path.slice(1) || "home"}.png` });
  }
  await p.setViewportSize({ width: 390, height: 844 });
  console.log("Checked", path);
};
try {
  const durations = [];
  await Promise.all(
    Array.from({ length: 8 }, async () => {
      for (let i = 0; i < 8; i++) {
        const start = performance.now();
        const response = await fetch(`${origin}/api/v1/plans`);
        assert.equal(response.status, 200);
        assert.equal((await response.json()).length, 3);
        durations.push(performance.now() - start);
      }
    }),
  );
  console.log(
    "64 catalogue requests, 8 clients, p95 ms",
    Math.ceil(durations.sort((a, b) => a - b)[60]),
  );
  await audit("/");
  await go("/login");
  await p.locator("[name=email]").fill("customer@example.test");
  await p.locator("[name=password]").fill(config.DEMO_PASSWORD);
  await p.locator("button").click();
  await p.waitForURL("**/dashboard");
  await audit("/dashboard");
  await audit("/wallet");
  await p.locator("[name=amount]").fill("3500");
  await click("Review funding");
  await click("Simulate success");
  await p.waitForURL("**/wallet");
  await audit("/buy");
  await p.getByRole("button", { name: "Pay with wallet" }).nth(1).click();
  await p.waitForURL("**/dashboard#coupons");
  const codes = await p.locator("code").allTextContents();
  assert.equal(codes.length, 2);
  await go("/portal");
  await click("Connect to demo site");
  await audit("/portal");
  await p.locator("[name=code]").fill(codes[0]);
  await click("Claim coupon");
  await p.getByText("Simulated access authorized").waitFor();
  await go("/portal");
  await click("Reconnect or retry activation");
  await p.getByText("Simulated access authorized").waitFor();
  await audit("/profile");
  await click("Log out");
  await go("/login");
  await p.locator("[name=email]").fill("friend@example.test");
  await p.locator("[name=password]").fill(config.DEMO_PASSWORD);
  await p.locator("button").click();
  await p.waitForURL("**/dashboard");
  assert.equal(await p.locator("code").count(), 0);
  await go("/buy");
  await click("Pay with Kora");
  await click("Simulate success");
  await p.waitForURL("**/dashboard#coupons");
  assert.equal(await p.locator("code").count(), 1);
  await go("/profile");
  await click("Log out");
  await go("/login");
  await p.locator("[name=email]").fill("admin@example.test");
  await p.locator("[name=password]").fill(config.DEMO_PASSWORD);
  await p.locator("button").click();
  await p.waitForURL("**/dashboard");
  await audit("/admin");
  await p.locator("summary").filter({ hasText: "Active subscriptions" }).click();
  await p.locator("[name=ids]").first().check();
  const grant = p.locator('form[action="/admin/preview"]');
  await grant.locator("[name=days]").fill("7");
  await grant.locator("[name=reason]").fill("Demo extension");
  await click("Preview grant");
  await click("Confirm grant");
  await p.getByText("Time applied").waitFor();
  console.log("Wallet, direct purchase, portal, reconnect and admin grant passed");
  assert.deepEqual(issues, []);
} finally {
  await browser.close();
  await app.close();
  await sql.end();
}
