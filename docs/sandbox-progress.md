# Delivery report · Eshiet Network sandbox

## Starting point

Read the full v1.3 specification, execution handoff and four visual references. Reviewed the checkout and advanced it to GitHub main at 39e6ccc. Phases 0–2 and a partial Phase 3 were already present. Started Compose, applied the existing migration and ran the baseline checks. Seven tests passed. The reference images and private links stay outside the repository.

## Phase 3 · payments

- Added migration 005, billing and provider services, payment pages, versioned plan editing, a reconciliation command and tests. Protected financial forms, removed GET settlement and enforced append-only ledger history. Top-up fees are itemized separately from credits. Duplicate callbacks and concurrent purchases serialize in PostgreSQL.
- Ran migrations and checks. The first 10 tests passed, including signed replay, wallet races, insufficient funds, failure, reversal and ownership. Later tests cover conflicting direct payments, version changes, rollback after an injected failure and the Kora HTTP contract using a stub.
- Hosted checkout and delivery of real provider webhooks still need a Kora test account. Review wallet limits, fees, holds, chargebacks and regulatory suitability before launch. The next step was fulfillment.

## Phase 4 · subscriptions and coupons

- Added migration 006, the coupon service, subscription and device views, mobile dashboard, local assets and tests. Migrating existing active subscriptions issues their missing codes once. New issuance is part of purchase settlement. Unused codes follow the same expiry as claimed ones.
- Ran the build and 14 tests. Covered 24, 168 and 720 hours, exact counts, separate gift ownership, competing claims, expiry, reversal and renewal. The single-live-purchase rule is a sandbox decision. The next step was simulated authorization.

## Phase 5 · portal

- Added the gateway contract, signed mock issuer, portal forms and gateway tests. A timeout retains the claim for a safe retry. Reconnecting at another demo site recognizes the same signed identity. The simulator stores the subscription rate ceiling and tests a fair-share calculation. It does not shape packets.
- Ran 16 tests at this milestone, then added device-count scenarios for all plans. Real private addresses, roaming, congestion and aggregate shaping require a pilot. The next step was staff administration.

## Phase 6 · administration

- Added migration 007, administration, support, disputes, staff permissions, audit, site and plan controls, local seed, financial reports and consent export. The grant preview captures exact subscription IDs and expiries. Replays are harmless, and a changed cohort invalidates confirmation.
- Ran the staff permission, independent approval, stale grant, dispute and snapshot tests. Browser checks include preview and confirmation. Approval thresholds and promotional eligibility need owner review. The next step was local readiness checks.

## Phase 7 · local checks

- Updated CI, isolated tests, added browser checks and refreshed the runbooks, configuration template and API contract. Fixed same-origin form submissions and a static asset rate-limit issue found in Chromium.
- Ran `npm run migrate` twice, `npm run seed`, `npm run check` (26 tests), `npm run browser`, `npm run reconcile` (19 mock references, zero lookup failures), and `npm audit --omit=dev` (zero reported vulnerabilities). Verified seven Chromium pages, four viewport widths, a 64-request catalogue smoke run and a local PostgreSQL restore. See [testing](testing.md).
- Remaining work includes authorized Render staging, actual sandbox payment and mail delivery, shared queue and alerting infrastructure, hardware and real-phone validation, legal review and final brand assets. No live settlement, deployment or real Wi-Fi authorization was attempted. Phase 8 remains gated on hardware.
