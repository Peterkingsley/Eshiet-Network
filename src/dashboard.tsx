import { Wifi, Ticket, Wallet, ArrowUpRight } from "lucide-react";
import { current, member } from "./access.js";
import { walletFor } from "./billing.js";
import { subscriptions, purchased, devices } from "./coupons.js";
import { money, plans } from "./core.js";
import { page, type App } from "./http.js";
import { date, Shell } from "./ui.js";
export function dashboardRoutes(app: App) {
  app.get("/api/v1/me/subscriptions", async (req) => subscriptions((await member(req)).id));
  app.get("/api/v1/me/devices", async (req) => devices((await member(req)).id));
  app.get("/dashboard", async (req, res) => {
    const u = await current(req);
    if (!u) return res.redirect("/login");
    const [wallet, subs, coupons, bound, offers] = await Promise.all([
      walletFor(u.id),
      subscriptions(u.id),
      purchased(u.id),
      devices(u.id),
      plans(),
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
          <a href="/support" className="button outline">
            Get support
          </a>
        </div>
        <section id="get-started" className="onboarding">
          <div>
            <p className="eyebrow">GET STARTED</p>
            <h2>Your connection, in three steps.</h2>
            <p>Choose a plan, pay securely, then claim your access on the device you want to connect.</p>
          </div>
          <ol>
            <li><b>1</b><span><strong>Choose a plan</strong><small>Daily, weekly or monthly access.</small></span><a href="/buy">View plans →</a></li>
            <li><b>2</b><span><strong>Fund your wallet</strong><small>Use Kora sandbox or your wallet balance.</small></span><a href="/wallet">Open wallet →</a></li>
            <li><b>3</b><span><strong>Claim your coupon</strong><small>Bind access to your current device.</small></span><a href="/portal">Claim access →</a></li>
          </ol>
        </section>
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
        <section id="available-plans">
          <h2>Available plans</h2>
          <div className="plan-mini-grid">
            {offers.map((plan) => (
              <article key={plan.id}>
                <span className="plan-kicker">{plan.days === 1 ? "24 HOURS" : `${plan.days} DAYS`}</span>
                <h3>{plan.name}</h3>
                <strong>{money(plan.price)}</strong>
                <small>{plan.mbps} Mbps shared · {plan.coupons} coupon{plan.coupons === 1 ? "" : "s"}</small>
                <a className="button compact" href={`/buy?plan=${plan.id}`}>Choose plan →</a>
              </article>
            ))}
          </div>
        </section>
        <section id="market">
          <h2>Marketplace</h2>
          <article className="support-card"><b>Need help getting connected?</b><p>Our support team can help with payments, coupons, devices and access.</p><a href="/support">Open support centre →</a></article>
        </section>
      </Shell>,
      "Dashboard",
    );
  });
}
