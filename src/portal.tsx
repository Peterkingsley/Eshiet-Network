import { z } from "zod";
import type { FastifyReply, FastifyRequest } from "fastify";
import { check, config, local, sql, hash } from "./core.js";
import { verified, current } from "./access.js";
import { reserve } from "./coupons.js";
import { gateway } from "./gateway.js";
import { page, type App } from "./http.js";
import { Fields, Shell } from "./ui.js";

function result(res: FastifyReply, status: string) {
  return page(
    res,
    <Shell title="Activation" hideTitle>
      <h1>
        {status === "authorized"
          ? "Simulated access authorized"
          : status === "pending"
            ? "Activation pending"
            : "Access denied"}
      </h1>
      <p>
        {status === "pending"
          ? "Retry on this device after the gateway reconnects."
          : status === "denied"
            ? "Check the site, device and expiry. Changed devices require support review."
            : "This is a simulation only."}
      </p>
      <a href="/portal">Return to portal</a> · <a href="/dashboard">Dashboard</a> ·{" "}
      <a href="/support">Help</a>
    </Shell>,
    "Activation",
  );
}
const connect = { httpOnly: true, secure: !local, sameSite: "lax" as const, path: "/portal" };
async function context(req: FastifyRequest) {
  const u = await verified(req);
  return gateway.verifyPortalSession(req.cookies.portal ?? "", req.cookies.eshiet_session ?? "", u.id);
}
export function portalRoutes(app: App) {
  // A simulated device must never consume a paid coupon on the live service.
  const simulatorEnabled = local && config.PAYMENT_PROVIDER === "mock";
  const attempts = new Map<string, { count: number; expires: number }>();
  function limit(key: string, max: number) {
    const now = Date.now();
    if (attempts.size > 5000) for (const [k, v] of attempts) if (v.expires <= now) attempts.delete(k);
    const entry = attempts.get(key);
    if (!entry || entry.expires <= now) attempts.set(key, { count: 1, expires: now + 60000 });
    else check(++entry.count <= max, "Too many attempts. Wait a minute.", 429);
  }
  app.get("/portal", async (req, res) => {
    if (req.cookies.omada_portal) return res.redirect("/omada/connect", 303);
    if (!simulatorEnabled) return res.redirect("/connect", 303);
    const u = await current(req);
    const sites =
      await sql`select g.id,g.name,g.mode from gateways g join sites s on s.id=g.site_id where s.active and g.omada_ap_mac is null order by name`;
    const csrf = req.cookies.eshiet_csrf;
    return page(
      res,
      <Shell title="Claim coupon" hideTitle className="portal">
        <a href="/dashboard">Eshiet Network</a>
        <p className="eyebrow">NETWORK SIMULATOR</p>
        <h1>Connect this device</h1>
        <p>This demo simulates a gateway. It cannot connect you to the internet.</p>
        {!u ? (
          <a className="button" href="/login?next=portal">
            Log in to claim
          </a>
        ) : !u.email_verified_at ? (
          <a href="/resend-verification">Verify your email first</a>
        ) : (
          <>
            <form method="post" action="/portal/connect" className="form">
              <Fields csrf={csrf} />
              <label>
                Simulated network site
                <select name="gateway">
                  {sites.map((g) => (
                    <option key={g.id} value={g.id}>
                      {g.name} · {g.mode}
                    </option>
                  ))}
                </select>
              </label>
              <button className="button">Connect to demo site</button>
            </form>
            {req.cookies.portal && (
              <>
                <h2>Claim a coupon</h2>
                <p>Use your own code or a gift. This device cannot be changed later.</p>
                <form method="post" action="/portal/preview" className="form">
                  <Fields csrf={csrf} />
                  <label>
                    Coupon code
                    <input autoComplete="off" name="code" required maxLength={64} />
                  </label>
                  <button className="button">Claim coupon</button>
                </form>
                <form method="post" action="/portal/reconnect">
                  <Fields csrf={csrf} />
                  <button className="button outline">Reconnect or retry activation</button>
                </form>
              </>
            )}
          </>
        )}
        <p>
          <a href="/buy">Buy a plan</a> · <a href="/support">Get help</a>
        </p>
      </Shell>,
      "Network portal",
    );
  });
  app.post("/portal/connect", async (req, res) => {
    if (!simulatorEnabled) return res.redirect("/connect", 303);
    const u = await verified(req);
    const data = z.object({ gateway: z.uuid() }).parse(req.body);
    const issued = await gateway.issueSession(
      data.gateway,
      req.cookies.eshiet_session ?? "",
      u.id,
      req.cookies.sim_device,
    );
    res.setCookie("sim_device", issued.device, { ...connect, maxAge: 60 * 60 * 24 * 365 });
    res.setCookie("portal", issued.context, { ...connect, maxAge: 300 });
    return res.redirect("/portal", 303);
  });
  app.post("/portal/preview", async (req, res) => {
    if (!simulatorEnabled) return res.redirect("/connect", 303);
    const c = await context(req);
    const { code } = z.object({ code: z.string().trim().min(1).max(64) }).parse(req.body);
    const [site] =
      await sql`select s.name from sites s join gateways g on s.id=g.site_id where g.id=${c.gateway}`;
    return page(
      res,
      <Shell title="Confirm coupon claim">
        <section className="card">
          <h2>Connect this device?</h2>
          <p>You're claiming a coupon at {site?.name ?? "your selected network site"}.</p>
          <p className="notice">
            This claim uses one device slot and permanently registers this device. Daily allows one
            device. Weekly and monthly allow two: enter the same coupon code on the second device.
            Reconnecting a registered device does not use another slot.
          </p>
          <form className="form" method="post" action="/portal/redeem">
            <Fields csrf={req.cookies.eshiet_csrf} />
            <input type="hidden" name="code" value={code} />
            <button className="button">Confirm &amp; activate</button>
          </form>
          <a className="text-link" href="/portal">
            Go back
          </a>
        </section>
      </Shell>,
      "Confirm claim",
    );
  });
  app.post("/portal/redeem", async (req, res) => {
    if (!simulatorEnabled) return res.redirect("/connect", 303);
    const c = await context(req);
    const { code } = z.object({ code: z.string().trim().min(1).max(64) }).parse(req.body);
    limit(`ip:${req.ip}`, 60);
    limit(c.site, 90);
    limit(c.gateway, 80);
    limit(c.identity, 12);
    limit(hash(code.replace(/[\s-]/g, "").slice(0, 6).toUpperCase()), 12);
    const id = await reserve(code, c);
    const status = await gateway.authorizeClient(c, id);
    return result(res, status);
  });
  app.post("/portal/reconnect", async (req, res) => {
    if (!simulatorEnabled) return res.redirect("/connect", 303);
    const status = await gateway.getSessionStatus(await context(req));
    return result(res, status);
  });
}
