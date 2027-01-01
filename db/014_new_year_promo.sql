-- A free promotion is not a paid order, subscription, wallet or coupon.
create table new_year_promo_claims(
  user_id uuid primary key references users(id),
  device_id uuid unique not null references devices(id),
  gateway_id uuid not null references gateways(id),
  claimed_at timestamptz not null default now(),
  expires_at timestamptz not null,
  authorized_at timestamptz
);
