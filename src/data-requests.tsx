import { z } from "zod";
import { CheckCircle2 } from "lucide-react";
import { current, verified } from "./access.js";
import { checkout, walletFor } from "./billing.js";
import { check, money, normalizeEmail, plans, sql } from "./core.js";
import { page, type App } from "./http.js";
import { date, Empty, Fields, Shell } from "./ui.js";

type RequestRow = {
  id: string; requester_id: string; recipient_id: string; plan_id: string;
  status: string; created_at: Date; requester_name: string; recipient_name: string;
  plan_name: string; price: number; version: number; days: number;
  order_id: string | null; order_status: string | null; payment_reference: string | null;
};

const requestRows = (user: string) => sql<RequestRow[]>`
 select r.*,sender.full_name as requester_name,receiver.full_name as recipient_name,
 p.name as plan_name,p.price,p.version,p.days,
 o.id as order_id,o.status as order_status,pay.provider_reference as payment_reference
 from data_requests r join users sender on sender.id=r.requester_id
 join users receiver on receiver.id=r.recipient_id join plans p on p.id=r.plan_id
 left join lateral (select id,status from orders where data_request_id=r.id order by created_at desc limit 1) o on true
 left join payments pay on pay.order_id=o.id
 where r.recipient_id=${user} or r.requester_id=${user}
 order by r.created_at desc limit 100`;

export async function IncomingRequests({ user, csrf }: { user: string; csrf: string | undefined }) {
  const incoming = (await requestRows(user)).filter((r) => r.recipient_id === user && ["pending", "accepted"].includes(r.status));
  if (!incoming.length) return null;
  return <section className="card request-inbox" id="data-requests">
    <header className="section-heading"><h2>Data requests</h2><a href="/request-data">View all →</a></header>
    {incoming.slice(0, 3).map((r) => <article className="request-item" key={r.id}>
      <div><strong>{r.requester_name} requested {r.plan_name} data</strong>
        <p>{money(r.price)} · {r.days === 1 ? "24 hours" : `${r.days} days`} · {date(r.created_at)}</p></div>
      {r.status === "pending" ? <div className="request-actions">
        <form method="post" action={`/data-requests/${r.id}/accept`}><Fields csrf={csrf} /><button className="button compact">Accept</button></form>
        <form method="post" action={`/data-requests/${r.id}/ignore`}><Fields csrf={csrf} /><button className="button compact outline">Ignore</button></form>
      </div> : r.status === "accepted" ? <a className="button compact" href={`/data-requests/${r.id}/pay`}>Pay for this plan</a> : <small>Coupon sent</small>}
    </article>)}
  </section>;
}

function sentStatus(status: string) {
  if (status === "fulfilled") return "Paid · coupon issued";
  if (status === "ignored") return "Ignored";
  if (status === "accepted") return "Accepted · awaiting payment";
  return "Awaiting response";
}

