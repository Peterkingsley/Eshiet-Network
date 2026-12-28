alter table gateways add column omada_ap_mac text unique;
alter table gateways add column omada_ssid text;

with site as (
  insert into sites(name, active) values ('Ecosystem One', true)
  on conflict(name) do update set name = excluded.name returning id
)
insert into gateways(site_id, name, mode, omada_ap_mac, omada_ssid)
select id, 'Building Omada', 'online', '10:5A:95:52:0E:52', 'Building' from site
on conflict(name) do update set
  site_id = excluded.site_id,
  omada_ap_mac = excluded.omada_ap_mac,
  omada_ssid = excluded.omada_ssid;
