import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { chromium } from "playwright";
import AxeBuilder from "@axe-core/playwright";
import { buildApp } from "../src/app.tsx";
import { allowedOrigins, config, sql } from "../src/core.ts";
const browser = await chromium.launch({
  executablePath:
    process.env.CHROMIUM_PATH || (existsSync("/usr/bin/chromium") ? "/usr/bin/chromium" : undefined),
});
const app = buildApp();
app.addHook("onError", async (req, _res, error) => console.error(req.routeOptions.url, error.message));
const origin = await app.listen({ host: "127.0.0.1", port: 0 });
config.ORIGIN = origin;
allowedOrigins.add(origin);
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
    path === "/" ? 4 : 3,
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
    const gradients = await p.evaluate(() =>
      [...document.querySelectorAll("*")].some((element) =>
        /gradient\(/.test(getComputedStyle(element).backgroundImage),
      ),
    );
    if (gradients) issues.push([path, width, "gradient"]);
    if (
      width === 1440 &&
      process.env.CAPTURE &&
      ["/dashboard", "/history", "/buy", "/admin"].includes(path)
    )
      await p.screenshot({ path: `test-results/${path.slice(1)}-desktop.png` });
    if (width === 390 && process.env.CAPTURE)
      await p.screenshot({
        path: `test-results/${path.slice(1).replaceAll("/", "-").split("?")[0] || "home"}.png`,
      });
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
  for (const name of [
    "Unlimited Data Plans",
    "Simple Device Coupons",
    "Your Connected Devices",
    "Your Eshiet Wallet",
  ]) {
    const tab = p.getByRole("tab", { name, exact: true });
    await tab.click();
    assert.equal(await tab.getAttribute("aria-selected"), "true");
    assert.equal(await p.getByRole("tabpanel").count(), 1);
  }
  await p.getByRole("tab", { name: "Your Eshiet Wallet", exact: true }).press("ArrowRight");
  assert.equal(
    await p
      .getByRole("tab", { name: "Unlimited Data Plans", exact: true })
      .getAttribute("aria-selected"),
    "true",
  );
  await p.getByRole("tab", { name: "Your Eshiet Wallet", exact: true }).click();
  if (process.env.CAPTURE)
    for (const width of [736, 1440, 390]) {
      await p.setViewportSize({ width, height: 1308 });
      await p.evaluate(() => document.fonts.ready);
      if (width === 736) {
        const landmarks = await p.evaluate(() => {
          const box = (selector) => {
            const rect = document.querySelector(selector).getBoundingClientRect();
            return {
              x: rect.x + window.scrollX,
              y: rect.y + window.scrollY,
              width: rect.width,
              height: rect.height,
              bottom: rect.bottom + window.scrollY,
            };
          };
          return {
            hero: box(".lp-hero"),
            phone: box(".lp-hero-gallery>.lp-phone"),
            feature: box(".lp-product-panel"),
            portrait: box(".lp-plan-photo"),
            cards: box(".lp-use-case-track"),
          };
        });
        console.log("Reference landmarks", JSON.stringify(landmarks));
        for (const [name, edge, target, tolerance] of [
          ["hero", "x", 44, 1],
          ["hero", "y", 44, 1],
          ["hero", "bottom", 441, 2],
          ["phone", "x", 312, 2],
          ["phone", "y", 270, 2],
          ["feature", "x", 296, 2],
          ["feature", "y", 688, 3],
          ["portrait", "x", 509, 2],
          ["portrait", "y", 722, 3],
          ["cards", "y", 1070, 3],
        ])
          assert.ok(
            Math.abs(landmarks[name][edge] - target) <= tolerance,
            `${name}.${edge}: ${landmarks[name][edge]} vs reference ${target}`,
          );
      }
      await p.screenshot({ path: `test-results/landing-${width}.png`, fullPage: true });
    }
  await p.setViewportSize({ width: 390, height: 844 });
  if (!process.argv.includes("--landing")) {
    for (const path of [
      "/",
      "/login",
      "/register",
      "/forgot-password",
      "/reset-password",
      "/resend-verification",
    ])
      await audit(path);
    await go("/login");
    await p.locator("[name=email]").fill("customer@example.test");
    await p.locator("[name=password]").fill(config.DEMO_PASSWORD);
    await p.locator("button").click();
    await p.waitForURL("**/dashboard");
    await audit("/dashboard");
    await audit("/wallet");
    await p.locator("[name=amount]").fill("3500");
    await click("Continue");
    await audit(new URL(p.url()).pathname);
    await click("Simulate success");
    await p.getByRole("heading", { name: "Deposit successful", exact: true }).last().waitFor();
    await audit(new URL(p.url()).pathname);
    await p.getByRole("link", { name: "Done", exact: true }).click();
    await p.waitForURL("**/dashboard");
    await audit("/buy");
    await p.getByRole("radio", { name: /Weekly/ }).check();
    await click("Continue with Weekly");
    await p.waitForURL("**/buy/confirm?planId=*");
    await audit(new URL(p.url()).pathname + new URL(p.url()).search);
    await click("Pay with wallet");
    await p.waitForURL("**/orders/*");
    await audit(new URL(p.url()).pathname);
    const codes = await p.locator("code").allTextContents();
    assert.equal(codes.length, 1);
    await go("/portal");
    await click("Connect to demo site");
    await audit("/portal");
    await p.locator("[name=code]").fill(codes[0]);
    await click("Claim coupon");
    await click("Confirm & activate");
    await p.getByText("Simulated access authorized").waitFor();
    await go("/portal");
    await click("Reconnect or retry activation");
    await p.getByText("Simulated access authorized").waitFor();
    for (const path of [
      "/history",
      "/orders",
      "/coupons",
      "/subscriptions",
      "/devices",
      "/settings",
      "/settings/security",
      "/notifications",
      "/request-data",
      "/help",
      "/support",
      "/marketplace",
      "/profile",
    ])
      await audit(path);
    await go("/history");
    const receipt = await p.locator(".transaction-list a").first().getAttribute("href");
    await audit(receipt);
    await p.getByRole("button", { name: "Download", exact: true }).waitFor();
    await go("/subscriptions");
    const subscription = await p.locator(".row-link").first().getAttribute("href");
    await audit(subscription);
    await go("/devices");
    const device = await p.locator(".device-card").first().getAttribute("href");
    await audit(device);
    await audit("/profile");
    await go("/logout");
    await click("Log out");
    await go("/login");
    await p.locator("[name=email]").fill("friend@example.test");
    await p.locator("[name=password]").fill(config.DEMO_PASSWORD);
    await p.locator("button").click();
    await p.waitForURL("**/dashboard");
    assert.equal(await p.locator("code").count(), 0);
    await go("/wallet");
    await p.locator("[name=amount]").fill("700");
    await click("Continue");
    await audit(new URL(p.url()).pathname);
    await click("Simulate success");
    await p.getByRole("heading", { name: "Deposit successful", exact: true }).last().waitFor();
    await audit(new URL(p.url()).pathname);
    await p.getByRole("link", { name: "Done", exact: true }).click();
    await p.waitForURL("**/dashboard");
    await go("/buy");
    await p.getByRole("radio", { name: /Daily/ }).check();
    await click("Continue with Daily");
    await audit(new URL(p.url()).pathname + new URL(p.url()).search);
    await click("Pay with wallet");
    await p.waitForURL("**/orders/*");
    assert.equal(await p.locator("code").count(), 1);
    await go("/profile");
    await go("/logout");
    await click("Log out");
    await go("/login");
    await p.locator("[name=email]").fill("admin@example.test");
    await p.locator("[name=password]").fill(config.DEMO_PASSWORD);
    await p.locator("button").click();
    await p.waitForURL("**/dashboard");
    for (const view of [
      "support",
      "customers",
      "operations",
      "coupons",
      "settings",
      "payments",
      "exceptions",
      "plans",
      "audit",
      "sites",
    ])
      await audit(`/admin?view=${view}`);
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
  }
  assert.deepEqual(issues, []);
} finally {
  await browser.close();
  await app.close();
  await sql.end();
}
