# Eshiet Network • Architecture

## ADR 1 — One TypeScript web application

Start with a modular server and mobile-first server-rendered pages. Keep the versioned JSON API and HTML handlers on the same origin. Both call the same domain services. This keeps the captive portal usable without external scripts and avoids duplicating money and authorization logic. Use PostgreSQL for durable state, SQL migrations and integrity constraints. Run PostgreSQL and Redis with Compose locally. Target a Render web service and private managed data services. Before production add a durable worker for transactional mail, reconciliation and gateway retries, with a database outbox to survive queue failure.

```text
Phone / browser ── HTTPS ── web pages + /api/v1
                               ├─ identity, consent and sessions
Hosted checkout ─ signed event ├─ orders, payments and ledger ── PostgreSQL
                               ├─ subscriptions and coupons        │
Gateway context ─ signed proof ├─ portal and access policy        outbox
                               └─ staff controls and audit          │
                                    │                       jobs / Resend
                              NetworkGateway
                              ├─ MockGateway for development
                              └─ private RADIUS / RouterOS after pilot
```

Give future services their own permissions, tables and payment intents. Keep marketplace orders out of the subscription lifecycle.

## ADR 2 — Separate payment intents and atomic fulfillment

The server quotes from the active, versioned plan and snapshots terms in an order. A provider reference identifies exactly one order or wallet top-up. Redirects only display current state. Require signature verification, merchant binding and authoritative reference, amount, currency and status checks before settlement. The mock simulates those checks without using funds.

1. Deduplicate provider event IDs, lock the referenced intent and inspect terminal state. A repeated settlement with a new event ID must still have a single effect.
2. For top-ups, lock the owner's wallet and append a unique signed kobo credit. Derive balance from the ledger. Never update historical entries.
3. For wallet checkout, serialize the available balance check and debit. For either purchase path, serialize on the purchaser, check renewal eligibility and create a single entitlement and one coupon per order. Snapshot the device allowance (Daily 1, Weekly/Monthly 2). Issuance is database-only and idempotent; no gateway is contacted. Roll back the entire wallet operation on error.
4. Reconcile stale intents against the provider through the same settlement service. Investigate mismatches. Associate compensating entries and audited review with the original records.

## ADR 3 — Distinct ownership and enforcement

Keep purchaser, claimant and network device separate. Store a keyed lookup digest and authenticated ciphertext for each high-entropy code so only its purchaser can recover it. Redact codes from staff views and logs. Validate gateway context, account and entitlement time on every authorization. Lock the coupon and subscription, reuse an existing device claim, or reserve one remaining device slot. Commit before contacting an external gateway. A timeout leaves that device binding pending. Retry the same binding idempotently without consuming another slot. Never reissue an uncertain claim to someone else. Network sessions reference a specific device redemption, not just the shared code. The legacy plans.coupons field is a device allowance; new public plan responses and purchase snapshots explicitly include device_limit and coupon_count=1.

MikroTik will enforce access. The server supplies policy and the simulator can only report simulated decisions. Use a shared subscription ID for the rate ceiling. See the [lab plan](network/mikrotik-integration.md).

## ADR 4 — Security boundaries

Hash passwords with Argon2id. Persist only digests of random sessions and single-use verification/reset tokens. Use Secure, HttpOnly, SameSite cookies on HTTPS, enforce same-origin mutations and throttle sensitive endpoints. Scope customer reads to the authenticated identity. Separate support, network operations and administrator permissions. Audit all sensitive staff changes with actor, request, reason and redacted before/after values. Store keys outside source control. Use sandbox adapters until provider configuration, review and staging verification are complete.

## Implementation map

The Fastify registration scope installs security plugins before routes. Server-rendered forms and versioned JSON reads share the session helpers in `access.ts`. The browser receives no provider keys. `provider.ts` handles the two sandbox modes and only trusts charge queries. `billing.ts` serializes settlement. `coupons.ts` issues encrypted codes on the same database connection. `gateway.ts` rechecks bindings after reservation and records simulated authorization by coupon and nonce. `operations.ts` owns staff mutations with transaction-scoped audit entries.

Payment state is durable in PostgreSQL. Run the bounded reconciliation sweep separately. Email sending is synchronous and gateway retries are initiated by reconnect. A production outbox, shared throttle store, monitoring integration and hardware adapter remain open. The [delivery report](sandbox-progress.md) supersedes historical phase notes.
