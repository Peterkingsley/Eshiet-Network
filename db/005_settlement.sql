create function reject_mutation() returns trigger language plpgsql as $$
begin raise exception 'Append-only record'; end $$;
create trigger immutable_ledger before update or delete or truncate on wallet_ledger_entries
 for each statement execute function reject_mutation();
create unique index ledger_sources on wallet_ledger_entries(source_type,source_id,entry_type);
alter table wallets add column frozen boolean not null default false;
alter table wallet_topups add column fee_minor int not null default 0 check(fee_minor>=0),
 add column request_key text unique;
alter table payments add constraint intent check(num_nonnulls(order_id,wallet_topup_id)=1),
 add foreign key(wallet_topup_id) references wallet_topups(id),
 add unique(order_id), add unique(wallet_topup_id),
 add column checkout_url text, add column review text, add column checked_at timestamptz,
 add column mock_result text check(mock_result in ('succeeded','failed','reversed'));
update payments set provider='mock' where provider_reference like 'mock_%';
create table payment_events(
 event_key text primary key, payment_id uuid not null references payments(id),
 outcome text not null, created_at timestamptz not null default clock_timestamp()
);
create index subscription_owner on subscriptions(user_id,expires_at);
create index order_owner on orders(user_id,created_at);
create index funding_owner on wallet_topups(user_id,created_at);
create table admin_audit_logs(
 id uuid primary key default gen_random_uuid(), actor uuid not null references users(id),
 action text not null, target text not null, reason text not null, request_id text not null,
 before_state jsonb, after_state jsonb, created_at timestamptz not null default clock_timestamp()
);
create trigger immutable_audit before update or delete or truncate on admin_audit_logs
 for each statement execute function reject_mutation();
