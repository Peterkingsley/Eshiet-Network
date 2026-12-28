import { Children, Fragment, isValidElement, type ReactNode } from "react";
import { disputeRoutes } from "./disputes.js";
import { z } from "zod";
import { sql, check, money } from "./core.js";
import { audit, staff } from "./access.js";
import { operations } from "./operations.js";
import { PlanEditor } from "./plans.js";
import { Fields, date, Shell } from "./ui.js";
import { type App, page } from "./http.js";
const filter = z.object({ q: z.string().trim().max(120).default("") });
const staffViews = {
  overview: "Staff dashboard",
  support: "Support queue",
  customers: "User search & details",
  operations: "Orders",
  coupons: "Coupons & devices",
  settings: "Subscriptions & free-time extensions",
  payments: "Wallet & payment review",
  exceptions: "Adjustment approvals",
  plans: "Plan management",
  audit: "Audit log",
  sites: "Gateways & sites",
} as const;
function StaffWorkspace({ view, children }: { view: string; children: ReactNode }) {
  const flatten = (nodes: ReactNode): ReactNode[] =>
    Children.toArray(nodes).flatMap((node) =>
      isValidElement<{ children?: ReactNode }>(node) && node.type === Fragment
        ? flatten(node.props.children)
        : [node],
    );
  return (
    <>
      {flatten(children)
        .filter((node) => {
          if (
            view === "overview" ||
            !isValidElement<{ id?: string; className?: string; method?: string }>(node)
          )
            return true;
          const props = node.props;
          return (
            props.id === view ||
            ["admin-heading", "admin-stats", "admin-nav"].includes(props.className ?? "") ||
            (node.type === "form" && props.method !== "post")
          );
        })
        .map((node) =>
          isValidElement<{ id?: string; open?: boolean }>(node) &&
          node.type === "details" &&
          view !== "overview" ? (
            <section className="staff-selected" key={node.key}>
              {node.props.id === view &&
                Children.toArray((node.props as { children?: ReactNode }).children).map((child) =>
                  isValidElement(child) && child.type === "summary" ? null : child,
                )}
            </section>
          ) : (
            node
          ),
        )}
    </>
  );
}
function Reason() {
  return (
    <label>
      Reason
      <input name="reason" minLength={3} required />
    </label>
  );
}
function Rows({ rows }: { rows: Record<string, unknown>[] }) {
  return rows.length ? (
    <div className="scroll">
      <table>
        <thead>
          <tr>
            {Object.keys(rows[0]).map((k) => (
              <th key={k}>{k.replaceAll("_", " ")}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={JSON.stringify(r)}>
              {Object.entries(r).map(([k, v]) => (
                <td key={k}>{v instanceof Date ? date(v) : String(v ?? "—")}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  ) : (
    <p>No matching records.</p>
  );
}
const finance = (term: string) =>
  sql`select * from finance_report where concat_ws(' ',customer,reference,status,created_at,kind,review) ilike ${term} order by created_at desc limit 250`;
export function adminRoutes(app: App) {
  operations(app);
  disputeRoutes(app);
  app.get("/admin/accounts", async (_, res) => res.redirect("/admin"));
  app.post("/admin/export", async (req, res) => {
    const u = await staff(req);
    const { kind, q } = filter.extend({ kind: z.enum(["consent", "finance"]) }).parse(req.body);
    const rows =
      kind === "finance"
        ? await finance(`%${q}%`)
        : await sql`select normalized_email from users u where status='active' and email_verified_at is not null and (select consented from marketing_consents where user_id=u.id order by created_at desc limit 1) is true`;
    await sql.begin((tx) =>
      audit(tx, u.id, "export", kind, "Staff download", req.id, null, { count: rows.length }),
    );
    return res.header("Content-Disposition", `attachment; filename="${kind}.json"`).send(rows);
  });
  app.get("/admin/preview/:id", async (req, res) => {
    const u = await staff(req);
    const { id } = z.object({ id: z.uuid() }).parse(req.params);
    const [b] = await sql`select * from promotions where actor=${u.id} and id=${id}`;
    check(b, "Preview not found.", 404);
    const rows =
      await sql`select u.normalized_email,a.subscription_id,a.previous_expiry,a.new_expiry from subscription_adjustments a join subscriptions s on s.id=a.subscription_id join users u on u.id=s.user_id where batch=${id}`;
    return page(
      res,
      <Shell title={b.confirmed_at ? "Time applied" : "Review changes"}>
        <h2>
          {b.kind} · {b.days} days · {rows.length} subscriptions
        </h2>
        <p>{b.reason}</p>
        <Rows rows={rows} />
        {!b.confirmed_at && (
          <form method="post" action="/admin/confirm">
            <Fields csrf={req.cookies.eshiet_csrf} />
            <input type="hidden" name="id" value={id} />
            <p>
              Confirm by {date(b.confirm_before)}. Changes take effect immediately and extend renewal
              lockout.
            </p>
            <button className="button">Confirm grant</button>
          </form>
        )}
        <p>
          <a href="/admin">Back to staff tools</a>
        </p>
      </Shell>,
      "Preview",
    );
  });
  app.get("/admin", async (req, res) => {
    const u = await staff(req, ["admin", "support", "operator"]);
    const admin = u.role === "admin",
      support = u.role !== "operator",
      network = u.role !== "support";
    const view = z
      .enum([
        "overview",
        "support",
        "customers",
        "operations",
        "coupons",
        "settings",
        "payments",
        "exceptions",
        "plans",
        "audit",
        "sites",
      ])
      .default("overview")
      .parse((req.query as { view?: string }).view);
    check(
      view === "overview" ||
        (network && view === "sites") ||
        (support && ["support", "customers", "operations", "coupons", "settings"].includes(view)) ||
        admin,
      "Staff permission required.",
      403,
    );
    const csrf = req.cookies.eshiet_csrf;
    const { q } = filter.parse(req.query),
      term = `%${q}%`;
    const users = support
      ? await sql`select u.id,normalized_email,full_name,status,role from users u where concat_ws(' ',u.id,normalized_email,full_name,phone_e164) ilike ${term} order by created_at desc limit 50`
      : [];
    const tickets = support
      ? await sql`select t.id,u.normalized_email,t.message,t.created_at from support_requests t join users u on u.id=t.user_id where closed_at is null order by t.created_at limit 100`
      : [];
    const subs = support
      ? await sql`select s.*,u.normalized_email from subscriptions s join users u on u.id=s.user_id where s.expires_at>now() and s.status='active' and u.status='active' and concat_ws(' ',s.id,u.normalized_email) ilike ${term} order by s.expires_at limit 100`
      : [];
    const coupons = support
      ? await sql`select c.id,v.state,v.device_limit,v.devices_used,v.devices_remaining,v.expires_at,u.normalized_email from coupon_status v join coupons c using(id) join users u on u.id=v.owner
        where concat_ws(' ',v.id,v.state,u.normalized_email) ilike ${term}
        or exists(select 1 from coupon_redemptions r where r.coupon_id=c.id and concat_ws(' ',r.id,r.claimant,r.device_id) ilike ${term})
        order by v.expires_at desc limit 100`
      : [];
    const sites = network
      ? await sql`select g.id,g.mode,g.last_seen_at,s.name,s.version,s.ceiling_mbps,s.public_address,s.active from gateways g join sites s on s.id=g.site_id order by s.name`
      : [];
    const pending = admin ? await sql`select * from adjustment_requests where approver is null` : [];
    const [summary] =
      await sql`select (select count(*) from users) as customers,(select count(*) from subscriptions where expires_at>now() and status='active') as live,(select count(*) from payments where review is not null) as flagged`;
    return page(
      res,
      <Shell title={staffViews[view]} className="staff-page">
        <StaffWorkspace view={view}>
          <div className="admin-heading">
            <div>
              <p className="eyebrow">ESHIET NETWORK CONTROL CENTRE</p>
              <p>Monitor customers, subscriptions, payments and gateway health from one place.</p>
            </div>
            <span className="role-pill">{u.role}</span>
          </div>
          <div className="admin-stats">
            <article>
              <span>ACCOUNTS</span>
              <strong>{summary.customers}</strong>
              <small>Registered customers</small>
            </article>
            <article>
              <span>LIVE ACCESS</span>
              <strong>{summary.live}</strong>
              <small>Active subscriptions</small>
            </article>
            <article>
              <span>FLAGGED</span>
              <strong>{summary.flagged}</strong>
              <small>Payments needing review</small>
            </article>
          </div>
          <nav className="admin-nav" aria-label="Staff sections">
            {Object.entries(staffViews)
              .filter(
                ([key]) =>
                  key === "overview" ||
                  (network && key === "sites") ||
                  (support &&
                    ["support", "customers", "operations", "coupons", "settings"].includes(key)) ||
                  admin,
              )
              .map(([key, label]) => (
                <a
                  key={key}
                  href={`/admin?view=${key}`}
                  aria-current={view === key ? "page" : undefined}
                >
                  {label}
                </a>
              ))}
          </nav>
          <form className="form">
            <input type="hidden" name="view" value={view} />
            <label>
              Search by customer, reference, status or date
              <input name="q" defaultValue={q} />
            </label>
            <button className="button">Search</button>
          </form>
          {support && (
            <>
              <section id="support">
                <h2>Support queue</h2>
                {!tickets.length && <p>No open requests.</p>}
                {tickets.map((t) => (
                  <article key={t.id}>
                    {t.normalized_email} · {t.message}
                    <form method="post" action="/admin/reply" className="form">
                      <Fields csrf={csrf} />
                      <input type="hidden" name="id" value={t.id} />
                      <label>
                        Resolution
                        <textarea required name="reply" />
                      </label>
                      <button className="button">Reply and close</button>
                    </form>
                  </article>
                ))}
              </section>
              <details id="customers">
                <summary>Customers · first 50 matches</summary>
                {users.map((r) => (
                  <details key={r.id}>
                    <summary>
                      {r.full_name} · {r.normalized_email} · {r.status}
                    </summary>
                    <p>
                      {r.id} · {r.role}
                    </p>
                    <form className="form" method="post">
                      <Fields csrf={csrf} />
                      <Reason />
                      <button
                        className="button"
                        formAction={`/admin/accounts/${r.id}/${r.status === "active" ? "suspend" : "restore"}`}
                      >
                        {r.status === "active" ? "Suspend" : "Restore"}
                      </button>
                      {admin && (
                        <>
                          <label>
                            Role
                            <select name="role" defaultValue={r.role}>
                              {["customer", "admin", "support", "operator"].map((role) => (
                                <option key={role}>{role}</option>
                              ))}
                            </select>
                          </label>
                          <button className="button outline" formAction={`/admin/accounts/${r.id}/role`}>
                            Change role
                          </button>
                        </>
                      )}
                    </form>
                  </details>
                ))}
              </details>
              <details id="operations">
                <summary>Orders</summary>
                <Rows
                  rows={
                    await sql`select o.id,u.normalized_email,o.plan_snapshot->>'name' as plan,o.amount_minor,o.status,o.payment_method,o.created_at from orders o join users u on u.id=o.user_id where concat_ws(' ',o.id,u.normalized_email,o.status,o.created_at) ilike ${term} order by o.created_at desc limit 100`
                  }
                />
              </details>
              <details id="coupons">
                <summary>Coupons and devices</summary>
                <Rows rows={coupons} />
                {admin && (
                  <form method="post" action="/admin/revoke" className="form">
                    <Fields csrf={csrf} />
                    <label>
                      Coupon ID
                      <input required name="id" />
                    </label>
                    <Reason />
                    <button className="button">Revoke access</button>
                  </form>
                )}
              </details>
              <details id="settings">
                <summary>Active subscriptions</summary>
                <form action="/admin/preview" method="post" className="form">
                  <Fields csrf={csrf} />
                  {subs.map((s) => (
                    <label className="check" key={s.id}>
                      <input type="checkbox" name="ids" disabled={!admin} value={s.id} />
                      {s.normalized_email} · {s.speed_policy_snapshot.name} · {date(s.expires_at)}
                    </label>
                  ))}
                  {admin && (
                    <>
                      <label>
                        Scope
                        <select name="scope">
                          <option value="selected">Checked subscriptions</option>
                          <option value="all">
                            All eligible active subscriptions, including hidden rows
                          </option>
                        </select>
                      </label>
                      <label>
                        Grant type
                        <select name="kind">
                          <option>extension</option>
                          <option>free time</option>
                        </select>
                      </label>
                      <label>
                        Days
                        <input type="number" name="days" min="1" max="365" required />
                      </label>
                      <Reason />
                      <button className="button">Preview grant</button>
                    </>
                  )}
                </form>
              </details>
            </>
          )}
          {admin && (
            <>
              <details id="payments">
                <summary>Finance and reconciliation · up to 250 records</summary>
                <Rows rows={await finance(term)} />
                <form className="form" method="post" action="/admin/disputes">
                  <Fields csrf={csrf} />
                  <label>
                    Settled payment reference
                    <input name="reference" required />
                  </label>
                  <Reason />
                  <button className="button" name="action" value="hold">
                    Place dispute hold
                  </button>
                  <button className="button outline" name="action" value="release">
                    Release dispute hold
                  </button>
                </form>
                <h2>Wallet balances in kobo</h2>
                <Rows
                  rows={
                    await sql`select u.normalized_email,u.id,w.frozen,coalesce(sum(l.amount_minor),0) as balance from wallets w join users u on u.id=w.user_id left join wallet_ledger_entries l on l.wallet_id=w.id where u.normalized_email ilike ${term} group by w.id,u.id limit 100`
                  }
                />
              </details>
              <form method="post" action="/admin/export" className="quick-actions">
                <Fields csrf={csrf} />
                <input type="hidden" name="q" value={q} />
                <button className="button" name="kind" value="finance">
                  Export finance results
                </button>
                <button className="button outline" name="kind" value="consent">
                  Export current opt-ins
                </button>
              </form>
              <section id="exceptions">
                <h2>Wallet exceptions</h2>
                {pending.map((r) => (
                  <form key={r.id} action="/admin/approve" method="post">
                    <Fields csrf={csrf} />
                    <input type="hidden" name="id" value={r.id} />
                    <p>
                      {r.customer} · {money(r.amount)} · {r.reason}
                    </p>
                    {r.requester !== u.id && <button className="button">Approve adjustment</button>}
                  </form>
                ))}
                <details>
                  <summary>Request adjustment</summary>
                  <form action="/admin/adjustments" method="post" className="form">
                    <Fields csrf={csrf} />
                    <label>
                      Customer ID
                      <input name="customer" required />
                    </label>
                    <label>
                      Signed kobo
                      <input type="number" name="amount" required />
                    </label>
                    <Reason />
                    <button className="button">Submit adjustment</button>
                  </form>
                </details>
              </section>
              <details id="plans">
                <summary>Plans and speed limits</summary>
                {await PlanEditor(csrf)}
              </details>
              <details id="audit">
                <summary>Audit trail</summary>
                <Rows
                  rows={
                    await sql`select actor,action,target,reason,created_at from admin_audit_logs order by created_at desc limit 100`
                  }
                />
              </details>
            </>
          )}
          {network && (
            <section id="sites">
              <h2>Sites and gateways</h2>
              <div className="tiles">
                {[...sites, null].map((s) => (
                  <form method="post" className="form" action="/admin/network" key={s?.id ?? "new"}>
                    <Fields csrf={csrf} />
                    {s ? (
                      <>
                        <input type="hidden" name="id" value={s.id} />
                        <b>
                          v{s.version} · {s.last_seen_at ? date(s.last_seen_at) : "No check-in"}
                        </b>
                      </>
                    ) : (
                      <b>Add a site</b>
                    )}
                    <label>
                      Name
                      <input name="name" defaultValue={s?.name} required />
                    </label>
                    <label>
                      Public hotspot address (leave blank to keep this site unlisted)
                      <input
                        name="public_address"
                        maxLength={200}
                        defaultValue={s?.public_address ?? ""}
                      />
                    </label>
                    <label>
                      Site ceiling in Mbps (optional)
                      <input type="number" name="ceiling" min="1" defaultValue={s?.ceiling_mbps ?? ""} />
                    </label>
                    <label>
                      Mock gateway
                      <select name="mode" defaultValue={s?.mode}>
                        {["online", "offline", "timeout", "denied"].map((m) => (
                          <option key={m}>{m}</option>
                        ))}
                      </select>
                    </label>
                    <label className="check">
                      <input type="checkbox" name="active" defaultChecked={s?.active ?? true} />
                      Active
                    </label>
                    <Reason />
                    <button className="button">Save site</button>
                  </form>
                ))}
              </div>
            </section>
          )}
        </StaffWorkspace>
      </Shell>,
      "Staff tools",
    );
  });
}
