import { z } from "zod";
import { audit, staff } from "./access.js";
import { sql, check, type Plan } from "./core.js";
import { Fields } from "./ui.js";
import type { App } from "./http.js";
export async function PlanEditor(csrf: string | undefined) {
  const rows = await sql<(Plan & { active: boolean })[]>`select * from plans order by days`;
  return (
    <section>
      <h2>Plan settings</h2>
      <div className="tiles">
        {rows.map((p) => (
          <form method="post" action="/admin/plans" className="form" key={p.id}>
            <b>
              {p.name} · v{p.version}
            </b>
            <Fields csrf={csrf} />
            <input type="hidden" name="id" value={p.id} />
            <input type="hidden" name="version" value={p.version} />
            <label>
              Price in kobo
              <input type="number" name="price" min="1" defaultValue={p.price} required />
            </label>
            <label>
              Days
              <input type="number" name="days" defaultValue={p.days} min="1" max="365" required />
            </label>
            <label>
              Device limit (one coupon code per purchase)
              <input type="number" name="coupons" defaultValue={p.coupons} min="1" max="2" required />
            </label>
            <label>
              Shared Mbps
              <input type="number" name="mbps" defaultValue={p.mbps} min="1" required />
            </label>
            <label className="check">
              <input type="checkbox" name="active" defaultChecked={p.active} />
              Active
            </label>
            <label>
              Reason
              <input name="reason" required minLength={3} />
            </label>
            <button className="button">Save new version</button>
          </form>
        ))}
      </div>
    </section>
  );
}
export function planRoutes(app: App) {
  app.post("/admin/plans", async (req, res) => {
    const u = await staff(req);
    const n = z.coerce.number().int().positive().max(1e9);
    const d = z
      .object({
        id: z.uuid(),
        price: n,
        days: n.max(365),
        coupons: n.max(2),
        mbps: n,
        active: z.literal("on").optional(),
        version: n,
        reason: z.string().trim().min(3).max(300),
      })
      .parse(req.body);
    await sql.begin(async (tx) => {
      const [before] =
        await tx`select * from plans where id=${d.id} and version=${d.version} for update`;
      check(before, "Refresh before editing this plan.", 409);
      const [after] =
        await tx`update plans set price=${d.price},days=${d.days},coupons=${d.coupons},mbps=${d.mbps},active=${!!d.active},version=version+1 where id=${d.id} returning *`;
      await audit(tx, u.id, "plan", d.id, d.reason, req.id, before, after);
    });
    return res.redirect("/admin", 303);
  });
}
