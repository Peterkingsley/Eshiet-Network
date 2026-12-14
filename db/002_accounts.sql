create table users(
 id uuid primary key default gen_random_uuid(),
 full_name text not null check(length(full_name) between 2 and 120),
 normalized_email text unique not null check(position('@' in normalized_email)>1),
 phone_e164 text not null check(length(phone_e164) between 7 and 20),
 password_hash text not null,
 email_verified_at timestamptz,
 status text not null default 'active' check(status in ('active','suspended')),
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now()
);
create table sessions(
 id uuid primary key default gen_random_uuid(), user_id uuid not null references users(id) on delete cascade,
 token_hash text unique not null, csrf_hash text not null, expires_at timestamptz not null,
 created_at timestamptz not null default now(), revoked_at timestamptz
);
create index sessions_user_idx on sessions(user_id) where revoked_at is null;
create table email_verification_tokens(
 id uuid primary key default gen_random_uuid(), user_id uuid not null references users(id) on delete cascade,
 token_hash text unique not null, expires_at timestamptz not null, used_at timestamptz,
 created_at timestamptz not null default now()
);
create table password_reset_tokens(
 id uuid primary key default gen_random_uuid(), user_id uuid not null references users(id) on delete cascade,
 token_hash text unique not null, expires_at timestamptz not null, used_at timestamptz,
 created_at timestamptz not null default now()
);
create table marketing_consents(
 id uuid primary key default gen_random_uuid(), user_id uuid not null references users(id) on delete cascade,
 channel text not null default 'email', consented boolean not null, source text not null,
 notice_version text not null, created_at timestamptz not null default now(), withdrawn_at timestamptz
);
create index marketing_consents_user_idx on marketing_consents(user_id, created_at desc);
