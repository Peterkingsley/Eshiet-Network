import { randomUUID } from "node:crypto";
import type { ReactNode } from "react";
import { House, Store, UserRound } from "lucide-react";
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
  ["Profile", "/profile", UserRound],
] as const;
export function Shell({
  children,
  title,
  active,
  hideTitle = false,
}: {
  children: ReactNode;
  title: string;
  active?: string;
  hideTitle?: boolean;
}) {
  return (
    <main className="account">
      <div className="wrap">
        {!hideTitle && <h1>{title}</h1>}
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
