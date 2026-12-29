import { Check, Copy, CreditCard, Wallet } from "lucide-react";
import { couponForOrder } from "./coupons.js";
import { randomUUID } from "node:crypto";
import { z } from "zod";
import { check, config, matches, money, normalizeEmail, plans, sign, sql } from "./core.js";
import { member, verified, current } from "./access.js";
import { checkout, paymentFor, reconcile, walletFor } from "./billing.js";
import { provider, webhook, kobo } from "./provider.js";
import { page, portalPage, type App } from "./http.js";
import { Details, Empty, Fields, Shell, Status } from "./ui.js";
import { balanceText, PlanChooser, PurchaseReview } from "./product-ui.js";
import { Brand } from "./brand.js";

const reference = z.object({ reference: z.string().regex(/^[\w-]{1,100}$/) });
const guestToken = (ref: string) => `${ref}.${sign(`guest-payment:${ref}`)}`;
const hasGuestToken = (ref: string, cookie: string | undefined) =>
  !!cookie && matches(cookie, guestToken(ref));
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
    const query = z.object({ planId: z.uuid().optional() }).parse(req.query);
    if (!u) {
      const offers = await plans();
      return portalPage(res, <main className="panel auth-panel">
        <Brand />
        <p className="eyebrow">BUILDING WI-FI</p>
        <h1>Choose a Wi-Fi pass.</h1>
        <p>Pay once and get a code you can use or share. No account is needed.</p>
        <div className="link-list">{offers.map((plan) => <a key={plan.id} href={`/buy/confirm?planId=${plan.id}`}>
          <strong>{plan.name} · {money(plan.price)}</strong><br />{plan.days === 1 ? "24 hours" : `${plan.days} days`} · {plan.coupons} device{plan.coupons === 1 ? "" : "s"} →
        </a>)}</div>
        <p>Already have a code? <a href="/wifi">Connect with it</a>.</p>
        <p><a href="/login">Sign in to use your wallet</a></p>
      </main>, "Choose a Wi-Fi pass");
    }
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
    const [wallet, offers] = await Promise.all([u ? walletFor(u.id) : Promise.resolve(null), plans()]);
    const plan = offers.find((offer) => offer.id === planId);
    if (!plan) return res.redirect("/buy");
    if (!u) return portalPage(res, <main className="panel auth-panel">
      <Brand />
      <p className="eyebrow">REVIEW YOUR PASS</p>
      <h1>{plan.name} unlimited</h1>
      <p><strong>{money(plan.price)}</strong> · {plan.days === 1 ? "24 hours" : `${plan.days} days`} · {plan.coupons} device{plan.coupons === 1 ? "" : "s"}</p>
      <p>Enter the email where we should send your code. You can use it yourself or share it.</p>
      <form method="post" action="/orders/guest" className="form">
        <input type="hidden" name="planId" value={plan.id} />
        <input type="hidden" name="version" value={plan.version} />
        <input type="hidden" name="key" value={randomUUID()} />
        <label>Email for your code<input name="email" type="email" autoComplete="email" required /></label>
        <button className="button wide">Pay {money(plan.price)} securely</button>
      </form>
      <p><a href={`/buy?planId=${plan.id}`}>Change plan</a> · <a href="/login">Use my wallet</a></p>
    </main>, "Review Wi-Fi pass");
    check(wallet, "Wallet unavailable.", 500);
    return page(
      res,
      <PurchaseReview
        wallet={wallet}
        plan={plan}
        csrf={req.cookies.eshiet_csrf}
      />,
      "Confirm purchase",
    );
  });
  app.post("/orders/guest", async (req, res) => {
    const data = z.object({ planId: z.uuid(), key: z.uuid(), version: z.coerce.number().int().positive(), email: z.email() }).parse(req.body);
    const email = normalizeEmail(data.email);
    await sql`insert into users(full_name,normalized_email,guest) values('Wi-Fi guest',${email},true)
      on conflict(normalized_email) do nothing`;
    const [buyer] = await sql<{
      id: string; full_name: string; normalized_email: string; phone_e164: string | null;
      email_verified_at: string | null; status: string; role: string;
    }[]>`select id,full_name,normalized_email,phone_e164,email_verified_at,status,role from users where normalized_email=${email}`;
    check(buyer?.status === "active", "This email cannot be used for checkout.", 409);
    const target = await checkout({ ...buyer, phone_e164: buyer.phone_e164 ?? "" },
      { kind: "kora", planId: data.planId, key: data.key, version: data.version }, true);
    const ref = target.split("/").pop() ?? "";
    res.setCookie("eshiet_guest_payment", guestToken(ref), {
      path: "/", httpOnly: true, secure: process.env.APP_MODE !== "local", sameSite: "lax", maxAge: 604800,
    });
    return res.redirect(target, 303);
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
    const { reference: ref } = reference.parse(req.params);
    const u = await current(req);
    const guest = hasGuestToken(ref, req.cookies.eshiet_guest_payment);
    if (!u && !guest) return res.redirect("/login");
    const p = guest
      ? (await sql`select p.*,t.amount_minor as credit,t.fee_minor,o.plan_snapshot from payments p
        left join wallet_topups t on p.wallet_topup_id=t.id left join orders o on p.order_id=o.id
        where p.provider_reference=${ref} and p.order_id is not null`)[0]
      : await paymentFor(ref, u?.id ?? "");
    check(p, "Unknown payment.", 404);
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
    const [entry] = u && !guest
      ? await sql`select l.id from wallet_ledger_entries l join wallets w on w.id=l.wallet_id where w.user_id=${u.id} and l.source_id=coalesce(${p.wallet_topup_id}::uuid,${p.order_id}::uuid) order by l.created_at desc limit 1`
      : [];
    const coupon = success && p.order_id ? await couponForOrder(p.order_id) : null;
    return page(
      res,
      <Shell title={title} active="Home" className="funding-page" guest={guest}>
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
            {guest && coupon && <div className="card"><p>Your Wi-Fi code</p><strong className="amount">{coupon.code}</strong><p>Save this code. Use it on up to {coupon.device_limit} device{coupon.device_limit === 1 ? "" : "s"}.{coupon.delivered_at ? " A copy was sent to your email." : " Email delivery is pending."}</p></div>}
            <a className="button wide" href={guest ? req.cookies.omada_portal ? "/omada/connect" : "/wifi" : p.credit ? "/dashboard" : `/orders/${p.order_id}`}>
              {guest ? "Connect this device" : p.credit ? "Done" : "View coupons"}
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
                    ? guest ? "/buy" : "/dashboard"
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
        <a className="text-link" href={guest ? "/buy" : "/dashboard"}>
          {guest ? "Back to Wi-Fi passes" : "Back to wallet"}
        </a>
      </Shell>,
      title,
    );
  });
  app.post("/payments/:reference/check", async (req, res) => {
    const { reference: ref } = reference.parse(req.params);
    if (!hasGuestToken(ref, req.cookies.eshiet_guest_payment)) {
      const u = await verified(req);
      await paymentFor(ref, u.id);
    }
    await reconcile(ref);
    return res.redirect(`/payments/${ref}`, 303);
  });
  app.post("/payments/:reference/simulate", async (req, res) => {
    check(provider === "mock", "Simulation disabled.", 404);
    const { reference: ref } = reference.parse(req.params);
    const guest = hasGuestToken(ref, req.cookies.eshiet_guest_payment);
    const u = guest ? null : await verified(req);
    const { result } = z.object({ result: z.enum(["succeeded", "failed"]) }).parse(req.body);
    const p = guest ? (await sql`select * from payments where provider_reference=${ref} and order_id is not null`)[0] : await paymentFor(ref, u?.id ?? "");
    check(p.provider === "mock", "Simulation disabled.", 404);
    await sql`update payments set mock_result=${result} where id=${p.id} and status='pending' and mock_result is null`;
    await reconcile(ref);
    const final = guest ? (await sql`select * from payments where provider_reference=${ref} and order_id is not null`)[0] : await paymentFor(ref, u?.id ?? "");
    return res.redirect(
      final.status !== "succeeded" || final.review
        ? `/payments/${ref}`
        : guest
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
