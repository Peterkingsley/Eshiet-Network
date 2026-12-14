alter table users drop constraint users_role_check;
alter table users add check(role in ('customer','support','admin','operator'));
create table support_requests(
 id uuid primary key default gen_random_uuid(),user_id uuid not null references users(id),
 message text not null,reply text,created_at timestamptz not null default clock_timestamp(),closed_at timestamptz
);
create table adjustment_requests(
 id uuid primary key, customer uuid not null references users(id), amount int not null check(amount<>0),
 reason text not null, requester uuid not null references users(id), approver uuid references users(id),
 approved_at timestamptz, created_at timestamptz not null default now()
);
create table promotions(
 id uuid primary key, actor uuid not null references users(id),kind text not null check(kind in ('extension','free time')),
 reason text not null,days int not null check(days between 1 and 365), created_at timestamptz not null default now(),
 confirm_before timestamptz not null default now()+interval '10 minutes',confirmed_at timestamptz
);
create table subscription_adjustments(
 batch uuid not null references promotions(id),subscription_id uuid not null references subscriptions(id),
 previous_expiry timestamptz not null,new_expiry timestamptz not null,
 primary key(batch,subscription_id)
);
create view finance_report as
 select u.normalized_email as customer,p.provider_reference as reference,p.amount_minor,p.status,p.review,p.created_at,p.checked_at,
 case when t.id is not null then 'funding' else 'direct' end as kind
 from payments p left join wallet_topups t on t.id=p.wallet_topup_id left join orders o on o.id=p.order_id join users u on u.id=coalesce(o.user_id,t.user_id)
 union all
 select u.normalized_email,l.source_id::text,l.amount_minor,'posted',null,l.created_at,null,l.entry_type from wallet_ledger_entries l join wallets w on w.id=l.wallet_id join users u on u.id=w.user_id;
