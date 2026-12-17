import { Wifi, Ticket, Wallet, Headset, Bell, RefreshCw, Layers, MoreHorizontal, UserRound, ArrowLeft, Download, SlidersHorizontal, ArrowDownLeft, ArrowUpRight } from "lucide-react";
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
    const [wallet, subs, coupons, offers, payments] = await Promise.all([
      walletFor(u.id),
      subscriptions(u.id),
      purchased(u.id),
      plans(),
      history(u.id),
    ]);
    const active = subs.find((s) => s.state === "active");
    return page(
      res,
      <Shell title={`Hello, ${u.full_name.split(" ")[0]}.`} active="Home">
        <section className="mobile-home" aria-label="Eshiet Network mobile home">
          <header className="mobile-home-header"><a className="mobile-brand" href="/dashboard"><span className="mobile-brand-mark">✦</span><strong>Eshiet</strong></a><div><a href="/notifications" aria-label="Notifications"><Bell /></a><a href="/profile" aria-label="Profile"><UserRound /></a></div></header>
          <div className="mobile-balance-heading"><span>Wallet balance</span><a href="/wallet">Fund wallet <span>›</span></a></div>
          <strong className="mobile-balance">{money(wallet.balance)}</strong>
          <div className="mobile-feature-cards">
            <a href="/buy"><span>◌</span><b>Daily plan</b><strong>₦700</strong></a>
            <a href="/buy"><span>◉</span><b>Weekly plan</b><strong>₦3,500</strong></a>
            <a href="/buy"><span>◒</span><b>Monthly plan</b><strong>₦10,000</strong></a>
          </div>
          <div className="mobile-action-strip"><a href="/portal"><span>⌁</span>Claim coupon</a><a href="/wallet"><span>＋</span>Fund wallet</a><a href="/devices"><span>↓</span>Devices</a><a href="/support"><span>•••</span>More</a></div>
          <section className="mobile-transactions"><header><h2>Recent activity</h2><a href="/history">View all ›</a></header>{payments.length ? payments.slice(0, 4).map((p) => <a className="mobile-transaction" href={`/payments/${p.provider_reference}`} key={p.provider_reference}><span className="mobile-transaction-icon">{p.status === "succeeded" ? "↗" : "•"}</span><span><b>{p.label}</b><small>{p.label === "Wallet funding" ? "Wallet funding" : "Subscription payment"}</small></span><strong>{p.status === "succeeded" && p.label === "Wallet funding" ? "+" : "-"}{money(Number(p.amount_minor))}</strong></a>) : <p className="mobile-empty">No transactions yet.</p>}</section>
        </section>
        <div className="dashboard-top-actions">
          <a href="/notifications" aria-label="Notifications"><Bell size={21} /></a>
          <a href="/support" aria-label="Support"><Headset size={21} /></a>
        </div>
        <section className="reference-dashboard" aria-label="Eshiet Network home">
          <header className="reference-profile">
            <a className="reference-avatar" href="/profile" aria-label="Open profile">{u.full_name.slice(0, 1).toUpperCase()}</a>
            <div><strong>Hello, {u.full_name.split(" ")[0]}</strong></div>
            <a href="/notifications" aria-label="Notifications"><Bell aria-hidden /></a><a href="/support" aria-label="Support"><Headset aria-hidden /></a>
          </header>
          <section className="reference-banners" data-carousel aria-label="Promotions">
            <a className="reference-banner banner-one" href="/buy"><small>ESHiet NETWORK</small><b>Stay connected.<br />Choose your plan.</b><span>View plans</span></a>
            <a className="reference-banner banner-two" href="/wallet"><small>WALLET SANDBOX</small><b>Fund your wallet<br />in seconds.</b><span>Open wallet →</span></a>
            <a className="reference-banner banner-three" href="/portal"><small>COMMUNITY WI-FI</small><b>Claim access<br />on your device.</b><span>Open portal →</span></a>
          </section>
          <div className="reference-dots"><span className="sr-only">Banner 1 of 3</span><b /><i /><i /></div>
          <div className="reference-balance"><span>Wallet balance</span><strong>{money(wallet.balance)}</strong><button type="button" data-refresh aria-label="Refresh wallet balance"><RefreshCw size={18} aria-hidden /></button></div>
          <div id="marketplace" className="reference-heading"><i /> <h2>Marketplace</h2> <i /></div>
          <div className="reference-tabs"><b>Hot</b><span>Plans</span><span>Fun</span><span>Finance</span></div>
          <div className="reference-marketplace">
            <a href="/portal"><span className="market-icon market-icon-1"><Ticket /></span><b>Claim coupon</b><small>Open</small></a>
            <a href="/devices"><span className="market-icon market-icon-2"><Wifi /></span><b>My devices</b><small>Open</small></a>
            <a href="/history"><span className="market-icon market-icon-3"><Layers /></span><b>History</b><small>Open</small></a>
            <a href="/buy"><span className="market-icon market-icon-4"><Wifi /></span><b>Daily plan</b><small>₦700</small></a>
            <a href="/buy"><span className="market-icon market-icon-5"><Wifi /></span><b>Weekly plan</b><small>₦3,500</small></a>
            <a href="/buy"><span className="market-icon market-icon-6"><Wifi /></span><b>Monthly plan</b><small>₦10,000</small></a>
            {/* [
              ["Daily plan", "₦700", "/buy"], ["Weekly plan", "₦3,500", "/buy"], ["Monthly plan", "₦10,000", "/buy"], ["Wallet", "Fund", "/wallet"],
              ["My devices", "Access", "/devices"], ["Support", "Help", "/support"], ["Marketplace", "Soon", "/marketplace"], ["Profile", "Account", "/profile"],
            */}
          </div>
          <div className="reference-fab"><a href="/buy" aria-label="Quick actions"><MoreHorizontal size={27} /></a></div>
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
