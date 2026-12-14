alter table users add column if not exists role text not null default 'customer' check(role in ('customer','support','admin'));
create index if not exists users_status_idx on users(status, role);
