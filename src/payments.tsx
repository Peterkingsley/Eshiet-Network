import { z } from "zod";
import { check, config, money, plans, sql } from "./core.js";
import { member, verified, current } from "./access.js";
import { checkout, paymentFor, reconcile, walletFor } from "./billing.js";
import { provider, webhook, kobo } from "./provider.js";
import { page, type App } from "./http.js";
import { Fields, Shell, date } from "./ui.js";

const reference = z.object({ reference: z.string().regex(/^[\w-]{1,100}$/) });
export const ledger = (id: string) =>
  sql`select entry_type,amount_minor,l.created_at,source_id from wallet_ledger_entries l join wallets w on w.id=l.wallet_id where w.user_id=${id} order by l.created_at desc`;
export const history = (
  id: string,
) => sql`select p.provider_reference,p.status,p.amount_minor,p.created_at,p.review,
 case when t.id is null then o.plan_snapshot->>'name' else 'Wallet funding' end as label
 from payments p left join orders o on p.order_id=o.id left join wallet_topups t on p.wallet_topup_id=t.id
 where coalesce(t.user_id,o.user_id)=${id} order by p.created_at desc`;
export function registerPaymentRoutes(app: App) {
  app.get("/api/v1/me", async (req) => member(req));
  app.get(
    "/api/v1/me/orders",
    async (req) =>
      sql`select id,plan_snapshot,status,payment_method,amount_minor,created_at from orders where user_id=${(await member(req)).id} order by created_at desc`,
  );
  app.get("/api/v1/me/payments", async (req) => history((await member(req)).id));
  app.get("/api/v1/me/wallet", async (req) => walletFor((await member(req)).id));
  app.get("/api/v1/me/wallet/transactions", async (req) => ledger((await member(req)).id));
  app.get("/buy", async (req, res) => {
    const u = await current(req);
    if (!u) return res.redirect("/login");
    const wallet = await walletFor(u.id);
    return page(
      res,
      <Shell title="Buy internet">
        <p>
          Unlimited data starts at verified payment. Unused coupons expire with your plan. Renew after
          expiry. Each coupon stays with one device.
        </p>
        <p>
          Wallet balance · {money(wallet.balance)} · <a href="/wallet">Fund wallet</a>
        </p>
        <div className="tiles">
          {(await plans()).map((p) => (
            <article key={p.id}>
              <h2>{p.name}</h2>
              <strong>{money(p.price)}</strong>
              <p>
                {p.days === 1 ? "24 hours" : `${p.days} days`} · {p.coupons} coupon
                {p.coupons > 1 ? "s" : ""}
                <br />
                Up to {p.mbps} Mbps shared
              </p>
              <form method="post" className="form">
                <Fields csrf={req.cookies.eshiet_csrf} />
                <input type="hidden" name="planId" value={p.id} />
                <input type="hidden" name="version" value={p.version} />
                <button className="button" formAction="/orders/kora">
                  Pay with Kora
                </button>
                <button className="button outline" formAction="/orders/wallet">
                  Pay with wallet
                </button>
              </form>
            </article>
          ))}
        </div>
        <p>
          Sandbox only. No real charges or Wi-Fi access. <a href="/terms">Service terms</a>
        </p>
      </Shell>,
      "Buy internet",
    );
  });
  app.post("/orders/:kind", async (req, res) => {
    const u = await verified(req);
    const { kind } = z.object({ kind: z.enum(["wallet", "kora"]) }).parse(req.params);
    const data = z
      .object({ planId: z.uuid(), key: z.uuid(), version: z.coerce.number().int().positive() })
      .parse(req.body);
    return res.redirect(await checkout(u, { kind, ...data }), 303);
  });
  app.get("/wallet", async (req, res) => {
    const u = await current(req);
    if (!u) return res.redirect("/login");
    const [wallet, entries, payments] = await Promise.all([
      walletFor(u.id),
      ledger(u.id),
      history(u.id),
    ]);
    return page(
      res,
      <Shell title="Wallet" active="Wallet">
        <div className="tiles">
          <article>
            <h2>{wallet.frozen ? "Frozen for review" : "Available balance"}</h2>
            <strong>{money(wallet.balance)}</strong>
            <p>Prepaid credit for Eshiet services only. No transfers or withdrawals.</p>
            <a className="button" href="/buy">
              Buy internet
            </a>
          </article>
          <article>
            <h2>Fund wallet</h2>
            <form method="post" action="/wallet/topups" className="form">
              <Fields csrf={req.cookies.eshiet_csrf} />
              <label>
                Amount in naira
                <input
                  type="number"
                  name="amount"
                  min={(config.TOPUP_MIN || 1) / 100}
                  max={(config.TOPUP_MAX ?? 1e9) / 100}
                  step="0.01"
                  required
                  placeholder="700"
                />
              </label>
              <input type="hidden" name="fee" value={config.TOPUP_FEE ?? 0} />
              Sandbox fee · {money(config.TOPUP_FEE ?? 0)}
              <button className="button">Review funding</button>
            </form>
          </article>
        </div>
        <h2>Wallet transactions</h2>
        {!entries.length && <p>No entries yet.</p>}
        {entries.map((e) => (
          <article key={e.source_id + e.entry_type}>
            {e.entry_type.replaceAll("_", " ")} · {money(Number(e.amount_minor))}
            <small>
              {date(e.created_at)} · {e.source_id}
            </small>
          </article>
        ))}
        <h2>Payments</h2>
        {!payments.length && <p>No payments yet.</p>}
        {payments.map((p) => (
          <article key={p.provider_reference}>
            <a href={`/payments/${p.provider_reference}`}>
              {p.label} · {money(Number(p.amount_minor))} · {p.status}
            </a>
            <small>
              {date(p.created_at)} · {p.provider_reference}
            </small>
          </article>
        ))}
      </Shell>,
      "Wallet",
    );
  });
  app.post("/wallet/topups", async (req, res) => {
    const u = await verified(req);
    const { amount, key, fee } = z
      .object({
        amount: z.union([z.string(), z.number()]),
        key: z.uuid(),
        fee: z.coerce.number().int().nonnegative(),
      })
      .parse(req.body);
    return res.redirect(await checkout(u, { kind: "topup", key, fee, amount: kobo(amount) }), 303);
  });
  app.get("/payments/:reference", async (req, res) => {
    const u = await current(req);
    if (!u) return res.redirect("/login");
    const { reference: ref } = reference.parse(req.params);
    const p = await paymentFor(ref, u.id);
    return page(
      res,
      <Shell title={p.plan_snapshot?.name ?? "Wallet funding"}>
        <article>
          <p>
            {p.provider === "mock" ? "Simulated payment" : "Kora test checkout"} · {p.status}
          </p>
          <strong>{money(Number(p.amount_minor))}</strong>
          {p.credit && (
            <p>
              {money(Number(p.credit))} credit + {money(p.fee_minor)} fee
            </p>
          )}
          <small>{ref}</small>
          {p.review && <p role="alert">Under review. Contact support before retrying.</p>}
          {p.status === "pending" &&
            (p.provider === "mock" ? (
              <form method="post" action={`/payments/${ref}/simulate`} className="quick-actions">
                <Fields csrf={req.cookies.eshiet_csrf} />
                <button name="result" value="succeeded" className="button">
                  Simulate success
                </button>
                <button name="result" value="failed" className="button outline">
                  Simulate failure
                </button>
              </form>
            ) : (
              p.checkout_url && (
                <a className="button" href={p.checkout_url}>
                  Continue to Kora
                </a>
              )
            ))}
          <p>
            <a href={p.credit ? "/wallet" : "/dashboard"}>
              Return to {p.credit ? "wallet" : "dashboard"}
            </a>
          </p>
        </article>
      </Shell>,
      "Payment",
    );
  });
  app.post("/payments/:reference/simulate", async (req, res) => {
    check(provider === "mock", "Simulation disabled.", 404);
    const u = await verified(req);
    const { reference: ref } = reference.parse(req.params);
    const { result } = z.object({ result: z.enum(["succeeded", "failed"]) }).parse(req.body);
    const p = await paymentFor(ref, u.id);
    check(p.provider === "mock", "Simulation disabled.", 404);
    await sql`update payments set mock_result=${result} where id=${p.id} and status='pending' and mock_result is null`;
    await reconcile(ref);
    const final = await paymentFor(ref, u.id);
    return res.redirect(
      final.status !== "succeeded" || final.review
        ? `/payments/${ref}`
        : p.credit
          ? "/wallet"
          : "/dashboard#coupons",
      303,
    );
  });
  app.post("/api/v1/webhooks/payments/kora", async (req) => {
    const hint = webhook(req.body, req.headers["x-korapay-signature"]);
    await reconcile(hint.reference, hint);
    return { received: true };
  });
}
