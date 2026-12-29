import { randomUUID } from "node:crypto";
import { Brand } from "./brand.js";
import type { ReactNode } from "react";
import {
  ArrowLeft,
  House,
  Store,
  UserRound,
  ShoppingBag,
  Headset,
  Wifi,
  Ticket,
  ShieldCheck,
} from "lucide-react";
export const date = (value: Date) =>
  `${new Intl.DateTimeFormat("en-GB", { timeZone: "Africa/Lagos", dateStyle: "medium", timeStyle: "short" }).format(value)} WAT`;
export function Fields({ csrf }: { csrf: string | undefined }) {
  return (
    <>
      <input type="hidden" name="csrf" value={csrf} />
      <input type="hidden" name="key" value={randomUUID()} />
    </>
  );
}
const links = [
  ["Home", "/dashboard", House],
  ["Marketplace", "/marketplace", Store],
  ["Order", "/orders", ShoppingBag],
  ["Profile", "/profile", UserRound],
] as const;
export function Shell({
  children,
  title,
  active,
  hideTitle = false,
  hideEyebrow = false,
  className,
  guest = false,
}: {
  children: ReactNode;
  title: string;
  active?: string;
  hideTitle?: boolean;
  hideEyebrow?: boolean;
  className?: string;
  guest?: boolean;
}) {
  return (
    <main className={`${className ? `account ${className}` : "account"}${guest ? " guest-account" : ""}`}>
      {!guest && <aside className="sidebar">
        <Brand href="/dashboard" />
        <p className="eyebrow">YOUR EVERYDAY CONNECTION</p>
        <nav aria-label="Desktop account">
          {links.map(([label, url, Icon]) => (
            <a key={label} href={url} aria-current={label === active ? "page" : undefined}>
              <Icon aria-hidden size={20} />
              {label}
            </a>
          ))}
          <a href="/coupons">
            <Ticket aria-hidden size={20} />
            My coupons
          </a>
          <a href="/subscriptions">
            <Wifi aria-hidden size={20} />
            Subscriptions
          </a>
          <a href="/support">
            <Headset aria-hidden size={20} />
            Help &amp; support
          </a>
        </nav>
        <small>
          Unlimited possibilities.
          <br />
          One connection.
        </small>
      </aside>}
      <div className="wrap">
        {!hideTitle && (
          <header className="page-heading">
            <a className="icon-button" href={guest ? "/buy" : "/dashboard"} aria-label="Back">
              <ArrowLeft aria-hidden size={20} />
            </a>
            <div>
              {!hideEyebrow && <p className="eyebrow">ESHIET NETWORK</p>}
              <h1>{title}</h1>
            </div>
            {!guest && <a className="icon-button" href="/settings" aria-label="Account settings">
              <ShieldCheck aria-hidden size={20} />
            </a>}
          </header>
        )}
        {children}
        {!guest && <nav className="dock" aria-label="Account">
          {links.map(([label, url, Icon]) => (
            <a href={url} key={label} aria-current={label === active ? "page" : undefined}>
              <Icon aria-hidden size={20} />
              {label}
            </a>
          ))}
        </nav>}
      </div>
    </main>
  );
}

export function Empty({
  title,
  children,
  href,
  action,
  icon,
}: {
  title: string;
  children: ReactNode;
  href?: string;
  action?: string;
  icon?: ReactNode;
}) {
  return (
    <section className="empty-state">
      <span className="empty-icon">
        {icon ?? <Wifi aria-hidden size={30} />}
      </span>
      <h2>{title}</h2>
      <p>{children}</p>
      {href && (
        <a className="button" href={href}>
          {action ?? "Continue"}
        </a>
      )}
    </section>
  );
}
export function Status({ value }: { value: string }) {
  return (
    <span className="status" data-state={value}>
      {value.replaceAll("_", " ")}
    </span>
  );
}
export function Details({ rows }: { rows: [string, ReactNode][] }) {
  return (
    <dl className="detail-list">
      {rows.map(([label, value]) => (
        <div key={label}>
          <dt>{label}</dt>
          <dd>{value}</dd>
        </div>
      ))}
    </dl>
  );
}
