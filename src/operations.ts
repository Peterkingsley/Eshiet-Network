import { z } from "zod";
import { check, config, sql, type Tx } from "./core.js";
import { audit, staff } from "./access.js";
import { lockWallet } from "./billing.js";
import type { App } from "./http.js";

export const reason = z.string().trim().min(3).max(300);
export const support = ["admin", "support"],
  network = ["admin", "operator"];
const byId = z.object({ id: z.uuid() });
async function approve(tx: Tx, id: string, actor: string, request: string) {
  const [row] = await tx`select * from adjustment_requests where id=${id} for update`;
  check(row, "Unknown adjustment.", 404);
  if (row.approver) return;
  check(
    row.requester !== actor || Math.abs(row.amount) <= (config.APPROVAL_THRESHOLD ?? 0),
    "Another administrator must approve.",
    403,
  );
  const w = await lockWallet(tx, row.customer);
  check(!w.frozen && w.balance + row.amount >= 0, "Frozen or insufficient funds.", 409);
  await tx`insert into wallet_ledger_entries(wallet_id,amount_minor,entry_type,source_type,source_id,idempotency_key)
 values(${w.id},${row.amount},'adjustment','exception',${id},${`exception:${id}`})`;
  await tx`update adjustment_requests set approver=${actor},approved_at=now() where id=${id}`;
  await audit(
    tx,
    actor,
    "adjustment approved",
    id,
    row.reason,
    request,
    w.balance,
    w.balance + row.amount,
  );
}
export function operations(app: App) {
  app.post("/admin/adjustments", async (req, res) => {
    const u = await staff(req);
    const d = z
      .object({
        key: z.uuid(),
        customer: z.uuid(),
        amount: z.coerce
          .number()
          .int()
          .min(-1e9)
          .max(1e9)
          .refine((x) => x !== 0),
        reason,
      })
      .parse(req.body);
    await sql.begin(async (tx) => {
      const rows = await tx`insert into adjustment_requests(id,customer,amount,reason,requester)
 select ${d.key},id,${d.amount},${d.reason},${u.id} from users where id=${d.customer} and role='customer' on conflict do nothing returning id`;
      check(rows.length, "Duplicate request or invalid customer.", 409);
      await audit(tx, u.id, "adjustment requested", d.key, d.reason, req.id, null, {
        customer: d.customer,
        amount: d.amount,
      });
      if (Math.abs(d.amount) <= (config.APPROVAL_THRESHOLD ?? 0)) await approve(tx, d.key, u.id, req.id);
    });
    return res.redirect("/admin#exceptions", 303);
  });
  app.post("/admin/approve", async (req, res) => {
    const u = await staff(req);
    const { id } = byId.parse(req.body);
    await sql.begin((tx) => approve(tx, id, u.id, req.id));
    return res.redirect("/admin#exceptions", 303);
  });
  app.post("/admin/preview", async (req, res) => {
    const u = await staff(req);
    const d = z
      .object({
        key: z.uuid(),
        kind: z.enum(["extension", "free time"]),
        days: z.coerce.number().int().min(1).max(365),
        scope: z.enum(["selected", "all"]),
        ids: z.union([z.uuid(), z.array(z.uuid())]).optional(),
        reason,
      })
      .parse(req.body);
    const ids = [...new Set([d.ids ?? []].flat())];
    check(d.scope === "all" || ids.length, "Select at least one active subscription.");
    await sql.begin(async (tx) => {
      const created =
        await tx`insert into promotions(id,actor,kind,days,reason) values(${d.key},${u.id},${d.kind},${d.days},${d.reason}) on conflict do nothing returning id`;
      if (!created.length) return;
      const rows =
        await tx`insert into subscription_adjustments(batch,subscription_id,previous_expiry,new_expiry)
 select ${d.key},s.id,s.expires_at,s.expires_at+${d.days * 24}*interval '1 hour' from subscriptions s join users u on u.id=s.user_id
 where s.status='active' and u.status='active' and s.expires_at>now() and (${d.scope === "all"} or s.id=any(${ids}::uuid[])) returning subscription_id`;
      check(
        rows.length && (d.scope === "all" || rows.length === ids.length),
        "No eligible targets or stale selection.",
        409,
      );
      await audit(tx, u.id, "preview", d.key, d.reason, req.id, null, {
        count: rows.length,
        days: d.days,
        kind: d.kind,
      });
    });
    return res.redirect(`/admin/preview/${d.key}`, 303);
  });
  app.post("/admin/confirm", async (req, res) => {
    const u = await staff(req);
    const { id } = byId.parse(req.body);
    await sql.begin(async (tx) => {
      const [batch] =
        await tx`select *,confirm_before>now() as fresh from promotions where id=${id} and actor=${u.id} for update`;
      check(batch, "Unknown preview.", 404);
      if (batch.confirmed_at) return;
      check(batch.fresh, "Preview expired. Preview again.", 409);
      const [expected] =
        await tx`select count(*)::int n from subscription_adjustments where batch=${id}`;
      const updated =
        await tx`update subscriptions s set expires_at=a.new_expiry from subscription_adjustments a, users u
 where a.batch=${id} and s.id=a.subscription_id and s.expires_at=a.previous_expiry and s.status='active' and s.expires_at>clock_timestamp() and u.id=s.user_id and u.status='active' returning s.id`;
      check(updated.length === expected.n, "Eligibility changed. Preview again.", 409);
      await tx`update promotions set confirmed_at=now() where id=${id}`;
      await audit(tx, u.id, batch.kind, id, batch.reason, req.id, null, {
        count: updated.length,
        days: batch.days,
      });
    });
    return res.redirect(`/admin/preview/${id}`, 303);
  });
  app.post("/admin/accounts/:id/:action", async (req, res) => {
    const { id, action } = byId
      .extend({ action: z.enum(["suspend", "restore", "role"]) })
      .parse(req.params);
    const u = await staff(req, action === "role" ? ["admin"] : support);
    const d = z
      .object({ reason, role: z.enum(["customer", "support", "operator", "admin"]).optional() })
      .parse(req.body);
    await sql.begin(async (tx) => {
      const [old] = await tx`select role,status from users where id=${id} for update`;
      check(
        old && id !== u.id && (old.role === "customer" || u.role === "admin"),
        "Cannot change this account.",
        403,
      );
      if (action === "role") {
        check(d.role, "Choose a role.");
        await tx`update users set role=${d.role} where id=${id}`;
      } else
        await tx`update users set status=${action === "suspend" ? "suspended" : "active"} where id=${id}`;
      await tx`update sessions set revoked_at=now() where user_id=${id} and revoked_at is null`;
      await audit(tx, u.id, action, id, d.reason, req.id, old, action === "role" ? d.role : action);
    });
    return res.redirect("/admin", 303);
  });
  app.post("/admin/network", async (req, res) => {
    const u = await staff(req, network);
    const d = z
      .object({
        id: z.uuid().optional(),
        name: z.string().trim().min(2).max(80),
        mode: z.enum(["online", "offline", "timeout", "denied"]),
        public_address: z.string().trim().max(200).optional(),
        ceiling: z.union([z.literal(""), z.coerce.number().int().positive().max(100000)]),
        active: z.literal("on").optional(),
        reason,
      })
      .parse(req.body);
    await sql.begin(async (tx) => {
      const [before] =
        await tx`select s.*,g.mode from sites s join gateways g on g.site_id=s.id where g.id=${d.id ?? null} for update`;
      if (d.id) check(before, "Unknown site.", 404);
      const [site] = before
        ? await tx`update sites set name=${d.name},public_address=${d.public_address === undefined ? before.public_address : d.public_address || null},active=${!!d.active},ceiling_mbps=${d.ceiling || null},version=version+1 where id=${before.id} returning id`
        : await tx`insert into sites(name,public_address,ceiling_mbps,active) values(${d.name},${d.public_address || null},${d.ceiling || null},${!!d.active}) returning id`;
      if (before)
        await tx`update gateways set name=${`${d.name} simulator`},mode=${d.mode} where id=${d.id ?? null}`;
      else
        await tx`insert into gateways(site_id,name,mode) values(${site.id},${`${d.name} simulator`},${d.mode})`;
      await audit(tx, u.id, "site policy", site.id, d.reason, req.id, before ?? null, d);
    });
    return res.redirect("/admin#sites", 303);
  });
  app.post("/admin/revoke", async (req, res) => {
    const u = await staff(req);
    const { id, reason: why } = byId.extend({ reason }).parse(req.body);
    await sql.begin(async (tx) => {
      const changed =
        await tx`update coupons set revoked=true where id=${id} and not revoked returning id`;
      check(changed.length, "Coupon unavailable.", 409);
      await audit(tx, u.id, "revoke coupon", id, why, req.id, false, true);
    });
    return res.redirect("/admin", 303);
  });
}
