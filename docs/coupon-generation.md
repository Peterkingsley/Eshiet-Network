# Coupon creation and device claiming

Every paid plan purchase generates exactly one coupon in the same transaction
as its subscription. Daily grants one device slot, Weekly and Monthly two.
Wallet funding alone does not generate a coupon or purchase a plan.

Issuance uses local application code and PostgreSQL. It never calls the network
gateway or MikroTik. Retried settlement or issuance returns the existing coupon
instead of rotating the code or creating additional codes. The purchaser can
view and copy it from the purchase-success page, dashboard and My coupons.
GET /api/v1/me/coupons returns only the authenticated purchaser's coupons with
device_limit, devices_used and devices_remaining. Full codes are not logged or
included in staff views. Expired/revoked codes are hidden.

Claiming is a separate operation. The claiming gateway must provide a trusted
device identity; a browser cannot reliably supply its MAC address. The current
adapter is explicitly a simulator, not a live MikroTik integration. A real
adapter must provide the verified device identity at this boundary. A claim
locks the coupon/subscription, rejects invalid or expired access, reuses that
device's existing claim, or allocates an available device slot. The gateway
authorization happens after reserving that slot. Pending activation keeps the
same slot for safe retry. Revocation or subscription expiry blocks all claims.

Migration 008 preserves previously issued legacy codes and device bindings.
New coupons use issuance_version=2 and have a unique subscription index; existing
legacy codes retain one device each. The legacy plans.coupons field continues
to hold the device allowance for compatibility. New snapshots and public plan
responses expose device_limit and coupon_count=1 explicitly.

Local verification uses an isolated database, including duplicate payment
callbacks, simultaneous claims, repeated device claims, expiry, revocation,
gateway-offline issuance, wallet rollback and an upgrade from the legacy schema.
Do not make a live purchase for testing until the owner requests it.
