create extension if not exists pgcrypto;
create table plans(
 id uuid primary key default gen_random_uuid(), name text unique not null,
 price int not null check(price>0), days int not null check(days between 1 and 365),
 coupons int not null check(coupons between 1 and 10), mbps int not null check(mbps>0),
 active boolean not null default true, version int not null default 1,
 currency text not null default 'NGN' check(currency='NGN')
);
insert into plans(name, price, days, coupons, mbps) values
 ('Daily',70000,1,1,9),('Weekly',350000,7,2,9),('Monthly',1000000,30,2,9);
