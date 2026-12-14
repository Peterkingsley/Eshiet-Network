import { Wifi, Ticket, Wallet, ArrowUpRight } from "lucide-react";
import { current, member } from "./access.js";
import { walletFor } from "./billing.js";
import { subscriptions, purchased, devices } from "./coupons.js";
import { money } from "./core.js";
import { page, type App } from "./http.js";
import { date, Shell } from "./ui.js";
export function dashboardRoutes(app: App) {
  app.get("/api/v1/me/subscriptions", async (req) => subscriptions((await member(req)).id));
  app.get("/api/v1/me/devices", async (req) => devices((await member(req)).id));
  app.get("/dashboard", async (req, res) => {
    const u = await current(req);
    if (!u) return res.redirect("/login");
    const [wallet, subs, coupons, bound] = await Promise.all([
      walletFor(u.id),
      subscriptions(u.id),
      purchased(u.id),
      devices(u.id),
    ]);
    const active = subs.find((s) => s.state === "active");
    return page(
      res,
      <Shell title={`Hello, ${u.full_name.split(" ")[0]}.`} active="Home">
        <div className="identity">
          {u.phone_e164} ·{" "}
          {u.email_verified_at ? "Verified" : <a href="/resend-verification">Verify your email</a>}{" "}
          {u.role !== "customer" && <a href="/admin"> · Staff tools</a>}
        </div>
        <section className="ribbon">
          <div>
            <small>COMMUNITY WI-FI · DEMO</small>
            <h2>
              One plan.
              <br />
              Stay connected.
            </h2>
            <a href="/buy">
              Explore plans <ArrowUpRight size={16} />
            </a>
          </div>
          <Wifi aria-hidden strokeWidth={1.8} />
        </section>
        <div className="tiles">
          <article>
            <Wallet aria-hidden /> Wallet balance<strong>{money(wallet.balance)}</strong>
            {wallet.frozen && <p>Frozen for review</p>}
            <a href="/wallet">Fund wallet &amp; view history →</a>
          </article>
          <article>
            <Wifi aria-hidden /> Subscription<strong>{active?.plan.name ?? "No active plan"}</strong>
            {active ? (
              <small>
                Expires {date(active.expires_at)} · {active.plan.mbps} Mbps shared
              </small>
            ) : (
              <a href="/buy">Buy subscription →</a>
            )}
          </article>
        </div>
        <div className="quick-actions">
          <a href="/portal" className="button">
            <Ticket size={20} /> Claim coupon
          </a>
          <a href="#devices" className="button outline">
            My devices
          </a>
        </div>
        <section id="coupons">
          <h2>My coupons</h2>
          <p>
            Claim on the device you’ll use. Share an unused code privately to give it to someone else.
            Claims are permanent.
          </p>
          {!coupons.length && <p>Your codes will appear here after payment.</p>}
          {coupons.map((c) => (
            <article key={c.id}>
              <b>
                {c.state === "authorized"
                  ? "Claimed · simulated access"
                  : c.state === "pending"
                    ? "Claimed · pending activation"
                    : c.state}
              </b>
              <small>Expires {date(c.expires_at)}</small>
              {c.code ? (
                <div className="coupon">
                  <code>{c.code}</code>
                  <button className="button compact" data-copy="" aria-live="polite">
                    Copy
                  </button>
                </div>
              ) : (
                <small>•••• {c.suffix}</small>
              )}
            </article>
          ))}
        </section>
        <section id="devices">
          <h2>My devices</h2>
          {bound.length ? (
            bound.map((d) => (
              <article key={d.id}>
                Device {d.alias} · {d.state}
                <small>
                  Last seen {date(d.last_seen_at)} · Expires {date(d.expires_at)}
                </small>
              </article>
            ))
          ) : (
            <p>No device claims yet.</p>
          )}
        </section>
        <section id="subscriptions">
          <h2>Subscriptions</h2>
          {!subs.length && <a href="/buy">Choose a plan →</a>}
          {subs.map((s) => (
            <article key={s.id}>
              {s.plan.name} · {s.state} · {money(s.plan.price)}
              <small>
                {date(s.starts_at)} – {date(s.expires_at)} · {s.plan.mbps} Mbps shared
              </small>
            </article>
          ))}
        </section>
        <section id="market">
          <h2>Marketplace</h2>
          <p>Local services are coming soon.</p>
        </section>
      </Shell>,
      "Dashboard",
    );
  });
}
