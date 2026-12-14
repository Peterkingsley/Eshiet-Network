import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";
import { check, sign, sql, type Tx } from "./core.js";

const key = Buffer.from(sign("coupon encryption v1"), "hex");
const digest = (code: string) => sign(`coupon lookup:${code.replace(/[\s-]/g, "").toUpperCase()}`);
export async function issue(tx: Tx, subscription: string, count: number) {
  for (let i = 0; i < count; i++) {
    const code = randomBytes(16).toString("hex").toUpperCase();
    const iv = randomBytes(12);
    const cipher = createCipheriv("aes-256-gcm", key, iv);
    cipher.setAAD(Buffer.from(subscription));
    const bytes = Buffer.concat([iv, cipher.update(code), cipher.final(), cipher.getAuthTag()]);
    await tx`insert into coupons(subscription_id,code_hash,ciphertext,suffix) values(${subscription},${digest(code)},${bytes.toString("base64")},${code.slice(-4)})`;
  }
}
function reveal(encoded: string, subscription: string) {
  const bytes = Buffer.from(encoded, "base64");
  const cipher = createDecipheriv("aes-256-gcm", key, bytes.subarray(0, 12));
  cipher.setAAD(Buffer.from(subscription));
  cipher.setAuthTag(bytes.subarray(-16));
  return Buffer.concat([cipher.update(bytes.subarray(12, -16)), cipher.final()])
    .toString()
    .match(/.{4}/g)
    ?.join("-");
}
export async function purchased(user: string) {
  const rows = await sql<
    {
      id: string;
      subscription_id: string;
      state: string;
      expires_at: Date;
      ciphertext: string;
      suffix: string;
    }[]
  >`select v.id,v.subscription_id,v.state,v.expires_at,c.ciphertext,c.suffix from coupon_status v join coupons c using(id)
 where v.owner=${user} order by v.expires_at desc,c.id`;
  return rows.map(({ ciphertext, ...r }) => ({
    ...r,
    code: ["expired", "revoked"].includes(r.state) ? null : reveal(ciphertext, r.subscription_id),
  }));
}
export const subscriptions = (user: string) =>
  sql`select id,starts_at,expires_at,speed_policy_snapshot as plan,case when expires_at<=now() then 'expired' else status end as state from subscriptions where user_id=${user} order by starts_at desc`;
export const devices = (user: string) =>
  sql`select v.id,v.state,v.expires_at,left(d.id::text,8) as alias,d.last_seen_at from coupon_status v join devices d on v.device_id=d.id where v.claimant=${user} order by d.last_seen_at desc`;
export type Client = {
  identity: string;
  gateway: string;
  site: string;
  nonce: string;
  user: string;
  expires: number;
};
export async function reserve(code: string, client: Client) {
  return sql.begin(async (tx) => {
    const [row] =
      await tx`select c.id from coupons c join subscriptions s on s.id=c.subscription_id where c.code_hash=${digest(code)} for update of s,c`;
    check(row, "Invalid coupon.", 404);
    const [v] = await tx`select * from coupon_status where id=${row.id}`;
    check(v.state === "unclaimed", "This coupon is already claimed, expired or revoked.", 409);
    const [site] =
      await tx`select g.id from gateways g join sites s on s.id=g.site_id where g.id=${client.gateway} and s.id=${client.site} and s.active and g.mode<>'offline' for share`;
    check(site && client.expires > Date.now(), "Gateway session unavailable.", 403);
    const [device] =
      await tx`insert into devices(identity_hash) values(${client.identity}) on conflict(identity_hash) do update set last_seen_at=now() returning id`;
    const [other] =
      await tx`select id from coupon_status where subscription_id=${v.subscription_id} and device_id=${device.id}`;
    check(!other, "Use a different device for this coupon.", 409);
    await tx`insert into coupon_redemptions(coupon_id,device_id,claimant,gateway_id) values(${v.id},${device.id},${client.user},${client.gateway})`;
    return String(v.id);
  });
}
