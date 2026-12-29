import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";
import { check, sign, sql, type Tx } from "./core.js";
import { formatCouponCode, generateCouponCode, normalizeCouponCode } from "./coupon-code.js";
import { sendCoupon } from "./email.js";

const key = Buffer.from(sign("coupon encryption v1"), "hex");
const digest = (code: string) => sign(`coupon lookup:${normalizeCouponCode(code)}`);
export async function issue(tx: Tx, subscription: string, deviceLimit: number) {
  check([1, 2].includes(deviceLimit), "A coupon must allow one or two devices.");
  await tx`select id from subscriptions where id=${subscription} for update`;
  const [existing] = await tx`select id from coupons where subscription_id=${subscription} limit 1`;
  if (existing) return;
  const code = generateCouponCode();
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key, iv);
  cipher.setAAD(Buffer.from(subscription));
  const bytes = Buffer.concat([iv, cipher.update(code), cipher.final(), cipher.getAuthTag()]);
  await tx`insert into coupons(subscription_id,code_hash,ciphertext,suffix,device_limit,issuance_version)
      values(${subscription},${digest(code)},${bytes.toString("base64")},${code.slice(-4)},${deviceLimit},2)`;
}
function reveal(encoded: string, subscription: string) {
  const bytes = Buffer.from(encoded, "base64");
  const cipher = createDecipheriv("aes-256-gcm", key, bytes.subarray(0, 12));
  cipher.setAAD(Buffer.from(subscription));
  cipher.setAuthTag(bytes.subarray(-16));
  return formatCouponCode(Buffer.concat([cipher.update(bytes.subarray(12, -16)), cipher.final()]).toString());
}
export async function couponForOrder(order: string) {
  const [row] = await sql<{
    subscription_id: string;
    ciphertext: string;
    plan_name: string;
    device_limit: number;
    expires_at: Date;
    email: string;
    delivered_at: Date | null;
  }[]>`select c.subscription_id,c.ciphertext,c.device_limit,c.delivered_at,
    s.expires_at,s.speed_policy_snapshot->>'name' as plan_name,u.normalized_email as email
    from orders o join subscriptions s on s.order_id=o.id
    join coupons c on c.subscription_id=s.id join users u on u.id=s.user_id
    where o.id=${order} and o.status='paid' limit 1`;
  if (!row) return null;
  return { ...row, code: reveal(row.ciphertext, row.subscription_id) ?? "" };
}
export async function deliverCouponForOrder(order: string) {
  const coupon = await couponForOrder(order);
  if (!coupon || coupon.delivered_at) return;
  const delivery = await sendCoupon(coupon.email, coupon.plan_name, coupon.code, coupon.device_limit);
  if (!delivery.sandbox)
    await sql`update coupons set delivered_at=now() where subscription_id=${coupon.subscription_id} and delivered_at is null`;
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
      device_limit: number;
      devices_used: number;
      devices_remaining: number;
      plan_name: string;
    }[]
  >`select v.id,v.subscription_id,v.state,v.expires_at,c.ciphertext,c.suffix,v.device_limit,v.devices_used,v.devices_remaining,
    v.speed_policy_snapshot->>'name' as plan_name from coupon_status v join coupons c using(id)
 where v.owner=${user} order by v.expires_at desc,c.id`;
  return rows.map(({ ciphertext, ...r }) => ({
    ...r,
    code: ["expired", "revoked"].includes(r.state) ? null : reveal(ciphertext, r.subscription_id),
  }));
}
export const subscriptions = (user: string) =>
  sql`select id,starts_at,expires_at,speed_policy_snapshot as plan,case when expires_at<=now() then 'expired' else status end as state from subscriptions where user_id=${user} order by starts_at desc`;
export const devices = (user: string) =>
  sql`select v.id,v.coupon_id,v.state,v.expires_at,left(d.id::text,8) as alias,d.last_seen_at from coupon_device_status v join devices d on v.device_id=d.id where v.claimant=${user} order by d.last_seen_at desc`;
export type Client = {
  identity: string;
  gateway: string;
  site: string;
  nonce: string;
  user: string | null;
  expires: number;
};
export async function reserve(code: string, client: Client) {
  return sql.begin(async (tx) => {
    const [row] =
      await tx`select c.id from coupons c join subscriptions s on s.id=c.subscription_id where c.code_hash=${digest(code)} for update of s,c`;
    check(row, "Invalid coupon.", 404);
    const [v] = await tx`select * from coupon_status where id=${row.id}`;
    check(!["expired", "revoked"].includes(v.state), "This coupon is expired or revoked.", 409);
    const [site] =
      await tx`select g.id from gateways g join sites s on s.id=g.site_id where g.id=${client.gateway} and s.id=${client.site} and s.active and g.mode<>'offline' for share`;
    check(site && client.expires > Date.now(), "Gateway session unavailable.", 403);
    const [device] =
      await tx`insert into devices(identity_hash) values(${client.identity}) on conflict(identity_hash) do update set last_seen_at=now() returning id`;
    const [other] =
      await tx`select id from coupon_redemptions where coupon_id=${v.id} and device_id=${device.id}`;
    if (other) {
      return String(other.id);
    }
    check(v.devices_used < v.device_limit, "All device slots for this coupon are already claimed.", 409);
    const [claim] = await tx`insert into coupon_redemptions(coupon_id,device_id,claimant,gateway_id)
      values(${v.id},${device.id},${client.user},${client.gateway}) returning id`;
    return String(claim.id);
  });
}
