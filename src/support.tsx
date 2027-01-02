import { z } from "zod";
import { current, member, staff, audit } from "./access.js";
import { config, local, sql, check } from "./core.js";
import { page, type App } from "./http.js";
import { Details, Empty, Fields, Shell, date } from "./ui.js";
import { support } from "./operations.js";
import { BookOpen, MessageCircle } from "lucide-react";
const message = z
  .string()
  .trim()
  .min(3)
  .max(1500)
  .refine(
    (s) => !/(?:[0-9a-f][ -]?){32}|\b(?:[2-9a-hj-np-z]{4}[- ]){2}[2-9a-hj-np-z]{4}\b/i.test(s),
    "Remove coupon codes before sending.",
  );
export function supportRoutes(app: App) {
  app.get("/terms", async (_, res) =>
    page(
      res,
      <main className="panel">
        <h1>Service terms and privacy</h1>
        {local && config.PAYMENT_PROVIDER === "mock" ? <p>Demo only. Use fictional information. No real charges, coverage or internet access.</p> : <p>Eshiet data bundles provide internet access within our supported coverage areas.</p>}
        <p>
          Unlimited data is subject to capacity. Performance may vary by location. The clock starts when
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
  app.get("/help", async (_req, res) =>
    page(
      res,
      <Shell title="Help center">
        <p className="page-intro">A little help to keep you connected.</p>
        <div className="faq-list">
          {[
            [
              "How do I fund my wallet?",
              "Open Fund from your wallet, enter an amount and complete payment. Your wallet is credited only when payment is verified. Funding does not buy a plan.",
            ],
            [
              "How many coupons do I get?",
              "Every purchase generates one coupon code. Daily allows one device; Weekly and Monthly allow two devices using the same code. Reconnecting a registered device does not use another slot.",
            ],
            [
              "When does my plan start?",
              "Validity starts when your payment is verified, not when a coupon is claimed. Renew after the current plan expires.",
            ],
            [
              "How do I claim a coupon?",
              local && config.PAYMENT_PROVIDER === "mock" ? "Open Claim coupon on the device you want to connect, select an available test site, then enter your code." : "Join Eshiet Network on the device you want to connect, open the network sign-in page and enter your coupon. Use the same code to reconnect that device.",
            ],
            [
              "My activation is pending. What next?",
              "Return to the claim screen on the same device and retry activation. Contact support if it stays pending.",
            ],
            [
              "Can I withdraw my wallet balance?",
              "Wallet credit is for Eshiet services. Cash withdrawals and peer transfers are unavailable.",
            ],
            [
              "Is this a live internet service?",
              local && config.PAYMENT_PROVIDER === "mock" ? "The local simulator does not provide internet access." : "Internet access is provided within Eshiet Network coverage. Join Eshiet Network and use the connection page to activate a valid bundle.",
            ],
          ].map(([q, a]) => (
            <details key={q}>
              <summary>{q}</summary>
              <p>{a}</p>
            </details>
          ))}
        </div>
        <a className="button" href="/support">
          Still need help?
        </a>
      </Shell>,
      "Help center",
    ),
  );
  app.get("/support", async (req, res) => {
    const u = await current(req);
    const rows = u
      ? await sql`select id,message,created_at,closed_at from support_requests where user_id=${u.id} order by created_at desc`
      : [];
    return page(
      res,
      <Shell title="Help & support" active="Profile">
        <p className="page-intro">Let's get you back to what matters.</p>
        <a className="card row-link" href="/help">
          <BookOpen aria-hidden />
          <span>
            <strong>Find an answer</strong>
            <small>Payments, plans, coupons and devices</small>
          </span>
          <span>→</span>
        </a>
        <section className="card">
          <MessageCircle aria-hidden />
          <h2>Contact support</h2>
          <p>Tell us what happened. Never include passwords, full card details or coupon codes.</p>
          {u ? (
            <form className="form" method="post">
              <Fields csrf={req.cookies.eshiet_csrf} />
              <label>
                How can we help?
                <textarea name="message" required minLength={3} maxLength={1500} rows={5} />
              </label>
              <button className="button">Open support request</button>
            </form>
          ) : (
            <a className="button" href="/login">
              Log in to contact support
            </a>
          )}
        </section>
        {u && (
          <section>
            <h2>Your support requests</h2>
            {rows.length ? (
              rows.map((r) => (
                <a className="card row-link" key={r.id} href={`/support/${r.id}`}>
                  <span>
                    <strong>
                      {r.message.slice(0, 85)}
                      {r.message.length > 85 ? "…" : ""}
                    </strong>
                    <small>{date(r.created_at)}</small>
                  </span>
                  <b>{r.closed_at ? "Replied" : "Open"}</b>
                </a>
              ))
            ) : (
              <Empty title="No support requests yet">Any requests you open will appear here.</Empty>
            )}
          </section>
        )}
      </Shell>,
      "Support",
    );
  });
  app.get("/support/:id", async (req, res) => {
    const u = await current(req);
    if (!u) return res.redirect("/login");
    const { id } = z.object({ id: z.uuid() }).parse(req.params);
    const [ticket] = await sql`select * from support_requests where id=${id} and user_id=${u.id}`;
    check(ticket, "Support request not found.", 404);
    return page(
      res,
      <Shell title="Support request" active="Profile">
        <Details
          rows={[
            ["Reference", ticket.id],
            ["Opened", date(ticket.created_at)],
            ["Status", ticket.closed_at ? "Replied" : "Awaiting review"],
          ]}
        />
        <article className="card">
          <h2>Your message</h2>
          <p className="preserve-lines">{ticket.message}</p>
        </article>
        <article className="card">
          <h2>Support response</h2>
          <p className="preserve-lines">
            {ticket.reply ?? "Your request is awaiting review. A response will appear here."}
          </p>
        </article>
        <a className="button outline" href="/support">
          Back to support
        </a>
      </Shell>,
      "Support ticket",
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
