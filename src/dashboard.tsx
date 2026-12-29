import { Check, Download, Share2, Smartphone, Ticket, Wifi } from "lucide-react";
import { z } from "zod";
import { current, member } from "./access.js";
import { walletFor } from "./billing.js";
import { subscriptions, purchased, devices } from "./coupons.js";
import { check, money, plans, sql, deviceLimit } from "./core.js";
import { history, ledger } from "./payments.js";
import { balanceText, duration, MobileWallet, TransactionRows } from "./product-ui.js";
import { page, type App } from "./http.js";
import { date, Details, Empty, Shell, Status } from "./ui.js";
import { IncomingRequests } from "./data-requests.js";

export function CouponList({ coupons }: { coupons: Awaited<ReturnType<typeof purchased>> }) {
  return (
    <section id="coupons">
      <header className="section-heading">
        <h2>My coupons</h2>
        <a href="/portal">Claim coupon →</a>
      </header>
      {!coupons.length && (
        <Empty title="Your connection starts here" href="/buy" action="Choose a plan">
          Buy a plan to receive your coupon code.
        </Empty>
      )}
      <div className="coupon-grid">
        {coupons.map((c) => (
          <article className="coupon-card" key={c.id}>
            <header className="section-heading">
              <h3>
                <Ticket aria-hidden size={18} /> {c.plan_name} coupon
              </h3>
              <Status value={c.state} />
            </header>
            <small>Expires {date(c.expires_at)}</small>
            <p>
              {c.devices_used} of {c.device_limit} device slots used · {c.devices_remaining} remaining
            </p>
            {c.code ? (
              <div className="coupon">
                <code>{c.code}</code>
                <button className="button compact outline" data-copy="" aria-live="polite">
                  Copy
                </button>
              </div>
            ) : (
              <p>•••• {c.suffix}</p>
            )}
            {["unclaimed", "partial"].includes(c.state) ? (
              <a className="button" href="/portal">
                {c.devices_used ? "Claim on another device" : "Claim on this device"}
              </a>
            ) : (
              <a href={c.state === "pending" ? "/portal" : "/devices"}>
                {c.state === "pending" ? "Retry activation" : "View devices"} →
              </a>
            )}
          </article>
        ))}
      </div>
      {coupons.length > 0 && (
        <p className="muted">
          Each purchase gives you one code. Daily connects one device; weekly and monthly connect two.
          Enter the same code on each device. Reconnecting an existing device does not use another slot.
        </p>
      )}
    </section>
  );
}
export function dashboardRoutes(app: App) {
  app.get("/api/v1/me/coupons", async (req) => purchased((await member(req)).id));
  app.get("/api/v1/me/subscriptions", async (req) => subscriptions((await member(req)).id));
  app.get("/api/v1/me/devices", async (req) => devices((await member(req)).id));
  app.get("/dashboard", async (req, res) => {
    const u = await current(req);
    if (!u) return res.redirect("/login");
    const [wallet, entries, subs, coupons] = await Promise.all([
      walletFor(u.id),
      ledger(u.id),
      subscriptions(u.id),
      purchased(u.id),
    ]);
    const active = subs.find((s) => s.state === "active");
    const incomingRequests = await IncomingRequests({ user: u.id, csrf: req.cookies.eshiet_csrf });
    return page(
      res,
      <Shell title="Wallet" active="Home" hideTitle className="dashboard-page">
        {incomingRequests}
        <div className="dashboard-layout">
          <MobileWallet
            name={u.full_name}
            balance={wallet.balance}
            frozen={wallet.frozen}
            entries={entries}
          />
          <div className="dashboard-secondary">
            <section className="card subscription-card">
              <Wifi aria-hidden />
              <p className="eyebrow">YOUR CONNECTION</p>
              <h2>{active ? `${active.plan.name} unlimited` : "Ready when you are"}</h2>
              {active ? (
                <>
                  <p className="countdown" data-countdown={new Date(active.expires_at).toISOString()}>
                    Expires {date(active.expires_at)}
                  </p>
                  <a href={`/subscriptions/${active.id}`}>Manage subscription →</a>
                </>
              ) : (
                <>
                  <p>Unlimited data. Daily, weekly or monthly. Choose what works for you.</p>
                  <a className="button" href="/buy">
                    Explore plans
                  </a>
                </>
              )}
            </section>
            <div className="link-list">
              <a href="/devices">
                <Smartphone aria-hidden size={18} />
                My devices <span>→</span>
              </a>
              <a href="/history">
                Transaction history <span>→</span>
              </a>
              <a href="/support">
                Help &amp; support <span>→</span>
              </a>
              {u.role !== "customer" && (
                <a href="/admin">
                  Staff dashboard <span>→</span>
                </a>
              )}
            </div>
          </div>
        </div>
        <CouponList coupons={coupons} />
      </Shell>,
      "Wallet",
    );
  });
  app.get("/history", async (req, res) => {
    const u = await current(req);
    if (!u) return res.redirect("/login");
    const query = z
      .object({
        type: z.enum(["all", "funding", "purchases"]).default("all"),
        q: z.string().trim().max(100).default(""),
      })
      .parse(req.query);
    const [entries, payments] = await Promise.all([ledger(u.id), history(u.id)]);
    const filtered = entries.filter(
      (e) =>
        (query.type === "all" ||
          e.entry_type === (query.type === "funding" ? "topup_credit" : "purchase_debit")) &&
        `${e.source_id} ${e.entry_type} ${money(Number(e.amount_minor))} ${date(e.created_at)}`
          .toLowerCase()
          .includes(query.q.toLowerCase()),
    );
    const credits = entries.reduce((s, e) => s + Math.max(0, Number(e.amount_minor)), 0);
    const debits = entries.reduce((s, e) => s + Math.abs(Math.min(0, Number(e.amount_minor))), 0);
    return page(
      res,
      <Shell title="Transaction history" active="Home">
        <p className="page-intro">Your deposits and bundle purchases, all in one place.</p>
        <nav className="segmented" aria-label="Transaction filters">
          {[
            ["all", "All"],
            ["funding", "Funding"],
            ["purchases", "Purchases"],
          ].map(([value, label]) => (
            <a
              key={value}
              href={`/history?type=${value}&q=${encodeURIComponent(query.q)}`}
              aria-current={query.type === value ? "page" : undefined}
            >
              {label}
            </a>
          ))}
        </nav>
        <form className="search-form" method="get">
          <input type="hidden" name="type" value={query.type} />
          <label className="sr-only" htmlFor="transaction-search">
            Search transactions
          </label>
          <input
            id="transaction-search"
            type="search"
            name="q"
            placeholder="Search reference, amount or date"
            defaultValue={query.q}
          />
          <button className="button compact">Search</button>
        </form>
        <div className="summary-grid">
          <article>
            <span>Total funded &amp; credited</span>
            <strong>{money(credits)}</strong>
          </article>
          <article>
            <span>Total spent &amp; debited</span>
            <strong>{money(debits)}</strong>
          </article>
        </div>
        <section className="card">
          <h2>Completed transactions</h2>
          {filtered.length ? (
            <TransactionRows entries={filtered} />
          ) : (
            <Empty title="No transactions found" href="/history" action="Clear filters">
              Your matching transactions will appear here.
            </Empty>
          )}
        </section>
        {query.type === "all" && payments.some((p) => p.status !== "succeeded") && (
          <section>
            <h2>Payment updates</h2>
            {payments
              .filter((p) => p.status !== "succeeded")
              .map((p) => (
                <a
                  className="card row-link"
                  key={p.provider_reference}
                  href={`/payments/${p.provider_reference}`}
                >
                  <span>
                    {p.label}
                    <small>{date(p.created_at)}</small>
                  </span>
                  <Status value={p.status} />
                  <b>{money(Number(p.amount_minor))}</b>
                </a>
              ))}
          </section>
        )}
      </Shell>,
      "Transaction history",
    );
  });
  app.get("/transactions/:id", async (req, res) => {
    const u = await current(req);
    if (!u) return res.redirect("/login");
    const { id } = z.object({ id: z.uuid() }).parse(req.params);
    const [entry] =
      await sql`select * from (select l.*,sum(amount_minor) over(order by l.created_at,l.id) as balance_after from wallet_ledger_entries l join wallets w on w.id=l.wallet_id where w.user_id=${u.id}) e where e.id=${id}`;
    check(entry, "Transaction not found.", 404);
    const [payment] =
      await sql`select p.provider_reference,p.provider,p.status,p.review,p.amount_minor as total,t.fee_minor from payments p join wallet_topups t on t.id=p.wallet_topup_id where t.user_id=${u.id} and t.id=${entry.source_id} and ${entry.entry_type}='topup_credit'`;
    const credit = Number(entry.amount_minor) > 0;
    const amount = Math.abs(Number(entry.amount_minor));
    const receiptRows: [string, string][] = [
      ["Reference", payment?.provider_reference ?? entry.source_id],
      [
        "Payment method",
        entry.entry_type === "purchase_debit"
          ? "Eshiet wallet"
          : payment?.provider === "mock"
            ? "Simulated payment"
            : (payment?.provider ?? "Wallet adjustment"),
      ],
      ["Date", date(entry.created_at)],
      ["Amount", balanceText(amount)],
      ["Fee", payment ? balanceText(Number(payment.fee_minor ?? 0)) : "No wallet transaction fee"],
      [credit ? "Total credited" : "Total debit", balanceText(amount)],
    ];
    if (payment) receiptRows.push(["Total paid", balanceText(Number(payment.total))]);
    return page(
      res,
      <Shell title="Transaction details" active="Home" className="receipt-page">
        <section className="receipt-hero">
          <span className="status">{credit ? "↓ Credit" : "↑ Debit"}</span>
          <strong className="amount">{balanceText(amount)}</strong>
          <Status
            value={
              payment?.review
                ? "under_review"
                : payment?.status === "reversed"
                  ? "reversed"
                  : "completed"
            }
          />
          <p>{date(entry.created_at)}</p>
        </section>
        <section className="card">
          <ol className="payment-progress">
            {[
              "Initiated",
              "Processed",
              entry.entry_type === "topup_credit"
                ? "Wallet credited"
                : entry.entry_type === "purchase_debit"
                  ? "Plan purchased"
                  : "Wallet adjusted",
            ].map((label) => (
              <li key={label}>
                <span>
                  <Check aria-hidden size={18} />
                </span>
                {label}
              </li>
            ))}
          </ol>
        </section>
        <a className="notice row-link" href="/support">
          Need help with this transaction? <span>→</span>
        </a>
        <div className="receipt-actions">
          <button type="button" data-share-receipt="">
            <Share2 aria-hidden />
            Share
          </button>
          <button type="button" data-print="">
            <Download aria-hidden />
            Download
          </button>
          <a href={credit ? "/wallet" : "/buy"}>
            <Wifi aria-hidden />
            {credit ? "Fund again" : "View plans"}
          </a>
        </div>
        <section className="card">
          <div className="summary-grid">
            <div>
              <span>Balance before</span>
              <strong>{balanceText(Number(entry.balance_after) - Number(entry.amount_minor))}</strong>
            </div>
            <div>
              <span>Balance after</span>
              <strong>{balanceText(Number(entry.balance_after))}</strong>
            </div>
          </div>
          <Details rows={receiptRows} />
        </section>
        <a className="button wide" href="/history">
          Back to history
        </a>
        <p className="muted center" role="status" data-share-status="" />
      </Shell>,
      "Transaction receipt",
    );
  });
  app.get("/coupons", async (req, res) => {
    const u = await current(req);
    if (!u) return res.redirect("/login");
    return page(
      res,
      <Shell title="My coupons" active="Home">
        <p className="page-intro">Your data coupons and activation status.</p>
        <CouponList coupons={await purchased(u.id)} />
      </Shell>,
      "My coupons",
    );
  });
  app.get("/devices", async (req, res) => {
    const u = await current(req);
    if (!u) return res.redirect("/login");
    const bound = await devices(u.id);
    return page(
      res,
      <Shell title="My devices" active="Home">
        <p className="page-intro">Manage the devices you have connected.</p>
        {bound.length ? (
          <div className="card-grid">
            {bound.map((d) => (
              <a href={`/devices/${d.id}`} key={d.id} className="card device-card">
                <Smartphone aria-hidden />
                <h2>Device {d.alias}</h2>
                <Status value={d.state} />
                <p>Expires {date(d.expires_at)}</p>
                <small>Last seen {date(d.last_seen_at)}</small>
              </a>
            ))}
          </div>
        ) : (
          <Empty title="No devices connected" href="/portal" action="Claim a coupon">
            Claim your coupon on the device you want to connect.
          </Empty>
        )}
        <p className="notice">
          Coupons are permanently linked to the device used to claim them. Contact support if you need
          help.
        </p>
      </Shell>,
      "My devices",
    );
  });
  app.get("/devices/:id", async (req, res) => {
    const u = await current(req);
    if (!u) return res.redirect("/login");
    const { id } = z.object({ id: z.uuid() }).parse(req.params);
    const d = (await devices(u.id)).find((d) => d.id === id);
    check(d, "Device not found.", 404);
    return page(
      res,
      <Shell title="Device details" active="Home">
        <section className="plan-summary">
          <Smartphone aria-hidden size={40} />
          <h2>Device {d.alias}</h2>
          <Status value={d.state} />
        </section>
        <Details
          rows={[
            ["Last seen", date(d.last_seen_at)],
            ["Access expires", date(d.expires_at)],
            ["Status", d.state],
          ]}
        />
        <a className="button wide" href="/portal">
          Reconnect this device
        </a>
        <a className="text-link" href="/support">
          Get help
        </a>
      </Shell>,
      "Device details",
    );
  });
  app.get("/subscriptions", async (req, res) => {
    const u = await current(req);
    if (!u) return res.redirect("/login");
    const subs = await subscriptions(u.id);
    return page(
      res,
      <Shell title="My subscriptions" active="Order">
        <p className="page-intro">Your plans, validity and connection details.</p>
        {subs.length ? (
          subs.map((s) => (
            <a className="card row-link" key={s.id} href={`/subscriptions/${s.id}`}>
              <span>
                <strong>{s.plan.name} unlimited</strong>
                <small>Expires {date(s.expires_at)}</small>
              </span>
              <Status value={s.state} />
              <span>→</span>
            </a>
          ))
        ) : (
          <Empty title="Your next connection awaits" href="/buy" action="Explore plans">
            Choose a daily, weekly or monthly unlimited plan.
          </Empty>
        )}
      </Shell>,
      "Subscriptions",
    );
  });
  app.get("/subscriptions/:id", async (req, res) => {
    const u = await current(req);
    if (!u) return res.redirect("/login");
    const { id } = z.object({ id: z.uuid() }).parse(req.params);
    const s = (await subscriptions(u.id)).find((s) => s.id === id);
    check(s, "Subscription not found.", 404);
    return page(
      res,
      <Shell title="Subscription details" active="Order">
        <section className="plan-summary">
          <Wifi aria-hidden size={36} />
          <h2>{s.plan.name} unlimited</h2>
          <Status value={s.state} />
          {s.state === "active" && (
            <p className="countdown" data-countdown={new Date(s.expires_at).toISOString()}>
              Expires {date(s.expires_at)}
            </p>
          )}
        </section>
        <Details
          rows={[
            ["Started", date(s.starts_at)],
            ["Expires", date(s.expires_at)],
            ["Device limit", deviceLimit(s.plan)],
            ["Shared speed", `${s.plan.mbps} Mbps`],
          ]}
        />
        {s.state === "active" ? (
          <p className="notice">Your plan is active. Renewal becomes available after expiry.</p>
        ) : s.state === "suspended" ? (
          <p className="notice">Access is suspended. Contact support to review your account.</p>
        ) : (
          <a className="button wide" href="/buy">
            Renew your plan
          </a>
        )}
        <div className="link-list">
          <a href="/coupons">View coupons →</a>
          <a href="/devices">My devices →</a>
          <a href="/support">Contact support →</a>
        </div>
      </Shell>,
      "Subscription details",
    );
  });
  app.get("/plans/:id", async (req, res) => {
    const { id } = z.object({ id: z.uuid() }).parse(req.params);
    const p = (await plans()).find((p) => p.id === id);
    check(p, "Plan unavailable.", 404);
    return page(
      res,
      <Shell title={`${p.name} unlimited`} active="Home">
        <section className="plan-summary">
          <Wifi aria-hidden size={36} />
          <h2>Make every day connected.</h2>
          <strong className="amount">{money(p.price)}</strong>
          <p>Unlimited data for {duration(p.days)}</p>
        </section>
        <Details
          rows={[
            ["Duration", duration(p.days)],
            ["Coupon codes", 1],
            ["Device limit", deviceLimit(p)],
            ["Shared speed", `${p.mbps} Mbps`],
            ["Starts", "When payment is verified"],
          ]}
        />
        <p className="notice">
          {deviceLimit(p) === 1
            ? "One coupon for one device."
            : "One coupon for two different devices. Enter the same code on each device."}{" "}
          Connect at an available Eshiet Wi-Fi site. Renew after expiry.
        </p>
        <a className="button wide" href={`/buy/confirm?planId=${p.id}`}>
          Choose {p.name}
        </a>
      </Shell>,
      `${p.name} plan`,
    );
  });
  app.get("/orders", async (req, res) => {
    const u = await current(req);
    if (!u) return res.redirect("/login");
    const orders =
      await sql`select id,plan_snapshot,status,amount_minor,created_at from orders where user_id=${u.id} order by created_at desc`;
    return page(
      res,
      <Shell title="Your orders" active="Order">
        <p className="page-intro">All your unlimited data purchases.</p>
        <div className="link-list">
          <a href="/subscriptions">Manage subscriptions →</a>
          <a href="/coupons">Coupon history →</a>
        </div>
        {orders.length ? (
          orders.map((o) => (
            <a className="card row-link" key={o.id} href={`/orders/${o.id}`}>
              <span>
                <strong>{o.plan_snapshot.name} unlimited</strong>
                <small>{date(o.created_at)}</small>
              </span>
              <Status value={o.status} />
              <b>{money(Number(o.amount_minor))}</b>
            </a>
          ))
        ) : (
          <Empty title="No orders yet" href="/buy" action="Browse plans">
            Your purchased plans will appear here. Marketplace is coming soon.
          </Empty>
        )}
      </Shell>,
      "Orders",
    );
  });
  app.get("/orders/:id", async (req, res) => {
    const u = await current(req);
    if (!u) return res.redirect("/login");
    const { id } = z.object({ id: z.uuid() }).parse(req.params);
    const [o] = await sql`select * from orders where id=${id} and user_id=${u.id}`;
    check(o, "Order not found.", 404);
    const [s] = await sql`select id from subscriptions where order_id=${id} and user_id=${u.id}`;
    const coupons = s ? (await purchased(u.id)).filter((c) => c.subscription_id === s.id) : [];
    const [p] = await sql`select provider_reference from payments where order_id=${id}`;
    return page(
      res,
      <Shell title={o.status === "paid" ? "Purchase successful" : "Order details"} active="Order">
        <section className="plan-summary">
          {o.status === "paid" ? (
            <span className="success-icon">
              <Check aria-hidden />
            </span>
          ) : (
            <Wifi aria-hidden size={40} />
          )}
          <h2>{o.plan_snapshot.name} unlimited</h2>
          <strong className="amount">{money(Number(o.amount_minor))}</strong>
          <Status value={o.status} />
          <p>
            {o.status === "paid"
              ? "Your coupon is ready. Use the same code on each device, up to your plan's device limit."
              : "Your coupon will be available once payment is verified."}
          </p>
        </section>
        <Details
          rows={[
            ["Order reference", o.id],
            ["Payment method", o.payment_method],
            ["Placed", date(o.created_at)],
            ["Duration", duration(o.plan_snapshot.days)],
            ["Coupon codes", coupons.length || 1],
            ["Device limit", deviceLimit(o.plan_snapshot)],
          ]}
        />
        {s ? (
          <>
            <CouponList coupons={coupons} />
            <a className="text-link" href={`/subscriptions/${s.id}`}>
              View subscription →
            </a>
          </>
        ) : p ? (
          <a className="button wide" href={`/payments/${p.provider_reference}`}>
            View payment status
          </a>
        ) : (
          <a className="button" href="/buy">
            Choose another plan
          </a>
        )}
      </Shell>,
      "Order details",
    );
  });
}
