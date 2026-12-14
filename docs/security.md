# Security boundaries

## Accounts

Registration uses Argon2id. Sessions, recovery links and verification tokens are random and stored as hashes. Reset consumes a token, invalidates other links and revokes sessions in a transaction. Suspensions and role changes revoke existing sessions. Session cookies are HttpOnly and SameSite Lax, with Secure required on staging. Same-origin checks cover browser mutations. Authenticated forms also carry a per-session CSRF value. Helmet enforces a same-origin script policy and same-origin referrers. Query strings, bodies and secrets are excluded from application request logs. Configure the same redaction on proxies.

Local mode displays simulated verification and recovery links. Anyone reaching that mode could take over a demo account. Keep it isolated, use fictional records, and never tunnel or deploy local mode. Use a separate staging database and real test inboxes. Do not reuse demo credentials.

## Financial and staff controls

Payment result pages are read-only. Verify Kora signatures over JSON-serialized data with HMAC-SHA256 and compare in constant time. Re-query the charge with the configured merchant's test key. Check currency, reference, amount, merchant fields when present and final status. Mock settlement additionally requires a verified owner and a CSRF-protected POST. Browser-provided account IDs, prices or balance projections cannot authorize value.

Lock the payment, purchaser and wallet as needed. Use unique references, immutable signed ledger amounts, one subscription per order and transactional coupon issuance. Store only review text on provider errors. Operators must investigate mismatches, overlapping payments, disputes and frozen balances. Dispute actions never create provider refunds. Independently approve all adjustments by default. The threshold is in kobo. No adjustment may overdraw a wallet.

Support can handle customer status and tickets. Operators can change simulated sites. Administrators manage roles, plans, exceptional adjustments, holds, exports and grants. Audit rows and ledger rows reject update, delete and truncate. Use a separate non-owner database role at deployment. A database owner could disable triggers. Restrict backups and export downloads as personal data.

## Device identity and privacy

Codes have 128 random bits, an HMAC lookup digest and AES-256-GCM encryption bound to the subscription ID. The dashboard is private and uncached. No email, staff screen or JSON response supplies the codes. Preserve APP_KEY separately from backups. Rotation requires a controlled re-encryption and re-indexing migration.

Signed mock cookies simulate a device and a five-minute gateway context bound to the signed-in session. A copied browser cookie is not proof of hardware identity. A changed identity cannot inherit a claim. Throttling is local to each process. Validate proxy IP handling and use shared rate-limit storage before scaling.

Before production, review NDPA obligations, retention and deletion schedules, vendor agreements, consumer remedies, staff MFA, backup encryption and legal notice text. Only export verified, active, currently opted-in accounts for marketing. Recheck consent before sending. No bulk sender is included.

For an incident, restrict access, suspend affected accounts, stop outbound jobs, preserve redacted evidence, reconcile outstanding payments and engage the responsible privacy and security contacts. Assess regulator and customer notification obligations with counsel before restoring service.
