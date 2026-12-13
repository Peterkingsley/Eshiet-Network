# Eshiet Network • Delivery plan

## Phase 0 findings

Reviewed the handoff, all 16 specification sections and all four design references. The owner provided Peterkingsley/Eshiet-Network. The initial checkout was empty. No reference images or private Drive links are distributed here.

Available tools include Node 24, npm 11, Git, Chromium, Docker Engine 29 and Compose 2.40. The npm registry and Docker socket responded. No managed application secrets were configured. Use local substitutes.

## Delivery sequence

Each phase ends with a record of changed paths, checks and outcomes, open decisions and the next step. See [acceptance checks](testing.md) for the individual scenarios.

| Phase | Deliverable | Exit check |
|---|---|---|
| 0 · Discovery | [Architecture](architecture.md), [decision log](product-decisions.md), test matrix and [lab plan](network/mikrotik-integration.md) | Inputs verified, proposed policies labeled, development destination confirmed before Phase 1 |
| 1 · Foundation | TypeScript modules, validated environment, Compose, migrations, seed, CI, health and plan APIs, OpenAPI, responsive home and setup guide | Start from an empty database, rerun setup, verify the three exact offers and test mobile and desktop |
| 2 · Accounts | Registration, verification, password recovery, sessions, consent, profile and dashboard | Verify one-time token use, cross-account isolation, throttling, logout and consent withdrawal |
| 3 · Payments | Versioned plans, order snapshots, mock Kora, signed callbacks, wallet, history, reconciliation and atomic issuance | Race duplicate credits and debits, simulate failure and reversal, compare ledger and entitlements |
| 4 · Entitlements | Encrypted dashboard coupons, claiming, gifting, expiry and renewal rules | Race two claims and verify only one binding, then test time boundaries and revocation |
| 5 · Portal | Lightweight forms, signed device context, mock authorization, reconnect and retry | Run one-, two- and excess-device scenarios plus outage handling |
| 6 · Administration | Scoped staff views, search, reporting, support, exceptions, site controls, extensions and campaigns | Verify role denials, redaction, dual approval, preview accuracy and batch replay safety |
| 7 · Readiness | Browser, accessibility, load, security and recovery checks, staging runbook and Render deployment when authorized | Restore a backup, reconcile totals, exercise alerts and smoke-test an isolated staging URL |
| 8 · Hardware | Private gateway integration and measured pilot after router delivery | Confirm real enforcement on target hardware using the lab checklist |

## Design translation

- **Landing page.** Use the reference's open two-column hero, large heading, visual on the right, feature cards, three steps and pricing. Show the per-subscription limit and the start of validity before checkout.
- **Dashboard.** Lead with greeting and identity, then an original information banner, wallet and subscription cards. Keep Fund Wallet, Buy Subscription and Claim Coupon within easy reach.
- **Navigation.** Home, Wallet, Subscriptions, Marketplace and Profile. Marketplace opens only an explanation that it is coming soon.
- **Foundation.** Use high-contrast navy, white, yellow actions and blue accents with provisional typography. Keep third-party imagery, customer details and brand marks out of the application.

## First demo

Start with an empty local database. Seed fictional customer and staff accounts through a development-only path. Fund a wallet with mock settlement, buy Weekly, copy one code and claim it on a simulated phone. Have a second signed-in account claim the remaining gift from another simulated device. Show replay denial, a pending gateway retry and a staff extension. Repeat a direct Daily checkout with a separate eligible customer. Mark all provider and connectivity results as simulated.
