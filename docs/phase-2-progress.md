# Phase 2 progress

## Delivered

- Account registration with name, email, phone, password, terms acceptance and separate marketing consent.
- Argon2id password hashing and normalized email storage.
- Single-use, expiring email-verification tokens. Local mode exposes a sandbox verification link. Production mode is ready for a Resend adapter without exposing tokens.
- Secure, hashed 30-day sessions in HttpOnly SameSite cookies, with revocation on logout and password reset.
- Login, logout, password reset request, single-use reset token and password update.
- Protected customer dashboard and profile page.
- Same-origin checks on all browser mutations, bounded request bodies, rate limits and security headers.
- Mobile-friendly account and dashboard shells. Marketplace remains a coming-soon destination.

## Verification

- `npm run build`
- `npm run lint`
- `npm test`
- Applied `002_accounts.sql` locally and verified it is checksum-safe.
- Registered, verified, logged in and loaded `/dashboard` with a real local session.

## Known limitations

- Resend delivery is still a sandbox placeholder. Local verification and reset links are shown only when `APP_MODE=local`.
- Password reset and registration forms rely on the existing same-origin request check. A per-session CSRF token is stored and ready for use by subsequent state-changing authenticated forms.
- Account actions are ready for subscription and wallet authorization in Phase 3. No payment or entitlement access is granted by Phase 2.
