create table sites(
 id uuid primary key default gen_random_uuid(), name text unique not null, active boolean not null default true,
 ceiling_mbps integer check(ceiling_mbps>0), version integer not null default 1
);
create table gateways(
 id uuid primary key default gen_random_uuid(), site_id uuid not null references sites(id),
 name text unique not null, mode text not null default 'online' check(mode in ('online','offline','timeout','denied')),
 last_seen_at timestamptz
);
with new_sites as (insert into sites(name) values ('Demo North'),('Demo South') returning *)
insert into gateways(site_id,name) select id,name||' simulator' from new_sites;
create table devices(
 id uuid primary key default gen_random_uuid(), identity_hash text unique not null,
 first_seen_at timestamptz not null default now(),last_seen_at timestamptz not null default now()
);
create table coupons(
 id uuid primary key default gen_random_uuid(), subscription_id uuid not null references subscriptions(id),
 code_hash text unique not null, ciphertext text not null, suffix text not null, revoked boolean not null default false
);
create index coupon_subscription on coupons(subscription_id);
create table coupon_redemptions(
 coupon_id uuid primary key references coupons(id), device_id uuid not null references devices(id),
 claimant uuid not null references users(id), gateway_id uuid not null references gateways(id),
 claimed_at timestamptz not null default clock_timestamp(), state text not null default 'pending' check(state in ('pending','authorized'))
);
create index claimant_devices on coupon_redemptions(claimant,device_id);
create table network_sessions(
 id uuid primary key default gen_random_uuid(),coupon_id uuid not null references coupon_redemptions(coupon_id),
 gateway_id uuid not null references gateways(id), nonce uuid not null, aggregate_mbps integer not null,
 decision text not null, checked_at timestamptz not null default clock_timestamp(),unique(coupon_id,nonce)
);
create view coupon_status as
 select c.id,c.subscription_id,s.user_id as owner,s.expires_at,s.speed_policy_snapshot,
 case when c.revoked or s.status='suspended' or u.status<>'active' then 'revoked'
 when s.status='expired' or s.expires_at<=clock_timestamp() or s.starts_at>clock_timestamp() then 'expired'
 else coalesce(r.state,'unclaimed') end as state,r.claimant,r.device_id
 from coupons c join subscriptions s on c.subscription_id=s.id join users u on s.user_id=u.id
 left join coupon_redemptions r on r.coupon_id=c.id;
