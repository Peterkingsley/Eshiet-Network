import { randomUUID } from "node:crypto";
import { z } from "zod";
import { reserve, type Client } from "./coupons.js";
import { check, config, local, matches, sign, sql } from "./core.js";
import { portalPage, type App } from "./http.js";
import { Brand } from "./brand.js";
import { omadaTimestampMillis } from "./omada-time.js";
import { current, verified } from "./access.js";
import { promoActive, promoEnd, promoMbps } from "./new-year-promo.js";

const controller = "https://euw1-api-omada-essential-controller.tplinkcloud.com";
const controllerId = "ffff16b1c3d5f5efc48a9692e8c49842";
const macAddress = z.string().regex(/^([0-9a-fA-F]{2}[:-]){5}[0-9a-fA-F]{2}$/);
const arrival = z.object({
  clientMac: macAddress,
  apMac: macAddress,
  ssidName: z.string().min(1).max(64),
  radioId: z.coerce.number().int().min(0).max(2),
  site: z.string().min(1).max(100),
  t: z.coerce.number().int().positive(),
  clientIp: z.union([z.ipv4(), z.ipv6()]).optional(),
});
type Arrival = z.infer<typeof arrival>;
type PortalContext = Arrival & { issued: number; expires: number };
const normalizeMac = (mac: string) => mac.replaceAll("-", ":").toUpperCase();

function seal(value: PortalContext) {
  const payload = Buffer.from(JSON.stringify(value)).toString("base64url");
  return `${payload}.${sign(payload)}`;
}
function unseal(value: string | undefined) {
  const [payload, signature, extra] = (value ?? "").split(".");
  check(payload && signature && !extra && matches(sign(payload), signature), "Reconnect to Eshiet Network.", 403);
  const context = JSON.parse(Buffer.from(payload, "base64url").toString()) as PortalContext;
  check(context.expires > Date.now(), "Your connection attempt expired. Reconnect to Eshiet Network.", 403);
  return context;
}
async function associatedGateway(context: PortalContext) {
  const [gateway] = await sql<{ id: string; site_id: string }[]>`
    select g.id, g.site_id from gateways g join sites s on s.id = g.site_id
    where g.omada_ap_mac = ${normalizeMac(context.apMac)} and g.omada_ssid = ${context.ssidName}
      and s.active and g.mode = 'online'`;
  check(gateway, "This Eshiet Network location is unavailable.", 403);
  return gateway;
}
async function postController(path: string, body: object, cookie?: string, csrf?: string) {
  const response = await fetch(`${controller}/${controllerId}/api/v2/hotspot/${path}`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json",
      ...(cookie ? { Cookie: cookie } : {}),
      ...(csrf ? { "Csrf-Token": csrf } : {}),
    },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(10000),
    redirect: "error",
  });
  check(response.ok, "Omada authorization is temporarily unavailable.", 503);
  const result = (await response.json()) as { errorCode?: number; result?: { token?: string } };
  check(result.errorCode === 0, "Omada did not authorize this device.", 503);
  return { result, cookies: response.headers.getSetCookie() };
}
async function authorize(context: PortalContext, redemption: string) {
  const [claim] = await sql<{
    state: string;
    expires_at: Date;
    speed_policy_snapshot: { mbps: number };
  }[]>`select state, expires_at, speed_policy_snapshot from coupon_device_status where id = ${redemption}`;
  check(claim && ["pending", "authorized"].includes(claim.state), "Coupon is no longer active.", 409);
  await authorizeDevice(context, claim.expires_at.getTime());
  await sql.begin(async (tx) => {
    const [row] = await tx<{ coupon_id: string; gateway_id: string; mbps: number }[]>`
      select r.coupon_id, r.gateway_id, (v.speed_policy_snapshot->>'mbps')::integer as mbps
      from coupon_redemptions r join coupon_device_status v on v.id = r.id
      where r.id = ${redemption} and v.state in ('pending', 'authorized') for update of r`;
    check(row, "Coupon is no longer active.", 409);
    await tx`update coupon_redemptions set state = 'authorized' where id = ${redemption}`;
    await tx`insert into network_sessions(coupon_id, redemption_id, gateway_id, nonce, aggregate_mbps, decision)
      values(${row.coupon_id}, ${redemption}, ${row.gateway_id}, ${randomUUID()}, ${row.mbps}, 'authorized')`;
  });
}