export function dataRequestRoutes(app: App) {
  app.get("/request-data", async (req, res) => {
    const u = await current(req);
    if (!u) return res.redirect("/login");
    const [offers, rows] = await Promise.all([plans(), requestRows(u.id)]);
    const sent = rows.filter((r) => r.requester_id === u.id);
    const sentId = (req.query as { sent?: unknown }).sent;
    const justSent = sent.find((r) => r.id === sentId);
    return page(res, <Shell title="Request data" active="Home">
      {justSent ? <section className="card request-success" role="status">
        <CheckCircle2 aria-hidden size={32} />
        <h2>Request sent successfully</h2>
        <p>{justSent.recipient_name} can now accept or ignore your {justSent.plan_name} request.</p>
        <a className="button" href="#sent-requests">Track request</a>
        <a href="/request-data">Send another request</a>
      </section> : <><p className="page-intro">Choose a bundle and ask another Eshiet member to pay for it. Your coupon will be sent to your email after payment.</p>
      <section className="card"><h2>New request</h2>
        <form method="post" action="/request-data" className="form">
          <Fields csrf={req.cookies.eshiet_csrf} />
          <label>Data bundle<select name="planId" required>{offers.map((p) => <option value={p.id} key={p.id}>{p.name} · {money(p.price)}</option>)}</select></label>
          <label>Recipient's email<input name="email" type="email" autoComplete="email" placeholder="friend@example.com" required /></label>
          <button className="button">Send request</button>
        </form>
      </section></>}
      <section className="card" id="sent-requests"><header className="section-heading"><h2>Requests you sent</h2><a href="/request-data#sent-requests">Refresh statuses</a></header>
        {sent.length ? sent.map((r) => <div className="request-item" key={r.id}>
          <div><strong>{r.plan_name} · {money(r.price)}</strong><p>To {r.recipient_name} · {date(r.created_at)}</p></div>
          <span className="request-status" data-state={r.status}>{sentStatus(r.status)}</span>
        </div>) : <Empty title="No requests yet">Your requests will appear here.</Empty>}
      </section>
    </Shell>, "Request data");
  });
  app.post("/request-data", async (req, res) => {
    const u = await verified(req);
    const data = z.object({ planId: z.uuid(), email: z.email() }).parse(req.body);
    const email = normalizeEmail(data.email);
    check(email !== u.normalized_email, "Enter someone else's email address.");
    const [recipient, plan] = await Promise.all([
      sql`select id,status,email_verified_at from users where normalized_email=${email} and guest=false`,
      sql`select id from plans where id=${data.planId} and active`,
    ]);
    check(recipient[0]?.status === "active" && recipient[0]?.email_verified_at, "That email must belong to an active Eshiet member.", 404);
    check(plan[0], "This plan is unavailable.", 404);
    const [created] = await sql`insert into data_requests(requester_id,recipient_id,plan_id) values(${u.id},${recipient[0].id},${data.planId}) returning id`;
    return res.redirect(`/request-data?sent=${created.id}`, 303);
  });
  app.post("/data-requests/:id/:decision", async (req, res) => {
    const u = await verified(req);
    const { id, decision } = z.object({ id: z.uuid(), decision: z.enum(["accept", "ignore"]) }).parse(req.params);
    const [changed] = await sql`update data_requests set status=${decision === "accept" ? "accepted" : "ignored"},updated_at=now()
      where id=${id} and recipient_id=${u.id} and status='pending' returning id`;
    check(changed, "This request is no longer pending.", 409);
    return res.redirect(decision === "accept" ? `/data-requests/${id}/pay` : "/dashboard#data-requests", 303);
  });
  app.get("/data-requests/:id/pay", async (req, res) => {
    const u = await current(req);
    if (!u) return res.redirect("/login");
    const { id } = z.object({ id: z.uuid() }).parse(req.params);
    const [r] = (await requestRows(u.id)).filter((row) => row.id === id && row.recipient_id === u.id);
    check(r, "Request unavailable.", 404);
    const wallet = await walletFor(u.id);
    return page(res, <Shell title="Pay for data request" active="Home">
      <p className="page-intro">You are buying a {r.plan_name} bundle for {r.requester_name}. The coupon will go to their email after payment.</p>
      <section className="card request-checkout"><h2>{r.plan_name} unlimited</h2><strong>{money(r.price)}</strong>
        <p>{r.days === 1 ? "24 hours" : `${r.days} days`} · {r.days === 1 ? "1 device" : "2 devices"}</p>
      </section>
      {r.status === "fulfilled" ? <p className="notice">Payment complete. The coupon was issued to {r.requester_name}.</p>
        : r.status !== "accepted" ? <p className="notice">This request is not available for payment.</p>
        : r.order_status === "pending" && r.payment_reference ? <a className="button" href={`/payments/${r.payment_reference}`}>Continue payment</a>
        : r.order_status === "pending" ? <p className="notice">Payment is being prepared. Please refresh shortly.</p>
        : <div className="request-actions">
          <form method="post" action={`/data-requests/${r.id}/pay`}><Fields csrf={req.cookies.eshiet_csrf} /><input type="hidden" name="method" value="wallet" /><button className="button" disabled={wallet.frozen || wallet.balance < r.price}>Pay {money(r.price)} from wallet</button></form>
          <form method="post" action={`/data-requests/${r.id}/pay`}><Fields csrf={req.cookies.eshiet_csrf} /><input type="hidden" name="method" value="kora" /><button className="button outline">Pay by card or bank</button></form>
        </div>}
      <p className="muted">Wallet balance: {money(wallet.balance)}</p>
    </Shell>, "Pay for data request");
  });
  app.post("/data-requests/:id/pay", async (req, res) => {
    const u = await verified(req);
    const { id } = z.object({ id: z.uuid() }).parse(req.params);
    const { method, key } = z.object({ method: z.enum(["wallet", "kora"]), key: z.uuid() }).parse(req.body);
    const [r] = await sql`select r.plan_id,r.status,p.version from data_requests r join plans p on p.id=r.plan_id
      where r.id=${id} and r.recipient_id=${u.id}`;
    check(r?.status === "accepted", "This request is not available for payment.", 409);
    const target = await checkout(u, { kind: method, planId: r.plan_id, version: r.version, requestId: id, key });
    if (method === "wallet") return res.redirect(`/data-requests/${id}/pay`, 303);
    return res.redirect(target, 303);
  });
}
