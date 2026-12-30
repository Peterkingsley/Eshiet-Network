import {
  ArrowDownLeft,
  ArrowUpRight,
  Bell,
  Infinity as InfinityIcon,
  Ticket,
  ReceiptText,
} from "lucide-react";
import { money, deviceLimit, type Plan } from "./core.js";
import { Details, Fields, Shell } from "./ui.js";

export const balanceText = (minor: number) =>
  `₦${(minor / 100).toLocaleString("en-NG", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
export const duration = (days: number) => (days === 1 ? "24 hours" : `${days} days`);
export function PlanChooser({
  offers,
  balance,
  selectedId,
}: {
  offers: Plan[];
  balance: number;
  selectedId?: string;
}) {
  const selected =
    offers.find((p) => p.id === selectedId) ?? offers.find((p) => p.days === 7) ?? offers[0];
  return (
    <Shell title="Buy unlimited data" active="Home" className="purchase-page">
      <p className="page-intro">Choose how long you need Wi-Fi at an Eshiet hotspot.</p>
      <div className="balance-strip">
        <span>Wallet balance</span>
        <strong>{balanceText(balance)}</strong>
      </div>
      {selected ? (
        <form action="/buy/confirm" method="get" data-plan-chooser="" className="form">
          <fieldset>
            <legend>Select duration</legend>
            <div className="plan-options">
              {offers.map((plan) => (
                <label className="plan-option" key={plan.id}>
                  <input
                    type="radio"
                    name="planId"
                    value={plan.id}
                    defaultChecked={selected.id === plan.id}
                    data-plan-name={plan.name}
                    required
                  />
                  <span>
                    <strong>{plan.name}</strong>
                    <small>
                      {duration(plan.days)} · {deviceLimit(plan)} device
                      {deviceLimit(plan) === 1 ? "" : "s"}
                    </small>
                  </span>
                  <b>{money(plan.price)}</b>
                </label>
              ))}
            </div>
          </fieldset>
          <button className="button" type="submit">
            Continue with {selected.name}
          </button>
          <p className="muted center">You can change your plan before payment.</p>
        </form>
      ) : (
        <p>No plans are available right now.</p>
      )}
      <div className="link-list">
        {offers.map((plan) => (
          <a href={`/plans/${plan.id}`} key={plan.id}>
            {plan.name} plan details →
          </a>
        ))}
      </div>
      <a className="text-link" href="/dashboard">
        Back to wallet
      </a>
    </Shell>
  );
}
export function PurchaseReview({
  wallet,
  plan,
  csrf,
}: {
  wallet: { balance: number; frozen: boolean };
  plan: Plan;
  csrf: string | undefined;
}) {
  const remaining = wallet.balance - plan.price;
  return (
    <Shell title="Confirm purchase" active="Home" className="purchase-page purchase-review-page">
      <p className="page-intro">Review your Wi-Fi pass and choose how to pay.</p>
      <article className="plan-summary">
        <InfinityIcon aria-hidden size={32} />
        <h2>{plan.name} unlimited</h2>
        <strong className="amount">{money(plan.price)}</strong>
        <p>
          {duration(plan.days)} · One coupon for {deviceLimit(plan)} device
          {deviceLimit(plan) === 1 ? "" : "s"}
        </p>
      </article>
      <Details
        rows={[
          ["Wallet balance", balanceText(wallet.balance)],
          ["Total", money(plan.price)],
          ...(!wallet.frozen && remaining >= 0
            ? [["Balance if paid by wallet", balanceText(remaining)] as [string, string]]
            : []),
        ]}
      />
      <p className="notice">
        Your pass starts after payment. We'll give you one code to connect
        {deviceLimit(plan) === 1 ? " your device." : " up to two devices."}
      </p>
      <div className="purchase-payment-actions">
        {wallet.frozen ? (
          <p role="status">
            Your wallet is under review. <a href="/support">Contact support</a>.
          </p>
        ) : remaining < 0 ? (
          <div role="status">
            <p>Pay directly below, or add {money(-remaining)} to use your wallet.</p>
            <a className="button" href="/wallet">
              Fund wallet
            </a>
          </div>
        ) : (
          <form method="post" action="/orders/wallet">
            <Fields csrf={csrf} />
            <input type="hidden" name="planId" value={plan.id} />
            <input type="hidden" name="version" value={plan.version} />
            <button className="button wide" type="submit">
              Pay {money(plan.price)} from wallet
            </button>
          </form>
        )}
        {!wallet.frozen && (
          <form method="post" action="/orders/kora">
            <Fields csrf={csrf} />
            <input type="hidden" name="planId" value={plan.id} />
            <input type="hidden" name="version" value={plan.version} />
            <button className="button outline wide" type="submit">
              Continue to secure checkout
            </button>
          </form>
        )}
      </div>
      <a className="text-link" href={`/buy?planId=${plan.id}`}>
        Change plan
      </a>
    </Shell>
  );
}
export type WalletEntry = {
  id?: string;
  source_id: string;
  entry_type: string;
  amount_minor: string | number;
  created_at?: Date;
};
export function TransactionRows({ entries, variant }: { entries: WalletEntry[]; variant?: "history" }) {
  return (
    <ul className="transaction-list">
      {entries.map((entry) => {
        const value = Number(entry.amount_minor);
        const deposit = entry.entry_type === "topup_credit";
        const purchase = entry.entry_type === "purchase_debit";
        const Icon = deposit ? ArrowDownLeft : purchase ? InfinityIcon : ReceiptText;
        return (
          <li key={entry.id ?? `${entry.source_id}-${entry.entry_type}`}>
            <a href={`/transactions/${entry.id ?? entry.source_id}`}>
              <span className={`transaction-icon ${purchase ? "lime" : ""}`}>
                <Icon aria-hidden size={20} />
              </span>
              <span className="transaction-copy">
                <strong>
                  {deposit
                    ? "Deposit received"
                    : purchase
                      ? "Unlimited data bundle"
                      : "Wallet adjustment"}
                </strong>
                <small>
                  {entry.created_at
                    ? new Intl.DateTimeFormat("en-GB", {
                        timeZone: "Africa/Lagos",
                        month: "short",
                        day: "numeric",
                        hour: "2-digit",
                        minute: "2-digit",
                      }).format(entry.created_at)
                    : deposit
                      ? "Wallet top-up"
                      : "Bundle purchase"}
                </small>
              </span>
              {variant === "history" ? (
                <span className="transaction-value">
                  <strong className={value >= 0 ? "credit" : "debit"}>
                    {value >= 0 ? "+" : "−"}{money(Math.abs(value))}
                  </strong>
                  <small>{deposit ? "Credit" : "Debit"}</small>
                </span>
              ) : (
                <strong className={value >= 0 ? "credit" : "debit"}>
                  {value >= 0 ? "+" : "−"}{money(Math.abs(value))}
                </strong>
              )}
            </a>
          </li>
        );
      })}
    </ul>
  );
}
export function MobileWallet({
  name,
  balance,
  frozen,
  entries,
}: {
  name: string;
  balance: number;
  frozen: boolean;
  entries: WalletEntry[];
}) {
  const [whole, decimals] = balanceText(balance).split(".");
  const actions = [
    { label: "Fund", href: "/wallet", Icon: ArrowUpRight },
    { label: "Request", href: "/request-data", Icon: ArrowDownLeft },
    { label: "Plans", href: "/buy", Icon: InfinityIcon },
    { label: "Coupon", href: "/coupons", Icon: Ticket },
  ];
  return (
    <section className="wallet-overview" aria-label="Eshiet Network wallet">
      <header className="wallet-header">
        <a className="wallet-person" href="/profile" aria-label="Open profile">
          <span className="avatar">{name.trim().slice(0, 1).toUpperCase()}</span>
          <span>
            <small>Welcome back,</small>
            <strong>{name.split(" ")[0]}</strong>
          </span>
        </a>
        <a className="icon-button" href="/notifications" aria-label="Notifications">
          <Bell aria-hidden size={22} />
        </a>
      </header>
      <section className="balance-card">
        <span>Wallet balance</span>
        <h1>
          {whole}
          <small>.{decimals}</small>
        </h1>
        {frozen && <p role="status">Wallet under review</p>}
        <div className="balance-actions">
          {actions.map(({ label, href, Icon }) => (
            <a key={label} href={href}>
              <span>
                <Icon aria-hidden size={23} />
              </span>
              {label}
            </a>
          ))}
        </div>
      </section>
      <section className="wallet-transactions">
        <header className="section-heading">
          <h2>Transactions</h2>
          <a href="/history">View all</a>
        </header>
        {entries.length ? (
          <TransactionRows entries={entries.slice(0, 5)} />
        ) : (
          <div className="card">
            <h3>Your wallet starts here</h3>
            <p>Add money, then choose an unlimited plan.</p>
            <a href="/wallet">Fund your wallet →</a>
          </div>
        )}
      </section>
    </section>
  );
}
