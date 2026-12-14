import { z } from "zod";
import { current, member, staff, audit } from "./access.js";
import { sql, check } from "./core.js";
import { page, type App } from "./http.js";
import { Fields, Shell, date } from "./ui.js";
import { support } from "./operations.js";
const message = z
  .string()
  .trim()
  .min(3)
  .max(1500)
  .refine((s) => !/(?:[0-9a-f][ -]?){32}/i.test(s), "Remove coupon codes before sending.");
export function supportRoutes(app: App) {
  app.get("/terms", async (_, res) =>
    page(
      res,
      <main className="panel">
        <h1>Service terms and privacy</h1>
        <p>Demo only. Use fictional information. No real charges, coverage or internet access.</p>
        <p>
          Unlimited data is subject to capacity. Devices share the plan speed. The clock starts when
          payment is verified. No transfers after a claim. Renew after expiry.
        </p>
        <p>
          Wallet credit applies only to Eshiet services. No cash withdrawal, peer transfers or routine
          voluntary refunds. Report failed service or disputes to support. Statutory rights remain in
          place.
        </p>
        <p>
          We use contact details for account access and service messages, transaction records for
          reconciliation and pseudonymous device identifiers for access. Marketing is optional. Withdraw
          consent in Profile. Contact support about privacy or deletion.
        </p>
        <a href="/support">Support</a> · <a href="/register">Create account</a>
      </main>,
      "Terms and privacy",
    ),
  );
  app.get("/support", async (req, res) => {
    const u = await current(req);
    const rows = u
      ? await sql`select * from support_requests where user_id=${u.id} order by created_at desc`
      : [];
    return page(
      res,
      <Shell title="Help and support">
        <h2>How do I get connected?</h2>
        <p>
          Sign in and verify your email. Open the <a href="/portal">demo portal</a> on the intended
          device, connect to a simulated site and claim one coupon. Real coverage is pending a hardware
          pilot.
        </p>
        <h2>Changed phone or private address?</h2>
        <p>
          Try reconnecting from the original device. Contact support for review. Claims cannot be moved.
        </p>
        <a href="/terms">Terms and privacy</a>
        <h2>Get help</h2>
        {u ? (
          <form className="form" method="post">
            <Fields csrf={req.cookies.eshiet_csrf} />
            <label>
              Describe the issue without passwords, payment details or codes
              <textarea name="message" required minLength={3} maxLength={1500} />
            </label>
            <button className="button">Open support request</button>
          </form>
        ) : (
          <a href="/login">Log in to contact support</a>
        )}
        {rows.map((r) => (
          <article key={r.id}>
            <small>{date(r.created_at)}</small>
            <p>{r.message}</p>
            {r.reply ?? "Awaiting review"}
          </article>
        ))}
      </Shell>,
      "Support",
    );
  });
  app.post("/support", async (req, res) => {
    const u = await member(req);
    const d = z.object({ message }).parse(req.body);
    await sql`insert into support_requests(user_id,message) values(${u.id},${d.message})`;
    return res.redirect("/support", 303);
  });
  app.post("/admin/reply", async (req, res) => {
    const u = await staff(req, support);
    const d = z.object({ id: z.uuid(), reply: message }).parse(req.body);
    await sql.begin(async (tx) => {
      const rows =
        await tx`update support_requests set reply=${d.reply},closed_at=now() where id=${d.id} and closed_at is null returning id`;
      check(rows.length, "Request already closed.", 409);
      await audit(tx, u.id, "close ticket", d.id, "Resolution recorded", req.id);
    });
    return res.redirect("/admin", 303);
  });
}
