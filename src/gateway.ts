import { randomUUID } from "node:crypto";
import { check, config, hash, matches, sign, sql, token } from "./core.js";
import type { Client } from "./coupons.js";

type Decision = "authorized" | "pending" | "denied";
export interface NetworkGateway {
  verifyPortalSession(context: string, session: string, user: string): Promise<Client>;
  authorizeClient(client: Client, id: string): Promise<Decision>;
  getSessionStatus(client: Client): Promise<Decision>;
  revokeClient(id: string): Promise<void>;
  healthCheck(gateway: string): Promise<boolean>;
}
const mac = (value: string) => sign(value, config.GATEWAY_KEY);
function seal(value: string) {
  return `${value}.${mac(value)}`;
}
function open(value: string) {
  const [data, sig, ...extra] = value.split(".");
  return data && sig && !extra.length && matches(mac(data), sig) ? data : null;
}
export function fairShare(cap: number, demand: number[]) {
  const allocation = demand.map(() => 0);
  let remaining = cap;
  for (const i of demand.map((_, i) => i).sort((a, b) => demand[a] - demand[b])) {
    const n = demand.filter((_, i) => allocation[i] === 0 && demand[i] > 0).length;
    if (!n) break;
    allocation[i] = Math.min(Math.max(0, demand[i]), remaining / n);
    remaining -= allocation[i];
  }
  return allocation;
}
export class MockGateway implements NetworkGateway {
  async issueSession(gateway: string, session: string, user: string, cookie?: string) {
    const [row] =
      await sql`select site_id from gateways g join sites s on s.id=g.site_id where g.id=${gateway} and g.omada_ap_mac is null and s.active and mode<>'offline'`;
    check(row, "No gateway connection. Try another demo site.", 409);
    const device = open(cookie ?? "") || token();
    const client: Client = {
      identity: mac(`device:${device}`),
      gateway,
      site: row.site_id,
      user,
      nonce: randomUUID(),
      expires: Date.now() + 300000,
    };
    return {
      device: seal(device),
      context: seal(
        Buffer.from(JSON.stringify({ ...client, session: hash(session) })).toString("base64url"),
      ),
    };
  }
  async verifyPortalSession(context: string, session: string, user: string) {
    const data = open(context);
    check(data, "Connect to the demo gateway first.", 403);
    const client = JSON.parse(Buffer.from(data, "base64url").toString()) as Client & { session: string };
    check(
      client.user === user && client.expires > Date.now() && client.session === hash(session),
      "Reconnect to renew your gateway session.",
      403,
    );
    return client;
  }
  async healthCheck(gateway: string) {
    const [row] =
      await sql`select g.id from gateways g join sites s on s.id=g.site_id where g.id=${gateway} and s.active and mode='online'`;
    return !!row;
  }
  async authorizeClient(c: Client, id: string): Promise<Decision> {
    return sql.begin(async (tx) => {
      // Recheck the entitlement after reserving it. The binding survives a timeout.
      const [row] = await tx`select s.id from subscriptions s join coupons q on q.subscription_id=s.id
          join coupon_redemptions r on r.coupon_id=q.id where r.id=${id} for update of s,q`;
      if (!row || c.expires <= Date.now()) return "denied";
      const [v] =
        await tx`select v.*,g.mode,g.site_id,s.ceiling_mbps from coupon_device_status v join devices d on v.device_id=d.id
 join users u on u.id=v.claimant join gateways g on g.id=${c.gateway} join sites s on s.id=g.site_id
 where v.id=${id} and v.claimant=${c.user} and d.identity_hash=${c.identity} and s.id=${c.site} and s.active and u.status='active' and v.state in ('pending','authorized') for share of g,s,u`;
      if (!v) return "denied";
      const decision = v.mode === "online" ? "authorized" : v.mode === "denied" ? "denied" : "pending";
      const cap = Math.min(v.speed_policy_snapshot.mbps, v.ceiling_mbps ?? Infinity);
      await tx`insert into network_sessions(coupon_id,redemption_id,gateway_id,nonce,aggregate_mbps,decision)
 values(${v.coupon_id},${id},${c.gateway},${c.nonce},${cap},${decision}) on conflict(redemption_id,nonce) do update set decision=excluded.decision,checked_at=clock_timestamp(),aggregate_mbps=excluded.aggregate_mbps`;
      await tx`update coupon_redemptions set state=${decision === "authorized" ? "authorized" : "pending"} where id=${id}`;
      await tx`update devices set last_seen_at=now() where id=${v.device_id}`;
      if (v.mode === "online") await tx`update gateways set last_seen_at=now() where id=${c.gateway}`;
      return decision;
    });
  }
  async getSessionStatus(c: Client): Promise<Decision> {
    const [row] =
      await sql`select v.id from coupon_device_status v join devices d on v.device_id=d.id where v.claimant=${c.user} and d.identity_hash=${c.identity} and v.state in ('pending','authorized') order by v.expires_at desc limit 1`;
    return row ? this.authorizeClient(c, row.id) : "denied";
  }
  async revokeClient(id: string) {
    await sql`update coupons set revoked=true where id=(select coupon_id from coupon_redemptions where id=${id})`;
  }
}
export const gateway = new MockGateway();
