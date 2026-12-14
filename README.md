# Eshiet Network

Mobile-first community Wi-Fi sandbox built with TypeScript, Fastify, server-rendered React and PostgreSQL. Includes accounts, direct checkout, a prepaid wallet, subscriptions, dashboard coupons, a captive portal simulator and role-based staff tools. No real money or router access is required.

## Run locally

Use Node.js 24+, npm and Docker Compose. Run in the repository root.

```sh
npm ci
npm run setup
docker compose up -d --wait
npm run migrate
npm run seed
npm run dev
```

Open [localhost:3000](http://localhost:3000) using the exact origin in `.env`. Local mode binds to loopback and displays private verification and reset links for testing. Never expose it publicly. Setup generates a private `.env` once. Keep the keys safe across restarts and backups. The local seed is repeatable and never overwrites an existing account.

## Try the demo

All accounts below use the generated `DEMO_PASSWORD` from the local `.env`. Use separate browser profiles for different devices.

1. Sign in as `customer@example.test`. Open Wallet, enter 3500 naira, review, then simulate success. Buy Weekly with the wallet. Two copyable coupons appear on the dashboard.
2. On the first device open Claim coupon, connect to Demo North and enter one code. Reconnect to test the same binding. A second claim of this code must fail.
3. Sign in as `friend@example.test` in another browser profile. Connect at Demo South and enter the gifted second code. The recipient sees their device. Only the purchaser sees the codes.
4. The friend can also buy Daily via direct mock Kora checkout. A pending or failed checkout grants no entitlement. A paid plan starts immediately and blocks renewal through expiry.
5. Sign in as `admin@example.test` and open Staff tools. Preview a seven-day extension under Active subscriptions and confirm. Test adjustments with the second administrator `approver@example.test`. Use `operator@example.test` to simulate a gateway timeout, then return it to online and retry from the claiming device. Use `support@example.test` to answer a ticket.

## Checks

- `npm run check` runs lint, compilation and tests. Tests create and remove an isolated local database using the Compose database role.
- `npm run browser` runs Chromium, Playwright and axe against another temporary database. Use `npx playwright install chromium` if no compatible system browser is installed. Set `CHROMIUM_PATH` to select one.
- `npm run reconcile` rechecks up to 50 payment references, oldest checks first. Default mode uses only simulated provider records.
- `npm run build && npm start` runs compiled code. `GET /health` checks PostgreSQL.

See the [delivery report](docs/sandbox-progress.md), [architecture](docs/architecture.md), [decisions](docs/product-decisions.md), [API](docs/api/openapi.yaml), [security](docs/security.md), [tests](docs/testing.md), [deployment](docs/deployment.md) and [network lab plan](docs/network/mikrotik-integration.md). Hosted Kora, Resend delivery, Render staging, stored-value approval and the MikroTik pilot remain separate launch gates.
