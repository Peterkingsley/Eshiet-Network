create table data_requests(
 id uuid primary key default gen_random_uuid(),
 requester_id uuid not null references users(id),
 recipient_id uuid not null references users(id),
 plan_id uuid not null references plans(id),
 status text not null default 'pending' check(status in ('pending','accepted','ignored','fulfilled')),
 fulfilled_order_id uuid unique references orders(id),
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now(),
 check(requester_id<>recipient_id)
);
create index data_requests_recipient_idx on data_requests(recipient_id,created_at desc);
create index data_requests_requester_idx on data_requests(requester_id,created_at desc);
alter table orders add column data_request_id uuid references data_requests(id);
create unique index data_request_open_order_idx on orders(data_request_id)
 where data_request_id is not null and status in ('pending','paid');
