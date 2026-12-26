import { z } from "zod";
import { Bell, LockKeyhole, LogOut, Share2 } from "lucide-react";
import { current, member } from "./access.js";
import { check, hash, passwordHash, passwordMatches, plans, sql } from "./core.js";
import { page, type App } from "./http.js";
import { date, Details, Empty, Fields, Shell } from "./ui.js";
import { money } from "./core.js";
export function accountRoutes(app: App) {
  app.get("/settings", async (req, res) => {
    const u = await current(req);
    if (!u) return res.redirect("/login");
    return page(
      res,
      <Shell title="Settings" active="Profile">
        <p className="page-intro">Make your account work for you.</p>
        <div className="link-list">
          <a href="/profile">Personal details &amp; email preferences →</a>
          <a href="/settings/security">Password &amp; security →</a>
          <a href="/notifications">Account notifications →</a>
          <a href="/devices">Connected devices →</a>
          <a href="/support">Help &amp; support →</a>
          <a href="/terms">Terms &amp; privacy →</a>
          <a href="/logout">Log out →</a>
        </div>
      </Shell>,
      "Settings",
    );
  });
  app.get("/settings/security", async (req, res) => {
    const u = await current(req);
    if (!u) return res.redirect("/login");
    const { updated } = z.object({ updated: z.string().optional() }).parse(req.query);
    const sessions =
      await sql`select created_at,expires_at from sessions where user_id=${u.id} and revoked_at is null and expires_at>now() order by created_at desc`;
    return page(
      res,
      <Shell title="Security settings" active="Profile">
        <p className="page-intro">Keep your account protected.</p>
        {updated && (
          <p className="notice" role="status">
            Password updated. Your other sessions have been signed out.
          </p>
        )}
        <section className="card">
          <LockKeyhole aria-hidden />
          <h2>Change password</h2>
          <form className="form" method="post" action="/settings/password">
            <Fields csrf={req.cookies.eshiet_csrf} />
            <label>
              Current password
              <input
                type="password"
                name="current_password"
                autoComplete="current-password"
                required
                maxLength={128}
              />
            </label>
            <label>
              New password
              <input
                type="password"
                name="password"
                autoComplete="new-password"
                required
                minLength={12}
                maxLength={128}
              />
              <small>At least 12 characters.</small>
            </label>
            <label>
              Confirm new password
              <input
                type="password"
                name="confirm_password"
                autoComplete="new-password"
                required
                minLength={12}
                maxLength={128}
              />
            </label>
            <button className="button">Update password</button>
          </form>
        </section>
        <Details
          rows={[
            ["Email verification", u.email_verified_at ? "Verified" : "Pending"],
            ["Active sessions", sessions.length],
          ]}
        />
        <form method="post" action="/settings/sessions">
          <Fields csrf={req.cookies.eshiet_csrf} />
          <button className="button outline wide">Sign out other sessions</button>
        </form>
      </Shell>,
      "Security",
    );
  });
  app.post("/settings/password", async (req, res) => {
    const u = await member(req);
    const data = z
      .object({
        current_password: z.string().min(1).max(128),
        password: z.string().min(12).max(128),
        confirm_password: z.string(),
      })
      .parse(req.body);
    check(data.password === data.confirm_password, "New passwords must match.");
    const nextHash = await passwordHash(data.password);
    await sql.begin(async (tx) => {
      const [record] = await tx`select password_hash from users where id=${u.id} for update`;
      check(
        await passwordMatches(data.current_password, record.password_hash),
        "Current password is incorrect.",
        400,
      );
      await tx`update users set password_hash=${nextHash},updated_at=now() where id=${u.id}`;
      await tx`update sessions set revoked_at=now() where user_id=${u.id} and token_hash<>${hash(req.cookies.eshiet_session ?? "")} and revoked_at is null`;
    });
    return res.redirect("/settings/security?updated=1", 303);
  });
  app.post("/settings/sessions", async (req, res) => {
    const u = await member(req);
    await sql`update sessions set revoked_at=now() where user_id=${u.id} and token_hash<>${hash(req.cookies.eshiet_session ?? "")} and revoked_at is null`;
    return res.redirect("/settings/security", 303);
  });
  app.get("/logout", async (req, res) => {
    const u = await current(req);
    if (!u) return res.redirect("/login");
    return page(
      res,
      <Shell title="Log out" active="Profile">
        <section className="empty-state">
          <span className="empty-icon">
            <LogOut aria-hidden size={30} />
          </span>
          <h2>See you again soon.</h2>
          <p>Are you sure you want to log out of your account on this device?</p>
          <form method="post" action="/logout">
            <Fields csrf={req.cookies.eshiet_csrf} />
            <button className="button wide">Log out</button>
          </form>
          <a className="text-link" href="/profile">
            Stay signed in
          </a>
        </section>
      </Shell>,
      "Log out",
    );
  });
  app.get("/notifications", async (req, res) => {
    const u = await current(req);
    if (!u) return res.redirect("/login");
    const events =
      await sql`select 'payment' as kind,p.provider_reference as reference,p.status,p.created_at from payments p left join orders o on o.id=p.order_id left join wallet_topups t on t.id=p.wallet_topup_id where coalesce(o.user_id,t.user_id)=${u.id} union all select 'support',id::text,case when closed_at is null then 'open' else 'replied' end,coalesce(closed_at,created_at) from support_requests where user_id=${u.id} order by created_at desc limit 50`;
    return page(
      res,
      <Shell title="Notifications" active="Home">
        {events.length ? (
          events.map((e) => (
            <a
              className="card row-link"
              href={e.kind === "support" ? `/support/${e.reference}` : `/payments/${e.reference}`}
              key={`${e.kind}-${e.reference}`}
            >
              <Bell aria-hidden />
              <span>
                <strong>
                  {e.kind === "support" ? "Support request" : "Payment update"} · {e.status}
                </strong>
                <small>{date(e.created_at)}</small>
              </span>
              <span>→</span>
            </a>
          ))
        ) : (
          <Empty title="You're all caught up">Your payment and support updates will appear here.</Empty>
        )}
      </Shell>,
      "Notifications",
    );
  });
  app.get("/request-data", async (req, res) => {
    const u = await current(req);
    if (!u) return res.redirect("/login");
    const offers = await plans();
    const { plan } = z.object({ plan: z.uuid().optional() }).parse(req.query);
    const selected = offers.find((p) => p.id === plan);
    const request = selected
      ? `Could you gift me an Eshiet Network ${selected.name} unlimited data coupon (${money(selected.price)})? You can choose a plan at /buy and share an unclaimed coupon with me.`
      : "";
    return page(
      res,
      <Shell title="Request data" active="Home">
        <p className="page-intro">Ask someone you know to share a data coupon with you.</p>
        <section className="card">
          <h2>Choose the plan to request</h2>
          <form className="form" method="get">
            <label>
              Data plan
              <select name="plan" defaultValue={plan}>
                {offers.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} · {money(p.price)}
                  </option>
                ))}
              </select>
            </label>
            <button className="button">Prepare request</button>
          </form>
        </section>
        {selected && (
          <section className="card">
            <h2>Your request is ready</h2>
            <p data-request-text="">{request}</p>
            <button className="button wide" data-share-request="" type="button">
              <Share2 aria-hidden size={18} />
              Share request
            </button>
            <p role="status" data-share-status="" />
          </section>
        )}
        <p className="notice">
          This shares a request message. It does not debit a wallet or claim a coupon. When you receive a
          coupon, claim it on this device.
        </p>
        <a className="text-link" href="/portal">
          I have a coupon →
        </a>
      </Shell>,
      "Request data",
    );
  });
}
