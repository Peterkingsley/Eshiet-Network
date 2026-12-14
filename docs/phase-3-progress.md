# Phase 3 progress

This is a historical baseline. See the [sandbox delivery report](sandbox-progress.md) for subsequent changes.

## Delivered

- PostgreSQL wallets, immutable signed-kobo ledger entries, orders, payments, wallet top-ups and subscriptions.
- Versioned plan snapshots on orders. Plan price, duration, coupons and speed terms are captured at order creation.
- Wallet balance is derived from the ledger. Wallet-funded purchases lock the wallet balance check, reject insufficient funds, debit once, and create a subscription atomically.
- Kora-compatible provider references and payment states are modeled separately for direct subscription payments and wallet funding.
- Local mock Kora settlement completes top-ups and direct orders through explicit sandbox routes. Repeated settlement is idempotent.
- Verified-email gating is applied to wallet funding and purchases.
- Customer wallet view and buy-plan view are available from authenticated pages.

## Verification

- `npm run migrate` applied `004_payments.sql`.
- `npm run check` passes with seven tests.
- Production provider calls remain disabled until Kora credentials, webhook signing, top-up limits, fees and regulatory review are configured.

## Remaining Phase 3 work

- Add signed Kora webhook verification and reconciliation jobs.
- Add concurrency-specific wallet and fulfillment tests against separate database connections.
- Add payment, wallet and subscription history pages and staff reconciliation views.
- Generate coupons during verified fulfillment in Phase 4.
- Keep withdrawals, transfers and unapproved stored-value behavior out of scope.