async function authorizeDevice(context: PortalContext, expiresAt: number, mbps?: number) {
  check(config.OMADA_OPERATOR_NAME && config.OMADA_OPERATOR_PASSWORD, "Network activation is being configured.", 503);
  check(expiresAt > Date.now(), "Your network access has expired.", 409);
  const login = await postController("login", {
    name: config.OMADA_OPERATOR_NAME,
    password: config.OMADA_OPERATOR_PASSWORD,
  });
  const session = login.cookies
    .map((value) => value.split(";", 1)[0])
    .find((value) => /^(?:TPOMADA_SESSIONID|TPEAP_SESSIONID)=/.test(value));
  check(session && login.result.result?.token, "Omada operator session was not established.", 503);
  const apiVersion = config.OMADA_API_VERSION === "auto" ? (context.clientIp ? "6" : "5") : config.OMADA_API_VERSION;
  check(apiVersion !== "6" || context.clientIp, "Connect to Eshiet Network again to finish activation.", 409);
  // Recompute after controller login, so retries cannot extend the absolute deadline.
  const duration = expiresAt - Date.now();
  check(duration > 0, "Your network access has expired.", 409);
  const time = apiVersion === "5" ? duration * 1000 : duration;
  await postController(
    "extPortal/auth",
    {
      clientMac: normalizeMac(context.clientMac),
      ...(apiVersion === "6" ? { clientIp: context.clientIp } : {}),
      apMac: normalizeMac(context.apMac),
      ssidName: context.ssidName,
      radioId: context.radioId,
      ...(apiVersion === "5" ? { site: context.site } : {}),
      time,
      authType: 4,
      ...(apiVersion === "6" && mbps ? { downloadRateLimitKbps: mbps * 1000, uploadRateLimitKbps: mbps * 1000 } : {}),
    },
    session,
    login.result.result.token,
  );
}

