-- Guest claims are bound to a device, not an account. Keep existing claims intact.
alter table new_year_promo_claims
  drop constraint new_year_promo_claims_pkey,
  drop constraint new_year_promo_claims_device_id_key,
  alter column user_id drop not null,
  add primary key (device_id);
