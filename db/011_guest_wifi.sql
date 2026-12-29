alter table users add column guest boolean not null default false;
alter table users alter column phone_e164 drop not null;
alter table users alter column password_hash drop not null;
alter table users add constraint guest_identity check (
  (guest and phone_e164 is null and password_hash is null)
  or (not guest and phone_e164 is not null and password_hash is not null)
);
alter table coupon_redemptions alter column claimant drop not null;
alter table coupons add column delivered_at timestamptz;
