import { randomUUID } from "node:crypto";
import { z } from "zod";
import { type AuthUser, check, money, requireVerified, sessionFor, sql } from "./core.js";
import { page } from "./http.js";

const amount = z.coerce.number().int().positive().max(1000000000);
async function user(req: any) {
  return sessionFor(req.cookies.eshiet_session) as Promise<AuthUser | null>;
}
async function walletBalance(userId: string) {
  const [row] = await sql<
    { balance: number }[]
  >`select coalesce(sum(amount_minor),0)::bigint as balance from wallet_ledger_entries l join wallets w on w.id=l.wallet_id where w.user_id=${userId}`;
  return Number(row.balance);
}
export function registerPaymentRoutes(app: any) {
  app.get("/buy", async (req: any, res: any) => {
    const u = await user(req);
    if (!u) return res.redirect("/login");
    const offers = await sql<any[]>`select * from plans where active order by days`;
    return page(
      res,
      <main className="panel">
        <p className="eyebrow">BUY INTERNET</p>
        <h1>Choose a plan</h1>
        <div className="plan-grid">
          {offers.map((p) => (
            <article className="plan" key={p.id}>
              <h2>{p.name}</h2>
              <p>
                {money(p.price)} · {p.days} days · {p.coupons} coupon{p.coupons > 1 ? "s" : ""}
              </p>
              <form method="post" action="/orders/kora">
                <input type="hidden" name="planId" value={p.id} />
                <button className="button" type="submit">
                  Pay with Kora <span>↗</span>
                </button>
              </form>
            </article>
          ))}
        </div>
      </main>,
      "Buy internet",
    );
  });
  app.post("/orders/kora", async (req: any, res: any) => {
    const u = await requireVerified(await user(req));
    const { planId } = z.object({ planId: z.string().uuid() }).parse(req.body || {});
    const [order] = await sql<
      any[]
    >`insert into orders(user_id,plan_id,plan_snapshot,amount_minor,payment_method,idempotency_key) select ${u.id},id,to_jsonb(plans),price,'kora',gen_random_uuid()::text from plans where id=${planId} and active returning id,amount_minor`;
    check(order, "Plan unavailable.", 404);
    const reference = `mock_order_${order.id}`;
    await sql`insert into payments(order_id,provider,provider_reference,status,amount_minor) values(${order.id},'kora',${reference},'pending',${order.amount_minor})`;
    return res.redirect(`/payments/mock/complete/order/${order.id}`);
  });
  app.get("/wallet", async (req: any, res: any) => {
    const u = await user(req);
    if (!u) return res.redirect("/login");
    return page(res, <Wallet balance={await walletBalance(u.id)} />, "Wallet");
  });
  app.post("/wallet/topups", async (req: any, res: any) => {
    const u = await requireVerified(await user(req));
    const data = z.object({ amount }).parse(req.body || {});
    const walletId = await sql.begin(async (tx) => {
      const [w] = await tx<
        { id: string }[]
      >`insert into wallets(user_id) values(${u.id}) on conflict(user_id) do update set user_id=excluded.user_id returning id`;
      const id = randomUUID(),
        reference = `mock_topup_${id}`;
      await tx`insert into wallet_topups(id,user_id,wallet_id,amount_minor,provider_reference) values(${id},${u.id},${w.id},${data.amount},${reference})`;
      await tx`insert into payments(wallet_topup_id,provider,provider_reference,status,amount_minor) values(${id},'kora',${reference},'pending',${data.amount})`;
      return id;
    });
    return res.redirect(`/payments/mock/complete/topup/${walletId}`);
  });
  app.post("/orders/wallet", async (req: any, res: any) => {
    const u = await requireVerified(await user(req));
    const { planId } = z.object({ planId: z.string().uuid() }).parse(req.body || {});
    const order = await sql.begin(async (tx) => {
      const [plan] = await tx<any[]>`select * from plans where id=${planId} and active for update`;
      check(plan, "Plan unavailable.", 404);
      const [w] = await tx<
        { id: string }[]
      >`insert into wallets(user_id) values(${u.id}) on conflict(user_id) do update set user_id=excluded.user_id returning id`;
      const [bal] = await tx<
        { balance: number }[]
      >`select coalesce(sum(amount_minor),0)::bigint as balance from wallet_ledger_entries where wallet_id=${w.id}`;
      check(Number(bal.balance) >= plan.price, "Insufficient wallet balance.", 402);
      const id = randomUUID();
      await tx`insert into orders(id,user_id,plan_id,plan_snapshot,amount_minor,payment_method,idempotency_key) values(${id},${u.id},${plan.id},${tx.json(plan)},${plan.price},'wallet',${id})`;
      await tx`insert into wallet_ledger_entries(wallet_id,amount_minor,entry_type,source_type,source_id,idempotency_key) values(${w.id},-${plan.price},'purchase_debit','order',${id},${id})`;
      await tx`update orders set status='paid',paid_at=now() where id=${id}`;
      await tx`insert into subscriptions(user_id,order_id,starts_at,expires_at,speed_policy_snapshot) values(${u.id},${id},now(),now()+(${plan.days}||' days')::interval,${tx.json(plan)})`;
      return id;
    });
    return res.redirect(`/dashboard?order=${order}`);
  });
  app.get("/payments/mock/complete/topup/:id", async (req: any, res: any) => {
    check(process.env.APP_MODE === "local", "Mock payments are disabled.", 404);
    const [topup] = await sql<
      { id: string; provider_reference: string; amount_minor: number }[]
    >`select id,provider_reference,amount_minor from wallet_topups where id=${req.params.id}`;
    check(topup, "Top-up not found.", 404);
    await sql.begin(async (tx) => {
      const [p] = await tx<
        { id: string; status: string }[]
      >`select id,status from payments where provider_reference=${topup.provider_reference} for update`;
      if (p.status === "succeeded") return;
      await tx`update payments set status='succeeded',verified_at=now(),webhook_event_id=${`mock_${topup.id}`} where id=${p.id}`;
      await tx`update wallet_topups set status='succeeded',settled_at=now() where id=${topup.id}`;
      const [w] = await tx<
        { wallet_id: string }[]
      >`select wallet_id from wallet_topups where id=${topup.id}`;
      await tx`insert into wallet_ledger_entries(wallet_id,amount_minor,entry_type,source_type,source_id,idempotency_key) values(${w.wallet_id},${topup.amount_minor},'topup_credit','wallet_topup',${topup.id},${topup.id}) on conflict(idempotency_key) do nothing`;
    });
    return res.redirect("/wallet");
  });
  app.get("/payments/mock/complete/order/:id", async (req: any, res: any) => {
    check(process.env.APP_MODE === "local", "Mock payments are disabled.", 404);
    const [order] = await sql<
      any[]
    >`select o.*,p.id as payment_id,p.provider_reference from orders o join payments p on p.order_id=o.id where o.id=${req.params.id}`;
    check(order, "Order not found.", 404);
    await sql.begin(async (tx) => {
      const [p] = await tx<
        { id: string; status: string }[]
      >`select id,status from payments where id=${order.payment_id} for update`;
      if (p.status === "succeeded") return;
      await tx`update payments set status='succeeded',verified_at=now(),webhook_event_id=${`mock_${order.id}`} where id=${p.id}`;
      await tx`update orders set status='paid',paid_at=now() where id=${order.id} and status='pending'`;
      await tx`insert into subscriptions(user_id,order_id,starts_at,expires_at,speed_policy_snapshot) values(${order.user_id},${order.id},now(),now()+(${Number(order.plan_snapshot.days)}||' days')::interval,${JSON.stringify(order.plan_snapshot)}) on conflict(order_id) do nothing`;
    });
    return res.redirect("/dashboard");
  });
}
function Wallet({ balance }: { balance: number }) {
  return (
    <main className="dashboard">
      <header className="dashbar">
        <a className="brand" href="/">
          Eshiet <small>NETWORK</small>
        </a>
        <a href="/dashboard">Dashboard</a>
      </header>
      <section className="dash-hero">
        <p className="eyebrow">YOUR WALLET</p>
        <h1>{money(balance)}</h1>
        <p>Prepaid credit for Eshiet Network services only.</p>
        <form method="post" action="/wallet/topups" className="form">
          <label>
            Amount in kobo
            <input name="amount" type="number" min="100" required placeholder="e.g. 100000" />
          </label>
          <button className="button" type="submit">
            Fund wallet <span>↗</span>
          </button>
        </form>
      </section>
    </main>
  );
}