export function omadaRoutes(app: App) {
  const attempts = new Map<string, { count: number; expires: number }>();
  app.get("/wifi", async (_req, res) => res.redirect("/connect", 303));
  app.get("/connect", async (req, res) => {
    if (req.cookies.omada_portal) {
      try {
        unseal(req.cookies.omada_portal);
        return res.redirect("/omada/connect", 303);
      } catch {
        res.clearCookie("omada_portal", { path: "/" });
      }
    }
    return portalPage(res, <main className="panel auth-panel">
      <Brand />
      <p className="eyebrow">CONNECT TO ESHIET NETWORK</p>
      <h1>Have an access code?</h1>
      <p>Copy your coupon from your account, then connect to <strong>Eshiet Network</strong> on the device you want to use.</p>
      <ol>
        <li>Open your device’s wireless network settings and select Eshiet Network.</li>
        <li>If the connection page does not open, tap the network sign-in notification or disconnect and reconnect to Eshiet Network.</li>
        <li>Enter your coupon code on the connection page and tap Connect this device.</li>
      </ol>
      <p>You don’t need to sign in or buy another bundle. If you already claimed the code on this device, use the same code to reconnect.</p>
      <a className="button wide" href="/dashboard">My account and coupons</a>
      <p>Need a code? <a href="/buy">Choose a data bundle</a>. You can buy it for yourself or share it with someone else.</p>
    </main>, "Connect to Eshiet Network");
  });
  app.get("/omada/connect", async (req, res) => {
    const params = req.query as Record<string, unknown>;
    let context: PortalContext;
    if (params.clientMac !== undefined) {
      const parsed = arrival.parse(params);
      check(parsed.ssidName === "Eshiet Network" && normalizeMac(parsed.apMac) === "10:5A:95:52:0E:52", "Unknown Eshiet Network location.", 403);
      const timestamp = omadaTimestampMillis(parsed.t);
      const ageMs = Date.now() - timestamp;
      if (Math.abs(ageMs) >= 600_000)
        req.log.warn({ omadaTimestamp: parsed.t, ageMs }, "Omada portal timestamp rejected");
      check(Math.abs(ageMs) < 600_000, "Network connection request expired.", 403);
      context = { ...parsed, issued: Date.now(), expires: Date.now() + 7_200_000 };
      res.setCookie("omada_portal", seal(context), {
        httpOnly: true, secure: !local, sameSite: "lax", path: "/", maxAge: 7200,
      });
    } else {
      try {
        context = unseal(req.cookies.omada_portal);
      } catch {
        res.clearCookie("omada_portal", { path: "/" });
        return res.redirect("/connect", 303);
      }
    }
    const promotion = promoActive();
    const user = promotion ? await current(req) : null;
    return portalPage(res, <main className="panel auth-panel">
      <Brand />
      <h1>Connect to Eshiet Network.</h1>
      {promotion && <section className="card new-year-promo">
        <p className="eyebrow">NEW YEAR PROMO · ₦0</p>
        <h2>Happy New Year! Enjoy free internet.</h2>
        <p>Connect one device for free through January 5. No purchase required.</p>
        {user?.email_verified_at ? <form action="/omada/free-claim" method="post" className="form">
          <input type="hidden" name="csrf" value={req.cookies.eshiet_csrf ?? ""} />
          <button className="button wide" type="submit">Claim free access</button>
        </form> : <>
          <a className="button wide" href="/login?next=omada">Claim free access</a>
          <small>Sign in or create an account to activate your free access.</small>
        </>}
      </section>}
      <p>Choose an unlimited data bundle or use a code you already have.</p>
      <a className="button wide portal-main-action" href="/buy">Buy an Eshiet Unlimited Bundle</a>
      <section id="claim" className="card portal-code-card">
        <h2>Already have a code?</h2>
        <form action="/omada/claim" method="post" className="form">
          <label>Enter your access code<input name="code" required maxLength={64} autoComplete="off" /></label>
          <button className="button" type="submit">Connect this device</button>
        </form>
      </section>
      <small>{context.ssidName}</small>
    </main>, "Connect to Eshiet Network");
  });
  app.post("/omada/free-claim", async (req, res) => {
    check(promoActive(), "The New Year promotion has ended or is not yet available.", 409);
    const user = await verified(req);
    const context = unseal(req.cookies.omada_portal);
    const gateway = await associatedGateway(context);
    check(config.OMADA_OPERATOR_NAME && config.OMADA_OPERATOR_PASSWORD, "Network activation is being configured.", 503);
    const identity = sign(`omada-device:${normalizeMac(context.clientMac)}`, config.GATEWAY_KEY);
    const entitlement = await sql.begin(async (tx) => {
      const [device] = await tx<{ id: string }[]>`
        insert into devices(identity_hash) values(${identity})
        on conflict(identity_hash) do update set last_seen_at=now() returning id`;
      // Do not shorten an already-authorized paid pass that outlasts the promo.
      const [paid] = await tx<{ id: string }[]>`
        select v.id from coupon_device_status v
        where v.device_id=${device.id} and v.state='authorized'
          and v.expires_at > ${new Date(promoEnd)}
        order by v.expires_at desc limit 1`;
      if (paid) return { paid: paid.id };
      check(promoActive(), "The New Year promotion has ended.", 409);
      await tx`insert into new_year_promo_claims(user_id,device_id,gateway_id,expires_at)
        values(${user.id},${device.id},${gateway.id},${new Date(promoEnd)}) on conflict do nothing`;
      const [claim] = await tx<{ device_id: string }[]>`
        select device_id from new_year_promo_claims where user_id=${user.id}`;
      check(claim?.device_id === device.id, "Free access has already been claimed on this account or device.", 409);
      return { paid: null };
    });
    let connected = false;
    try {
      check(promoActive(), "The New Year promotion has ended.", 409);
      if (entitlement.paid) await authorize(context, entitlement.paid);
      else {
        await authorizeDevice(context, promoEnd, promoMbps);
        await sql`update new_year_promo_claims set authorized_at=now(),gateway_id=${gateway.id} where user_id=${user.id}`;
      }
      connected = true;
    } catch (error) {
      req.log.warn({ error: error instanceof Error ? error.name : "Unknown" }, "New Year network activation pending");
    }
    return portalPage(res, <main className="panel auth-panel">
      <Brand />
      <p className="eyebrow">NEW YEAR PROMO</p>
      <h1>{connected ? "You’re connected!" : "Activation pending"}</h1>
      <p>{connected ? entitlement.paid ? "Your existing data bundle is active. Its expiry has not changed." : "Happy New Year! Enjoy free internet through January 5. No money was deducted." : "Your free access could not be activated yet. Return to the connection page and retry on this device."}</p>
      <a className="button" href="/omada/connect">{connected ? "Done" : "Try again"}</a>
    </main>, "New Year free internet");
  });
  app.post("/omada/claim", async (req, res) => {
    const context = unseal(req.cookies.omada_portal);
    const gateway = await associatedGateway(context);
    const { code } = z.object({ code: z.string().trim().min(1).max(64) }).parse(req.body);
    const now = Date.now();
    const key = `${req.ip}:${normalizeMac(context.clientMac)}`;
    const attempt = attempts.get(key);
    if (!attempt || attempt.expires < now) attempts.set(key, { count: 1, expires: now + 60_000 });
    else check(++attempt.count <= 12, "Too many code attempts. Wait a minute.", 429);
    if (attempts.size > 5000) for (const [name, value] of attempts) if (value.expires < now) attempts.delete(name);
    const client: Client = {
      identity: sign(`omada-device:${normalizeMac(context.clientMac)}`, config.GATEWAY_KEY),
      gateway: gateway.id,
      site: gateway.site_id,
      user: null,
      nonce: randomUUID(),
      expires: context.expires,
    };
    check(config.OMADA_OPERATOR_NAME && config.OMADA_OPERATOR_PASSWORD, "Network activation is being configured.", 503);
    const redemption = await reserve(code, client);
    let connected = false;
    try {
      await authorize(context, redemption);
      connected = true;
    } catch (error) {
      req.log.warn({ error: error instanceof Error ? error.name : "Unknown" }, "Omada activation pending");
    }
    return portalPage(res, <main className="panel auth-panel">
      <Brand />
      <h1>{connected ? "You’re connected" : "Activation pending"}</h1>
      <p>{connected ? "Your device has internet access for the remaining time on your plan." : "Your device slot is reserved. Retry with the same code on this device in a moment."}</p>
      <a className="button" href="/omada/connect">{connected ? "Done" : "Return to code entry"}</a>
    </main>, "Network activation");
  });
}
