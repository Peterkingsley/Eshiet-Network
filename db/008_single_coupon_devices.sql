-- Existing codes remain valid; the one-code rule applies to new issuance.
alter table coupons add column device_limit integer not null default 1 check(device_limit in (1,2)),
 add column issuance_version integer not null default 1 check(issuance_version in (1,2));
create unique index one_new_coupon_per_subscription on coupons(subscription_id) where issuance_version=2;

alter table network_sessions drop constraint network_sessions_coupon_id_fkey;
alter table coupon_redemptions drop constraint coupon_redemptions_pkey;
alter table coupon_redemptions add column id uuid not null default gen_random_uuid(),
 add primary key(id), add unique(coupon_id,device_id), add unique(coupon_id,id);
alter table network_sessions add column redemption_id uuid;
update network_sessions n set redemption_id=r.id from coupon_redemptions r where r.coupon_id=n.coupon_id;
alter table network_sessions alter column redemption_id set not null;
alter table network_sessions add foreign key(coupon_id,redemption_id) references coupon_redemptions(coupon_id,id);
alter table network_sessions drop constraint network_sessions_coupon_id_nonce_key;
alter table network_sessions add unique(redemption_id,nonce);

drop view coupon_status;
create view coupon_status as
 select c.id,c.subscription_id,s.user_id as owner,s.expires_at,s.speed_policy_snapshot,
 case when c.revoked or s.status='suspended' or u.status<>'active' then 'revoked'
 when s.status='expired' or s.expires_at<=clock_timestamp() or s.starts_at>clock_timestamp() then 'expired'
 when usage.used=0 then 'unclaimed'
 when usage.used<c.device_limit then 'partial'
 when usage.pending>0 then 'pending' else 'authorized' end as state,
 first_claim.claimant,first_claim.device_id,c.device_limit,usage.used as devices_used,
 greatest(c.device_limit-usage.used,0) as devices_remaining
 from coupons c join subscriptions s on c.subscription_id=s.id join users u on s.user_id=u.id
 cross join lateral (select count(*)::integer as used,
   count(*) filter(where r.state='pending')::integer as pending
   from coupon_redemptions r where r.coupon_id=c.id) usage
 left join lateral (select r.claimant,r.device_id from coupon_redemptions r
   where r.coupon_id=c.id order by r.claimed_at,r.id limit 1) first_claim on true;

create view coupon_device_status as
 select r.id,r.coupon_id,v.subscription_id,v.owner,v.expires_at,v.speed_policy_snapshot,
 case when v.state in ('expired','revoked') then v.state else r.state end as state,
 r.claimant,r.device_id from coupon_status v join coupon_redemptions r on r.coupon_id=v.id;
