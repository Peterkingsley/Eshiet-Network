import { Check, Copy, CreditCard, Wallet } from "lucide-react";
import { subscriptions } from "./coupons.js";
import { z } from "zod";
import { check, config, money, plans, sql } from "./core.js";
import { member, verified, current } from "./access.js";
import { checkout, paymentFor, reconcile, walletFor } from "./billing.js";
import { provider, webhook, kobo } from "./provider.js";
import { page, type App } from "./http.js";
import { Details, Empty, Fields, Shell, Status } from "./ui.js";
import { balanceText, PlanChooser, PurchaseReview } from "./product-ui.js";

const reference = z.object({ reference: z.string().regex(/^[\w-]{1,100}$/) });
export const ledger = (id: string) =>
  sql<
    { id: string; entry_type: string; amount_minor: string; created_at: Date; source_id: string }[]
  >`select l.id,entry_type,amount_minor,l.created_at,source_id from wallet_ledger_entries l join wallets w on w.id=l.wallet_id where w.user_id=${id} order by l.created_at desc`;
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
    const query = z.object({ planId: z.uuid().optional() }).parse(req.query);
    const [wallet, offers] = await Promise.all([walletFor(u.id), plans()]);
    return page(
      res,
      <PlanChooser offers={offers} balance={wallet.balance} selectedId={query.planId} />,
      "Buy unlimited data",
    );
  });
  app.get("/buy/confirm", async (req, res) => {
    const u = await current(req);
    const { planId } = z.object({ planId: z.uuid() }).parse(req.query);
    if (!u) {
      res.setCookie("eshiet_selected_plan", planId, {
        path: "/",
        httpOnly: true,
        sameSite: "lax",
        secure: process.env.APP_MODE !== "local",
        maxAge: 3600,
      });
      return res.redirect("/login");
    }
    const [wallet, offers] = await Promise.all([walletFor(u.id), plans()]);
    const plan = offers.find((offer) => offer.id === planId);
    if (!plan) return res.redirect("/buy");
    return page(
      res,
      <PurchaseReview
        wallet={wallet}
        plan={plan}
        csrf={req.cookies.eshiet_csrf}
        active={(await subscriptions(u.id)).some((s) => ["active", "suspended"].includes(s.state))}
      />,
      "Confirm purchase",
    );
  });
  app.post("/orders/:kind", async (req, res) => {
    const u = await verified(req);
    const { kind } = z.object({ kind: z.enum(["wallet", "kora"]) }).parse(req.params);
    const data = z
      .object({ planId: z.uuid(), key: z.uuid(), version: z.coerce.number().int().positive() })
      .parse(req.body);
    const target = await checkout(u, { kind, ...data });
    if (kind === "wallet") {
      const [order] =
        await sql`select id from orders where user_id=${u.id} and idempotency_key=${`${u.id}:${data.key}`}`;
      if (order) return res.redirect(`/orders/${order.id}`, 303);
    }
    return res.redirect(target, 303);
  });
  app.get("/wallet", async (req, res) => {
    const u = await current(req);
    if (!u) return res.redirect("/login");
    const wallet = await walletFor(u.id);
    return page(
      res,
      <Shell title="Fund your wallet" active="Home" className="funding-page">
        <p className="page-intro">Add money now. Choose your data plan whenever you're ready.</p>
        <div className="balance-strip">
          <span>Available balance</span>
          <strong>{balanceText(wallet.balance)}</strong>
        </div>
        {wallet.frozen ? (
          <Empty title="Your wallet is under review" href="/support" action="Contact support">
            Funding is temporarily unavailable while your account is reviewed.
          </Empty>
        ) : (
          <form method="post" action="/wallet/topups" className="form funding-form">
            <Fields csrf={req.cookies.eshiet_csrf} />
            <div className="fund-amount">
              <Wallet aria-hidden />
              <span>You'll add to your wallet</span>
              <output data-amount-preview="">₦0.00</output>
            </div>
            <label>
              Amount in naira
              <input
                type="number"
                inputMode="decimal"
                name="amount"
                min={(config.TOPUP_MIN || 1) / 100}
                max={(config.TOPUP_MAX ?? 1e9) / 100}
                step="0.01"
                placeholder="0.00"
                required
              />
            </label>
            <fieldset className="amount-presets" aria-label="Quick amounts">
              {[700, 3500, 10000].map((amount) => (
                <button type="button" key={amount} data-amount={amount}>
                  {money(amount * 100)}
                </button>
              ))}
            </fieldset>
            <input type="hidden" name="fee" value={config.TOPUP_FEE ?? 0} />
            <Details
              rows={[
                ["Processing fee", money(config.TOPUP_FEE ?? 0)],
                ["Currency", "NGN · Nigerian naira"],
              ]}
            />
            <p className="notice">
              Wallet credit is for Eshiet services. Funding does not buy or renew a plan automatically.
            </p>
            <button className="button wide">Continue</button>
          </form>
        )}
        <a className="text-link" href="/dashboard">
          Back to wallet
        </a>
      </Shell>,
      "Fund wallet",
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
    const success = p.status === "succeeded" && !p.review;
    const failed = ["failed", "reversed"].includes(p.status);
    const pendingCheckout = p.provider === "kora" && p.status === "pending" && !p.checkout_url;
    const unavailableCheckout = p.provider === "kora" && p.status === "failed" && !p.checkout_url;
    const title = success
      ? p.credit
        ? "Deposit successful"
        : "Payment successful"
      : unavailableCheckout
        ? "Unable to open checkout"
        : pendingCheckout
          ? "Payment confirmation pending"
          : p.review
            ? "Payment under review"
            : failed
              ? "Payment unsuccessful"
              : p.credit
                ? "Complete your deposit"
                : "Complete payment";
    const [entry] =
      await sql`select l.id from wallet_ledger_entries l join wallets w on w.id=l.wallet_id where w.user_id=${u.id} and l.source_id=coalesce(${p.wallet_topup_id}::uuid,${p.order_id}::uuid) order by l.created_at desc limit 1`;
    return page(
      res,
      <Shell title={title} active="Home" className="funding-page">
        {success ? (
          <section className="success-screen">
            <span className="success-icon">
              <Check aria-hidden size={44} />
            </span>
            <h2>{title}</h2>
            <p>
              {p.credit
                ? `${balanceText(Number(p.credit))} has been added to your wallet.`
                : "Your plan and coupon code are ready."}
            </p>
            <strong className="amount">{balanceText(Number(p.credit ?? p.amount_minor))}</strong>
            <a className="button wide" href={p.credit ? "/dashboard" : `/orders/${p.order_id}`}>
              {p.credit ? "Done" : "View coupons"}
            </a>
            {entry && (
              <a className="text-link" href={`/transactions/${entry.id}`}>
                View receipt
              </a>
            )}
          </section>
        ) : failed || p.review || pendingCheckout ? (
          <>
            <Empty
              title={
                unavailableCheckout
                  ? "We couldn't start secure checkout"
                  : pendingCheckout
                    ? "We're checking your checkout"
                    : p.review
                      ? "We're reviewing this payment"
                      : "Your payment did not complete"
              }
              href={
                unavailableCheckout
                  ? "/support"
                  : pendingCheckout
                    ? "/dashboard"
                    : p.review
                      ? "/support"
                      : p.wallet_topup_id
                        ? "/wallet"
                        : "/buy"
              }
              action={
                unavailableCheckout
                  ? "Contact support"
                  : pendingCheckout
                    ? "Back to wallet"
                    : p.review
                      ? "Contact support"
                      : "Try again"
              }
            >
              {unavailableCheckout
                ? "The payment provider did not return a checkout page. This is a connection or configuration problem on our side, not a declined card or bank transfer. Contact support with the reference below."
                : pendingCheckout
                  ? "We couldn't confirm whether checkout was created. Check this payment's status before starting another payment."
                  : p.review
                    ? "Please contact support before making another payment."
                    : "Check your payment details and try again. Your wallet is credited only after a verified payment."}
            </Empty>
            <Details
              rows={[
                ["Amount", balanceText(Number(p.amount_minor))],
                ["Reference", ref],
                ["Status", unavailableCheckout ? "Checkout not created" : p.status],
              ]}
            />
            {pendingCheckout && (
              <form method="post" action={`/payments/${ref}/check`}>
                <Fields csrf={req.cookies.eshiet_csrf} />
                <button className="button wide">Check payment status</button>
              </form>
            )}
          </>
        ) : (
          <>
            <section className="payment-amount">
              <p>{p.wallet_topup_id ? "You're adding" : "Wi-Fi plan purchase"}</p>
              <strong className="amount">{balanceText(Number(p.credit ?? p.amount_minor))}</strong>
              <Status value={p.status} />
            </section>
            <section className="card">
              <header className="section-heading">
                <h2>
                  <CreditCard aria-hidden size={20} /> Payment details
                </h2>
              </header>
              <Details
                rows={[
                  ["Amount to pay", balanceText(Number(p.amount_minor))],
                  ...(p.wallet_topup_id
                    ? [["Wallet credit", balanceText(Number(p.credit))] as [string, string]]
                    : []),
                  ["Processing fee", balanceText(Number(p.fee_minor ?? 0))],
                  ["Provider", p.provider === "mock" ? "Local payment simulator" : "Kora checkout"],
                ]}
              />
              <div className="copy-reference">
                <small>Payment reference</small>
                <span>{ref}</span>
                <button
                  className="icon-button"
                  type="button"
                  data-copy=""
                  aria-label="Copy payment reference"
                >
                  <Copy aria-hidden size={18} />
                </button>
              </div>
            </section>
            {p.provider === "mock" ? (
              <section className="notice">
                <h2>Test payment</h2>
                <p>This is the local simulator. No bank transfer or real card charge takes place.</p>
                <form method="post" action={`/payments/${ref}/simulate`} className="form">
                  <Fields csrf={req.cookies.eshiet_csrf} />
                  <button name="result" value="succeeded" className="button">
                    Simulate success
                  </button>
                  <button name="result" value="failed" className="button outline">
                    Simulate failure
                  </button>
                </form>
              </section>
            ) : (
              <>
                <p className="notice">
                  Continue to secure checkout for the payment methods offered by the provider. Bank
                  details and expiry, if available, are shown there.
                </p>
                {p.checkout_url && (
                  <a className="button wide" href={p.checkout_url}>
                    Continue to secure payment
                  </a>
                )}
                <form method="post" action={`/payments/${ref}/check`}>
                  <Fields csrf={req.cookies.eshiet_csrf} />
                  <button className="button outline wide">I have made the payment</button>
                </form>
              </>
            )}
            <p className="muted center">Your balance updates only when the provider verifies payment.</p>
          </>
        )}
        <a className="text-link" href="/dashboard">
          Back to wallet
        </a>
      </Shell>,
      title,
    );
  });
  app.post("/payments/:reference/check", async (req, res) => {
    const u = await verified(req);
    const { reference: ref } = reference.parse(req.params);
    await paymentFor(ref, u.id);
    await reconcile(ref);
    return res.redirect(`/payments/${ref}`, 303);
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
          ? `/payments/${ref}`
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
