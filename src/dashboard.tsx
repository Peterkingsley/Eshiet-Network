import { Wifi, Ticket, Wallet, Headset, Bell, RefreshCw, Layers, Gift, CircleHelp, MoreHorizontal, PlayCircle, UserRound, ArrowLeft, Download, SlidersHorizontal, ArrowDownLeft, ArrowUpRight } from "lucide-react";
import { current, member } from "./access.js";
import { walletFor } from "./billing.js";
import { subscriptions, purchased, devices } from "./coupons.js";
import { money, plans } from "./core.js";
import { history } from "./payments.js";
import { page, type App } from "./http.js";
import { date, Fields, Shell } from "./ui.js";
export function dashboardRoutes(app: App) {
  app.get("/api/v1/me/subscriptions", async (req) => subscriptions((await member(req)).id));
  app.get("/api/v1/me/devices", async (req) => devices((await member(req)).id));
  app.get("/devices", async (req, res) => {
    const u = await current(req);
    if (!u) return res.redirect("/login");
    const bound = await devices(u.id);
    return page(res, <Shell title="My devices" active="Home"><p>Devices connected to your Eshiet Network subscriptions.</p><h2>My devices</h2>{bound.length ? bound.map((d) => <article key={d.id}>Device {d.alias} · {d.state}<small>Last seen {date(d.last_seen_at)} · Expires {date(d.expires_at)}</small></article>) : <p>No device claims yet.</p>}<a className="button" href="/dashboard">Back to dashboard</a></Shell>, "My devices");
  });
  app.get("/history", async (req, res) => {
    const u = await current(req);
    if (!u) return res.redirect("/login");
    const [payments, subs] = await Promise.all([history(u.id), subscriptions(u.id)]);
    return page(res, <Shell title="Transaction history" active="Home"><section className="transaction-page"><header className="transaction-header"><a href="/dashboard" aria-label="Back"><ArrowLeft /></a><h2>Transactions</h2><span><Download /><SlidersHorizontal /></span></header><div className="transaction-tabs"><b>Past</b><span>Upcoming</span></div><h3>Recent activity</h3><div className="transaction-card">{payments.length ? payments.map((p) => { const credit = p.status === "succeeded" && p.label === "Wallet funding"; return <article className="transaction-row" key={p.provider_reference}><span className={`transaction-icon ${credit ? "credit" : "debit"}`}>{credit ? <ArrowDownLeft /> : <ArrowUpRight />}</span><div><strong>{p.label}</strong><small>{credit ? "Wallet funding" : "Subscription payment"}</small></div><div className={`transaction-amount ${credit ? "credit" : "debit"}`}><b>{credit ? "+" : "-"}{money(Number(p.amount_minor))}</b><small>{credit ? "Credit" : "Debit"}</small></div></article>; }) : <p>No transactions yet.</p>}</div><h3>Subscriptions</h3><div className="transaction-card">{subs.length ? subs.map((s) => <article className="transaction-row" key={s.id}><span className="transaction-icon debit"><Wifi /></span><div><strong>{s.plan.name}</strong><small>{s.state} · {date(s.starts_at)}</small></div><div className="transaction-amount debit"><b>-{money(s.plan.price)}</b><small>Debit</small></div></article>) : <p>No subscriptions yet.</p>}</div></section></Shell>, "Transaction history");
  });
  app.get("/dashboard", async (req, res) => {
    const u = await current(req);
    if (!u) return res.redirect("/login");
    const [wallet, subs, coupons, offers] = await Promise.all([
      walletFor(u.id),
      subscriptions(u.id),
      purchased(u.id),
      plans(),
    ]);
    const active = subs.find((s) => s.state === "active");
    return page(
      res,
      <Shell title={`Hello, ${u.full_name.split(" ")[0]}.`} active="Home">
        <div className="dashboard-top-actions">
          <a href="/notifications" aria-label="Notifications"><Bell size={21} /></a>
          <a href="/support" aria-label="Support"><Headset size={21} /></a>
        </div>
        <section className="reference-dashboard" aria-label="Eshiet Network home">
          <header className="reference-profile">
            <div className="reference-avatar">{u.full_name.slice(0, 1).toUpperCase()}</div>
            <div><strong>Hello, {u.full_name.split(" ")[0]}</strong><small>{u.phone_e164}</small></div>
            <a href="/notifications" aria-label="Notifications"><Bell aria-hidden /></a><a href="/support" aria-label="Support"><Headset aria-hidden /></a><a href="/profile" aria-label="Profile"><UserRound aria-hidden /></a>
          </header>
          <section className="reference-banners" aria-label="Promotions">
            <a className="reference-banner banner-one" href="/buy"><small>ESHiet NETWORK</small><b>Stay connected.<br />Choose your plan.</b><span>View plans →</span></a>
            <a className="reference-banner banner-two" href="/wallet"><small>WALLET SANDBOX</small><b>Fund your wallet<br />in seconds.</b><span>Open wallet →</span></a>
            <a className="reference-banner banner-three" href="/portal"><small>COMMUNITY WI-FI</small><b>Claim access<br />on your device.</b><span>Open portal →</span></a>
          </section>
          <div className="reference-dots"><span className="sr-only">Banner 1 of 3</span><b /><i /><i /></div>
          <div className="reference-balance"><span>Wallet balance</span><strong>{money(wallet.balance)}</strong><a href="/wallet"><RefreshCw size={18} aria-hidden /></a></div>
          <div className="reference-services-heading"><b>Services</b><a href="/dashboard#services">Edit</a></div>
          <div id="services" className="reference-services">
            {([["Claim coupon", "/portal", Ticket], ["My devices", "/devices", Wifi], ["History", "/history", Layers], ["Support", "/support", Headset], ["Plans", "/buy", Gift], ["Wallet", "/wallet", Wallet], ["Profile", "/profile", UserRound], ["More", "/coming-soon", MoreHorizontal]] as const).map(([label, href, Icon]) => <a href={href} key={label}><span><Icon /></span><b>{label}</b></a>)}
          </div>
          <div className="reference-heading"><i /> <h2>Marketplace</h2> <i /></div>
          <div className="reference-tabs"><b>Hot</b><span>Plans</span><span>Fun</span><span>Finance</span></div>
          <div className="reference-marketplace">
            {[
              ["Daily plan", "₦700", "/buy"], ["Weekly plan", "₦3,500", "/buy"], ["Monthly plan", "₦10,000", "/buy"], ["Wallet", "Fund", "/wallet"],
              ["My devices", "Access", "/devices"], ["Support", "Help", "/support"], ["Marketplace", "Soon", "/marketplace"], ["Profile", "Account", "/profile"],
            ].map(([label, meta, href], index) => <a href={href} key={label}><span className={`market-icon market-icon-${index + 1}`}>{index < 3 ? <Wifi /> : index === 3 ? <Wallet /> : index === 5 ? <CircleHelp /> : index === 7 ? <UserRound /> : <Gift />}</span><b>{label}</b><small>{meta}</small></a>)}
          </div>
          <div className="reference-fab"><a href="/buy" aria-label="Quick actions"><MoreHorizontal size={27} /></a></div>
          <nav className="reference-bottom-nav" aria-label="Mobile navigation"><a className="active" href="/dashboard"><span><Wifi /></span>Home</a><a href="/coming-soon"><span><PlayCircle /></span>Play</a><a href="/support"><span><CircleHelp /></span>Help</a><a href="/profile"><span><MoreHorizontal /></span>More</a></nav>
        </section>
        <section className="ribbon">
          <div>
            <h2>
              One plan.
              <br />
              Stay connected.
            </h2>
          </div>
          <Wifi aria-hidden strokeWidth={1.8} />
        </section>
        <div className="tiles">
          <article>
            <Wallet aria-hidden /> Wallet balance<strong>{money(wallet.balance)}</strong>
            {wallet.frozen && <p>Frozen for review</p>}
            <a href="/wallet">Fund wallet</a>
          </article>
          <article>
            <Wifi aria-hidden /> Subscription<strong>{active?.plan.name ?? "No active plan"}</strong>
            {active ? (
              <small>
                <span className="countdown" data-countdown={new Date(active.expires_at).toISOString()}>Calculating time left…</span>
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
          <a href="/devices" className="button outline">
            My devices
          </a>
          <a href="/history" className="button outline">
            History
          </a>
        </div>
        <section id="get-started" className="onboarding">
          <div>
            <h2>Your connection, in three steps.</h2>
          </div>
          <ol>
            <li><b>1</b><span><strong>Choose a plan</strong></span></li>
            <li><b>2</b><span><strong>Fund your wallet</strong></span></li>
            <li><b>3</b><span><strong>Claim your coupon</strong></span></li>
          </ol>
        </section>
        <section id="coupons">
          <h2>My coupons</h2>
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
        <section id="available-plans">
          <h2>Available plans</h2>
          <div className="plan-mini-grid">
            {offers.map((plan) => (
              <article key={plan.id}>
                <span className="plan-kicker">{plan.days === 1 ? "24 HOURS" : `${plan.days} DAYS`}</span>
                <h3>{plan.name}</h3>
                <strong>{money(plan.price)}</strong>
                <small>{plan.coupons} coupon{plan.coupons === 1 ? "" : "s"}</small>
                {wallet.balance >= plan.price ? (
                  <form method="post" action="/orders/wallet">
                    <Fields csrf={req.cookies.eshiet_csrf} />
                    <input type="hidden" name="planId" value={plan.id} />
                    <input type="hidden" name="version" value={plan.version} />
                    <button className="button compact" type="submit">Purchase</button>
                  </form>
                ) : (
                  <a className="button compact" href="/wallet">Fund wallet</a>
                )}
              </article>
            ))}
          </div>
        </section>
        <section id="market">
          <h2>Marketplace</h2>
          <article className="support-card"><b>Marketplace is coming soon</b><p>Community offers, delivery and local services will be added after the connectivity MVP.</p><a href="/marketplace">See what’s planned →</a></article>
        </section>
      </Shell>,
      "Dashboard",
    );
  });
}
