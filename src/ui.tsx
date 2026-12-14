import { randomUUID } from "node:crypto";
import type { ReactNode } from "react";
import { House, Wallet, Wifi, Store, UserRound } from "lucide-react";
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
  ["Wallet", "/wallet", Wallet],
  ["Subscriptions", "/dashboard#subscriptions", Wifi],
  ["Marketplace", "/dashboard#market", Store],
  ["Profile", "/profile", UserRound],
] as const;
export function Shell({
  children,
  title,
  active,
}: {
  children: ReactNode;
  title: string;
  active?: string;
}) {
  return (
    <main className="account">
      <div className="wrap">
        <header className="dashbar">
          <a className="brand" href="/dashboard">
            <span className="mark">
              <i />
              <i />
              <i />
              <i />
            </span>
            <span>
              Eshiet <small>NETWORK</small>
            </span>
          </a>
          <a href="/support">Get help</a>
        </header>
        <h1>{title}</h1>
        {children}
        <nav className="dock" aria-label="Account">
          {links.map(([label, url, Icon]) => (
            <a href={url} key={label} aria-current={label === active ? "page" : undefined}>
              <Icon aria-hidden size={20} />
              {label}
            </a>
          ))}
        </nav>
      </div>
    </main>
  );
}
