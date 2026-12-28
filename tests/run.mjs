import "dotenv/config";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { readdirSync } from "node:fs";
import { resolve } from "node:path";
import postgres from "postgres";

const db = new URL(process.env.DATABASE_URL);
assert(
  process.env.APP_MODE === "local" && ["localhost", "127.0.0.1", "[::1]"].includes(db.hostname),
  "Tests require local PostgreSQL",
);
const root = postgres(db.href, { max: 1 });
const name = `eshiet_test_${randomBytes(10).toString("hex")}`;
const tsx = resolve("node_modules", "tsx", "dist", "cli.mjs");
db.pathname = `/${name}`;
const run = (...args) =>
  execFileSync(process.execPath, [tsx, ...args], {
    stdio: "inherit",
    env: {
      ...process.env,
      NODE_ENV: "test",
      DATABASE_URL: db.href,
      ORIGIN: "http://localhost:3000",
      PAYMENT_PROVIDER: "mock",
      OMADA_OPERATOR_NAME: "test-operator",
      OMADA_OPERATOR_PASSWORD: "test-password-only",
      RESEND_API_KEY: "",
      EMAIL_FROM: "",
      TOPUP_MIN: "",
      TOPUP_MAX: "",
      TOPUP_FEE: "",
      APPROVAL_THRESHOLD: "",
    },
  });
await root`create database ${root(name)}`;
try {
  run("src/migrate.ts");
  if (process.argv.includes("--landing")) {
    run("tests/browser.mjs", "--landing");
  } else if (process.argv.includes("--browser")) {
    run("src/seed.ts");
    run("tests/browser.mjs");
  } else
    run(
      "--test",
      "--test-concurrency=1",
      ...readdirSync("tests")
        .filter((p) => p.endsWith(".test.ts"))
        .map((p) => `tests/${p}`),
    );
} finally {
  await root`drop database ${root(name)}`;
  await root.end();
}
