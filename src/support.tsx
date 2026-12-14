import { z } from "zod";
import { current, member, staff, audit } from "./access.js";
import { sql, check } from "./core.js";
import { page, type App } from "./http.js";
import { Fields, Shell, date } from "./ui.js";
import { support } from "./operations.js";
import { ArrowLeft, BookOpen, Mail, MessageCircle, Phone } from "lucide-react";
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
      <Shell title="Help & Support" hideTitle>
        <section className="support-page">
          <header className="simple-page-header"><a href="/dashboard" aria-label="Back"><ArrowLeft /></a><h2>Help &amp; Support</h2><span /></header>
          <h3>Chat</h3>
          <div className="support-option-card"><span className="response-badge">Avg. response time: 1 min</span><a href="/coming-soon"><span className="support-icon chat"><MessageCircle /></span><span><strong>Support Chat</strong><small>Start a conversation on live chat</small></span></a><a href="/coming-soon"><span className="support-icon whatsapp"><MessageCircle /></span><span><strong>WhatsApp</strong><small>Start a conversation on WhatsApp</small></span></a></div>
          <h3>Call</h3>
          <div className="support-option-card support-contact"><span className="response-badge">Avg. response time: 2 min</span><strong>Eshiet Network Support</strong><a className="support-action" href="/coming-soon"><Phone /> Call</a></div>
          <h3>Email</h3>
          <div className="support-option-card support-contact"><span className="response-badge">Avg. response time: 12 hrs</span><strong>support@eshiet.network</strong><a className="support-action" href="mailto:support@eshiet.network"><Mail /> Email</a></div>
          <h3>Support</h3>
          <div className="support-portal-card"><BookOpen /><div><strong>Eshiet Support Portal</strong><p>Read articles and FAQs about payments, coupons and connecting your device.</p><a href="/coming-soon">Read now ›</a></div></div>
          <h3 id="form">Contact support</h3>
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
        </section>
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
