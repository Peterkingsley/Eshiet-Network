# Phase 2 progress

## Delivered

- Account registration with name, email, phone, password, terms acceptance and separate marketing consent.
- Argon2id password hashing and normalized email storage.
- Single-use, expiring email-verification tokens. Local mode exposes a sandbox verification link. Production mode is ready for a Resend adapter without exposing tokens.
- Secure, hashed 30-day sessions in HttpOnly SameSite cookies, with revocation on logout and password reset.
- Login, logout, password reset request, single-use reset token and password update.
- Protected customer dashboard and profile page.
- Same-origin checks on all browser mutations, bounded request bodies, rate limits and security headers.
- Per-session CSRF tokens are checked on authenticated state-changing forms.
- Resend adapter sends verification and reset messages when production credentials are configured. Local mode logs a sandbox message and exposes a local-only link.
- Resend verification is available at `/resend-verification` with a generic response for unknown addresses.
- Verified-email policy is explicit. Registration, login, profile, recovery and support access may proceed while unverified. Purchases, wallet funding, coupon redemption and other entitlement mutations must call `requireVerified`.
- Support and admin staff can review account status and suspend or restore accounts. Suspension revokes all active sessions.
- Automated tests cover cross-account access, logout revocation, verification replay, CSRF rejection, marketing withdrawal, and auth rate limiting.
- Mobile-friendly account and dashboard shells. Marketplace remains a coming-soon destination.

## Verification

- `npm run build`
- `npm run lint`
- `npm test`
- Applied `002_accounts.sql` locally and verified it is checksum-safe.
- Registered, verified, logged in and loaded `/dashboard` with a real local session.

## Known limitations

- The production Resend sender identity and API key still require deployment configuration.
- Account actions are ready for subscription and wallet authorization in Phase 3. No payment or entitlement access is granted by Phase 2.
