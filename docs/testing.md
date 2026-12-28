# Acceptance matrix

These are verification targets. An item is complete only when its result is recorded. Use isolated databases and fictional accounts. Advance a controlled clock for expiry checks. Race operations through separate database connections and inspect committed rows after both requests finish.

| Spec §12 | Check | Required observation |
|---|---|---|
| 1 | Submit missing fields, a valid registration and the same normalized email twice. Verify and reset twice with the same token. | Required name, phone, email and password. One identity, no social login, single-use tokens, revoked old sessions. |
| 2 | Use a second account to request the first user's orders, payments, wallet, coupons and profile. | No cross-account data. A gift claimant sees their own device only. |
| 3 | Visit success URL alone. Change signature, reference, merchant, amount, currency or status. Then submit one valid settlement concurrently and again with a fresh event ID. | No fulfillment on invalid input. Exactly one paid order and subscription on success. |
| 4 | Purchase all plans separately. Edit plan terms after quoting. Retry settlement with gateways offline. | Each purchase issues exactly one code with Daily 1, Weekly 2 or Monthly 2 device slots. Saved terms and start time remain fixed. Generation never contacts a gateway. |
| 5–6 | Race more distinct devices than the same code permits, then repeat a successful device claim. | Daily permits one device, Weekly and Monthly two. Reconnecting reuses the existing slot. Excess devices fail; no duplicate bindings. |
| 7 | Test before, at and after expiry for used and unused codes, then suspend, refund or revoke. | Reject outside the half-open validity interval and whenever inactive. Reject early renewal. Allow renewal at expiry. |
| 8–9 | Reconnect with a valid identity, then change identity or forge context. Simulate disconnected, failed and timed-out authorization, then recover. | Fail closed. Preserve existing binding. Retry without consuming another code. Flag identity change for support. |
| 10 | Attempt privileged mutations as customer, support and operator. Replay bulk grants. Withdraw optional marketing consent. | Only permitted actions succeed. One grant per target. Audit actors, reason and redacted changes. Exclude withdrawn addresses from export. |
| 11 | Use a narrow Android viewport with slow network, keyboard only, then disable third-party scripts. | Readable errors and visible focus. Portal form works without external scripts. Verify on a real captive assistant during pilot. |
| 12 | Run the [hardware checklist](network/mikrotik-integration.md). | Record real authorization, expiry, contention and bypass results separately from simulation. |
| 13 | Race a top-up event with reconciliation. Send duplicate, abandoned, failed and reversed events. | At most one positive credit for the reference. Compensate or freeze for review on reversal. |
| 14 | With ₦700 available, concurrently submit two Daily purchases. Inject failure after debit. | Only one purchase can commit. No negative balance. On rollback no debit, order fulfillment or coupon remains. |
| 15 | Sum signed kobo entries per wallet. Compare history and available balance. Try changing a prior entry and approving one's own exception. | Totals reconcile. No mutable ledger or client-set balance. Require independent financial approval. |
| 16 | Inspect home and dashboard at 320, 390, 768 and 1440 CSS pixels, plus zoom. | No clipping or horizontal overflow. Accurate terms, prominent actions and original visual hierarchy. |

## Release evidence

Record commit, environment, command, measured outcome and remaining risk. Include dependency scanning, keyboard and contrast review, peak-load observations, failed-job alerts and recovery timings. Restore into an isolated database and compare wallet sums, payment references and entitlement counts. Never replay outbound jobs against live providers during a restore drill.

## Sandbox checks

Run `npm run check` and `npm run browser` after local setup. Both create a uniquely named PostgreSQL database, migrate from empty and remove the test database on exit. Use the Compose administrator on loopback only. The browser suite starts a temporary server and uses fictional seed accounts. Set CAPTURE=1 with an existing test-results directory to retain screenshots.

The Chromium run checked home, dashboard, wallet, checkout, connected portal, profile and staff tools with axe WCAG 2.0/2.1 A and AA rules at 390 px and checked horizontal overflow at 320, 390, 768 and 1440 px. It also verified CSS loading, funding, Weekly wallet checkout, dashboard codes, claim, reconnect, session isolation, direct Daily purchase and an administrator grant. Automated scans do not establish conformance. Real assistive technology, low-bandwidth phones and captive assistants still need a manual pass.

The local smoke run completed 64 catalogue reads with eight concurrent clients. It is not a production capacity estimate. A PostgreSQL 17 custom-format dump restored to a fresh temporary database matched the migration, payment, subscription and coupon counts and total signed ledger amount. The temporary copy was removed. Staging still needs a timed recovery exercise with per-wallet and per-reference checks.
