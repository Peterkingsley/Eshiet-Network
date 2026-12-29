import { deliverCouponForOrder, issue } from "./coupons.js";
import { randomUUID } from "node:crypto";
import { check, config, sql, deviceLimit, type Tx, type Plan, type AuthUser } from "./core.js";
import { initialize, lookup, provider, KoraRequestError } from "./provider.js";

export async function lockWallet(tx: Tx, user: string) {
  const [wallet] =
    await tx`insert into wallets(user_id) values(${user}) on conflict(user_id) do update set user_id=excluded.user_id returning id,frozen`;
  const [total] =
    await tx`select coalesce(sum(amount_minor),0) as balance from wallet_ledger_entries where wallet_id=${wallet.id}`;
  return { id: wallet.id as string, frozen: wallet.frozen as boolean, balance: Number(total.balance) };
}
export async function walletFor(user: string) {
  const [w] =
    await sql`select w.frozen,coalesce(sum(l.amount_minor),0) as balance from wallets w left join wallet_ledger_entries l on w.id=l.wallet_id where user_id=${user} group by w.id`;
  return { balance: Number(w?.balance ?? 0), frozen: Boolean(w?.frozen) };
}
async function eligible(tx: Tx, user: string) {
  const [owner] = await tx`select status from users where id=${user} for update`;
  return owner?.status === "active";
}
async function tryDeliver(order: string) {
  try {
    await deliverCouponForOrder(order);
  } catch (error) {
    console.error("[coupon] Delivery pending", error instanceof Error ? error.name : "unknown");
  }
}
async function fulfill(tx: Tx, user: string, order: string, plan: Plan) {
  const [purchase] = await tx`select data_request_id from orders where id=${order}`;
  let owner = user;
  if (purchase?.data_request_id) {
    const [request] = await tx`select requester_id,status from data_requests where id=${purchase.data_request_id} for update`;
    check(request?.status === "accepted", "This request has already been fulfilled.", 409);
    check(await eligible(tx, request.requester_id), "Requester account unavailable.", 409);
    owner = request.requester_id;
  }
  const [sub] =
    await tx`with paid as (update orders set status='paid',paid_at=clock_timestamp() where id=${order} and status='pending' returning id,paid_at)
 insert into subscriptions(user_id,order_id,starts_at,expires_at,speed_policy_snapshot)
 select ${owner},id,paid_at,paid_at+${plan.days * 24}*interval '1 hour',${tx.json(plan)} from paid returning id`;
  check(sub, "Order already closed.", 409);
  await issue(tx, sub.id, deviceLimit(plan));
  if (purchase?.data_request_id)
    await tx`update data_requests set status='fulfilled',fulfilled_order_id=${order},updated_at=now() where id=${purchase.data_request_id}`;
}
export type Intent = { key: string } & (
  | { kind: "topup"; amount: number; fee: number }
  | { kind: "wallet" | "kora"; planId: string; version: number; requestId?: string }
);
export async function checkout(u: AuthUser, input: Intent, guest = false) {
  check(!guest || input.kind === "kora", "Guest checkout requires direct payment.");
  const key = `${u.id}:${input.key}`;
  const id = randomUUID(),
    reference = `esh-${id}`;
  const result = await sql.begin(async (tx) => {
    // All starts and settlements for one purchaser serialize on this row.
    const [owner] = await tx`select status,email_verified_at from users where id=${u.id} for update`;
    check(owner?.status === "active" && (guest || owner.email_verified_at), "Verified account required.", 403);
    let total: number;
    if (input.kind === "topup") {
      const [old] = await tx`select * from wallet_topups where request_key=${key}`;
      if (old) {
        check(
          Number(old.amount_minor) === input.amount && old.fee_minor === input.fee,
          "Request changed.",
          409,
        );
        return { reference: old.provider_reference };
      }
      check(
        input.fee === (config.TOPUP_FEE ?? 0) &&
          input.amount > 0 &&
          input.amount >= (config.TOPUP_MIN ?? 0) &&
          input.amount <= (config.TOPUP_MAX ?? 1000000000),
        "Check the top-up amount or refresh the fee.",
      );
      const wallet = await lockWallet(tx, u.id);
      check(!wallet.frozen, "Wallet under review.", 409);
      total = input.amount + input.fee;
      await tx`insert into wallet_topups(id,user_id,wallet_id,amount_minor,fee_minor,provider_reference,request_key)
 values(${id},${u.id},${wallet.id},${input.amount},${input.fee},${reference},${key})`;
    } else {
      const [old] =
        await tx`select o.*,p.provider_reference from orders o left join payments p on p.order_id=o.id where o.idempotency_key=${key}`;
      if (old) {
        check(
          old.plan_id === input.planId &&
            old.payment_method === input.kind &&
            old.plan_snapshot.version === input.version &&
            old.data_request_id === (input.requestId ?? null),
          "Request changed.",
          409,
        );
        return { reference: old.provider_reference };
      }
      check(await eligible(tx, u.id), "Account unavailable.", 409);
      if (input.requestId) {
        const [request] = await tx`select recipient_id,plan_id,status from data_requests where id=${input.requestId} for update`;
        check(request?.recipient_id === u.id && request.plan_id === input.planId && request.status === "accepted", "This data request is unavailable.", 409);
        const [activeOrder] = await tx`select id from orders where data_request_id=${input.requestId} and status in ('pending','paid') limit 1`;
        check(!activeOrder, "Payment for this request is already in progress.", 409);
      }
      const [plan] = await tx<
        Plan[]
      >`select * from plans where id=${input.planId} and active and version=${input.version} for share`;
      check(plan, "Plan changed. Refresh and review the new terms.", 409);
      plan.device_limit = deviceLimit(plan);
      plan.coupon_count = 1;
      total = plan.price;
      await tx`insert into orders(id,user_id,plan_id,plan_snapshot,amount_minor,payment_method,idempotency_key,data_request_id) values(${id},${u.id},${plan.id},${tx.json(plan)},${total},${input.kind},${key},${input.requestId ?? null})`;
      if (input.kind === "wallet") {
        const w = await lockWallet(tx, u.id);
        check(!w.frozen, "Wallet under review.", 409);
        check(w.balance >= total, "Insufficient wallet balance.", 402);
        await tx`insert into wallet_ledger_entries(wallet_id,amount_minor,entry_type,source_type,source_id,idempotency_key) values(${w.id},${-total},'purchase_debit','order',${id},${id})`;
        await fulfill(tx, u.id, id, plan);
        return { reference: null };
      }
    }
    check(provider !== "kora" || total % 100 === 0, "Kora payments require whole naira amounts.");
    await tx`insert into payments(order_id,wallet_topup_id,provider,provider_reference,status,amount_minor)
 values(${input.kind === "topup" ? null : id},${input.kind === "topup" ? id : null},${provider},${reference},'pending',${total})`;
    return { reference, total };
  });
  if (input.kind === "wallet") {
    const [paid] = await sql`select id from orders where idempotency_key=${key} and status='paid'`;
    if (paid) await tryDeliver(paid.id);
  }
  if (provider === "kora" && result.total) {
    try {
      const url = await initialize(result.reference, result.total, u.normalized_email, u.full_name, {
        purpose: input.kind === "topup" ? "wallet-funding" : "data-plan",
        userId: u.id,
        ...(input.kind === "topup" ? {} : { planId: input.planId }),
      });
      await sql`update payments set checkout_url=${url} where provider_reference=${result.reference}`;
    } catch (error) {
      // A timeout/5xx may have created a charge. Preserve uncertain attempts
      // for verification without reinitializing or delivering any value.
      const rejected = error instanceof KoraRequestError && error.rejected;
      await sql.begin(async (tx) => {
        const [changed] = await tx`update payments set status=${rejected ? "failed" : "pending"},
          review=${rejected ? null : "Checkout initialization confirmation pending"},checked_at=clock_timestamp()
          where provider_reference=${result.reference} and status='pending' and checkout_url is null
          returning wallet_topup_id,order_id`;
        if (rejected && changed?.wallet_topup_id)
          await tx`update wallet_topups set status='failed' where id=${changed.wallet_topup_id} and status='pending'`;
        if (rejected && changed?.order_id)
          await tx`update orders set status='failed' where id=${changed.order_id} and status='pending'`;
      });
    }
  }
  return result.reference ? `/payments/${result.reference}` : "/dashboard#coupons";
}
export async function paymentFor(reference: string, user: string) {
  const [p] =
    await sql`select p.*,t.amount_minor as credit,t.fee_minor,o.plan_snapshot,o.data_request_id from payments p left join wallet_topups t on p.wallet_topup_id=t.id left join orders o on p.order_id=o.id where p.provider_reference=${reference} and coalesce(t.user_id,o.user_id)=${user}`;
  check(p, "Unknown payment.", 404);
  return p;
}
export async function reconcile(reference: string, hint?: { amount: number; event: string }) {
  const result = await lookup(reference);
  check(!hint || hint.amount === result.amount, "Payment amount mismatch.");
  await sql.begin(async (tx) => {
    const [p] =
      await tx`select p.*,coalesce(t.user_id,o.user_id) as owner,t.amount_minor as credit,o.plan_snapshot,o.data_request_id from payments p left join wallet_topups t on p.wallet_topup_id=t.id left join orders o on p.order_id=o.id where p.provider_reference=${reference} and p.provider=${provider} for update of p`;
    check(p && Number(p.amount_minor) === result.amount && p.currency === "NGN", "Invalid settlement.");
    const status = result.status;
    await tx`update payments set checked_at=clock_timestamp() where id=${p.id}`;
    if (status === "pending" || p.status === "reversed" || p.status === status) return;
    if (p.status === "succeeded" && status !== "reversed") return;
    const event = hint?.event ?? result.event;
    const inserted =
      await tx`insert into payment_events values(${event},${p.id},${status},default) on conflict do nothing returning event_key`;
    if (!inserted.length) return;
    let canBuy = await eligible(tx, p.owner);
    if (p.data_request_id) {
      const [request] = await tx`select requester_id,status from data_requests where id=${p.data_request_id} for update`;
      canBuy = canBuy && request?.status === "accepted" && await eligible(tx, request.requester_id);
    }
    let review: string | null = null;
    if (p.wallet_topup_id) {
      const w = await lockWallet(tx, p.owner);
      const amount = Number(p.credit);
      if (status === "succeeded") {
        await tx`insert into wallet_ledger_entries(wallet_id,amount_minor,entry_type,source_type,source_id,idempotency_key) values(${w.id},${amount},'topup_credit','wallet_topup',${p.wallet_topup_id},${p.wallet_topup_id})`;
      } else if (status === "reversed" && p.status === "succeeded") {
        if (w.balance >= amount) {
          await tx`insert into wallet_ledger_entries(wallet_id,amount_minor,entry_type,source_type,source_id,idempotency_key) values(${w.id},${-amount},'adjustment','reversal',${p.wallet_topup_id},${`reverse:${p.id}`})`;
        } else {
          await tx`update wallets set frozen=true where id=${w.id}`;
          review = "Reversal exceeds balance. Wallet frozen.";
        }
      }
      await tx`update wallet_topups set status=${status},settled_at=case when ${status}='succeeded' then clock_timestamp() else settled_at end where id=${p.wallet_topup_id}`;
    } else if (status === "succeeded") {
      if (canBuy && p.status === "pending") await fulfill(tx, p.owner, p.order_id, p.plan_snapshot);
      else review = "Payment received after eligibility changed. Review before fulfillment.";
    } else {
      await tx`update orders set status=${status} where id=${p.order_id}`;
      if (status === "reversed")
        await tx`update subscriptions set status='suspended' where order_id=${p.order_id}`;
    }
    await tx`update payments set status=${status},review=${review},webhook_event_id=${event},
 verified_at=case when ${status}='succeeded' then coalesce((select paid_at from orders where id=${p.order_id}),clock_timestamp()) else verified_at end where id=${p.id}`;
  });
  const [paid] = await sql`select o.id from payments p join orders o on o.id=p.order_id
    where p.provider_reference=${reference} and o.status='paid'`;
  if (paid) await tryDeliver(paid.id);
}
export async function sweep() {
  const rows =
    await sql`select provider_reference from payments where provider=${provider} and status in ('pending','succeeded','failed') order by checked_at asc nulls first,created_at limit 50`;
  let failures = 0;
  for (const row of rows)
    try {
      await reconcile(row.provider_reference);
    } catch {
      failures++;
      await sql`update payments set review=coalesce(review,'Provider verification failed'),checked_at=now() where provider_reference=${row.provider_reference}`;
    }
  await retryCouponDeliveries();
  return { checked: rows.length, failures };
}
export async function retryCouponDeliveries() {
  if (!process.env.RESEND_API_KEY) return;
  const rows = await sql`select o.id from orders o join subscriptions s on s.order_id=o.id
    join coupons c on c.subscription_id=s.id where o.status='paid' and c.delivered_at is null
    and s.expires_at>now() order by o.paid_at limit 50`;
  for (const row of rows) await tryDeliver(row.id);
}
