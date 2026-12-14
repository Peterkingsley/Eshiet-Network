import { z } from "zod";
import { staff, audit } from "./access.js";
import { check, sql } from "./core.js";
import type { App } from "./http.js";
import { reason } from "./operations.js";

// Isolate a disputed payment without fabricating a provider reversal or changing ledger history.
export function disputeRoutes(app: App) {
  app.post("/admin/disputes", async (req, res) => {
    const actor = await staff(req);
    const {
      reference,
      action,
      reason: why,
    } = z
      .object({ reference: z.string().trim().max(100), action: z.enum(["hold", "release"]), reason })
      .parse(req.body);
    const hold = action === "hold";
    await sql.begin(async (tx) => {
      const [p] =
        await tx`select * from payments where provider_reference=${reference} and status='succeeded' for update`;
      check(p, "Select a settled payment.", 409);
      check(
        hold ? p.review === null : p.review === "Dispute hold",
        "Review state changed or requires separate reconciliation.",
        409,
      );
      if (p.wallet_topup_id) {
        const [changed] =
          await tx`update wallets w set frozen=${hold} from wallet_topups t where t.id=${p.wallet_topup_id} and t.wallet_id=w.id and w.frozen<>${hold}
 and not exists(select 1 from payments other join wallet_topups ot on ot.id=other.wallet_topup_id where ot.wallet_id=w.id and other.status='reversed' and other.review is not null) returning w.id`;
        check(changed, "Wallet has another unresolved hold.", 409);
      } else {
        const [changed] =
          await tx`update subscriptions set status=${hold ? "suspended" : "active"} where order_id=${p.order_id} and status=${hold ? "active" : "suspended"} returning id`;
        check(changed, "No eligible subscription.", 409);
      }
      const review = hold ? "Dispute hold" : null;
      await tx`update payments set review=${review} where id=${p.id}`;
      await audit(tx, actor.id, `dispute ${action}`, reference, why, req.id, p.review, review);
    });
    return res.redirect("/admin", 303);
  });
}
