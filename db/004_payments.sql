create table wallets(
 id uuid primary key default gen_random_uuid(), user_id uuid unique not null references users(id) on delete cascade,
 currency text not null default 'NGN' check(currency='NGN'), created_at timestamptz not null default now()
);
create table wallet_ledger_entries(
 id uuid primary key default gen_random_uuid(), wallet_id uuid not null references wallets(id),
 amount_minor bigint not null check(amount_minor<>0), currency text not null default 'NGN' check(currency='NGN'),
 entry_type text not null check(entry_type in ('topup_credit','purchase_debit','reversal_credit','adjustment')),
 source_type text not null, source_id uuid not null, idempotency_key text unique not null, created_at timestamptz not null default now(), metadata jsonb not null default '{}'
);
create index wallet_ledger_wallet_idx on wallet_ledger_entries(wallet_id,created_at desc);
create table orders(
 id uuid primary key default gen_random_uuid(), user_id uuid not null references users(id), plan_id uuid not null references plans(id),
 plan_snapshot jsonb not null, amount_minor bigint not null, currency text not null default 'NGN', status text not null default 'pending' check(status in ('pending','paid','failed','reversed')), payment_method text not null check(payment_method in ('kora','wallet')), idempotency_key text unique not null, created_at timestamptz not null default now(), paid_at timestamptz
);
create table payments(
 id uuid primary key default gen_random_uuid(), order_id uuid references orders(id), wallet_topup_id uuid, provider text not null, provider_reference text unique not null, status text not null check(status in ('pending','succeeded','failed','reversed')), webhook_event_id text unique, amount_minor bigint not null, currency text not null default 'NGN', created_at timestamptz not null default now(), verified_at timestamptz
);
create table wallet_topups(
 id uuid primary key default gen_random_uuid(), user_id uuid not null references users(id), wallet_id uuid not null references wallets(id), amount_minor bigint not null check(amount_minor>0), status text not null default 'pending' check(status in ('pending','succeeded','failed','reversed')), provider_reference text unique not null, created_at timestamptz not null default now(), settled_at timestamptz
);
create table subscriptions(
 id uuid primary key default gen_random_uuid(), user_id uuid not null references users(id), order_id uuid unique not null references orders(id), starts_at timestamptz not null, expires_at timestamptz not null, status text not null default 'active' check(status in ('active','expired','suspended')), speed_policy_snapshot jsonb not null
);
