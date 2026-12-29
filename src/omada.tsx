import { randomUUID } from "node:crypto";
import { z } from "zod";
import { reserve, type Client } from "./coupons.js";
import { check, config, local, matches, sign, sql } from "./core.js";
import { page, type App } from "./http.js";
import { Brand } from "./brand.js";
import { omadaTimestampMillis } from "./omada-time.js";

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
  check(payload && signature && !extra && matches(sign(payload), signature), "Reconnect to Eshiet Wi-Fi.", 403);
  const context = JSON.parse(Buffer.from(payload, "base64url").toString()) as PortalContext;
  check(context.expires > Date.now(), "Your connection attempt expired. Reconnect to Wi-Fi.", 403);
  return context;
}
async function associatedGateway(context: PortalContext) {
  const [gateway] = await sql<{ id: string; site_id: string }[]>`
    select g.id, g.site_id from gateways g join sites s on s.id = g.site_id
    where g.omada_ap_mac = ${normalizeMac(context.apMac)} and g.omada_ssid = ${context.ssidName}
      and s.active and g.mode = 'online'`;
  check(gateway, "This Eshiet Wi-Fi spot is unavailable.", 403);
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
  check(config.OMADA_OPERATOR_NAME && config.OMADA_OPERATOR_PASSWORD, "Wi-Fi activation is being configured.", 503);
  const [claim] = await sql<{
    state: string;
    expires_at: Date;
    speed_policy_snapshot: { mbps: number };
  }[]>`select state, expires_at, speed_policy_snapshot from coupon_device_status where id = ${redemption}`;
  check(claim && ["pending", "authorized"].includes(claim.state), "Coupon is no longer active.", 409);
  const duration = claim.expires_at.getTime() - Date.now();
  check(duration > 0, "Coupon has expired.", 409);
  const login = await postController("login", {
    name: config.OMADA_OPERATOR_NAME,
    password: config.OMADA_OPERATOR_PASSWORD,
  });
  const session = login.cookies
    .map((value) => value.split(";", 1)[0])
    .find((value) => /^(?:TPOMADA_SESSIONID|TPEAP_SESSIONID)=/.test(value));
  check(session && login.result.result?.token, "Omada operator session was not established.", 503);
  const apiVersion = config.OMADA_API_VERSION === "auto" ? (context.clientIp ? "6" : "5") : config.OMADA_API_VERSION;
  check(apiVersion !== "6" || context.clientIp, "Connect to Wi-Fi again to finish activation.", 409);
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
    },
    session,
    login.result.result.token,
  );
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

export function omadaRoutes(app: App) {
  const attempts = new Map<string, { count: number; expires: number }>();
  app.get("/wifi", async (req, res) => {
    if (req.cookies.omada_portal) return res.redirect("/omada/connect", 303);
    return page(res, <main className="panel auth-panel">
      <Brand />
      <p className="eyebrow">CONNECT TO ESHIET WI-FI</p>
      <h1>Have a Wi-Fi code?</h1>
      <p>Join Building Wi-Fi on the device you want to connect. The connection page will open so you can enter your code. You don’t need to sign in.</p>
      <p>Need a code? <a href="/buy">Choose a Wi-Fi pass</a>. You can buy it for yourself or share it with someone else.</p>
    </main>, "Connect to Wi-Fi");
  });
  app.get("/omada/connect", async (req, res) => {
    const params = req.query as Record<string, unknown>;
    if (params.clientMac !== undefined) {
      const parsed = arrival.parse(params);
      check(parsed.ssidName === "Building" && normalizeMac(parsed.apMac) === "10:5A:95:52:0E:52", "Unknown Wi-Fi spot.", 403);
      const timestamp = omadaTimestampMillis(parsed.t);
      const ageMs = Date.now() - timestamp;
      if (Math.abs(ageMs) >= 600_000)
        req.log.warn({ omadaTimestamp: parsed.t, ageMs }, "Omada portal timestamp rejected");
      check(Math.abs(ageMs) < 600_000, "Wi-Fi connection request expired.", 403);
      await associatedGateway({ ...parsed, issued: Date.now(), expires: Date.now() + 7_200_000 });
      res.setCookie("omada_portal", seal({ ...parsed, issued: Date.now(), expires: Date.now() + 7_200_000 }), {
        httpOnly: true, secure: !local, sameSite: "lax", path: "/", maxAge: 7200,
      });
      return res.redirect("/omada/connect", 303);
    }
    const context = unseal(req.cookies.omada_portal);
    return page(res, <main className="panel auth-panel">
      <Brand />
      <p className="eyebrow">BUILDING WI-FI</p>
      <h1>Get connected.</h1>
      <p>Eshiet gives you unlimited internet on this Wi-Fi network for the time you choose. Buy a pass to get a code, or enter a code someone shared with you.</p>
      <div className="link-list">
        <a className="button" href="/buy">Get a Wi-Fi pass</a>
        <a href="#claim">I already have a code ↓</a>
      </div>
      <section id="claim" className="card">
        <h2>Connect with a code</h2>
        <p>Enter your code on the device you want to connect. No account is needed.</p>
        <form action="/omada/claim" method="post" className="form">
          <label>Wi-Fi code<input name="code" required maxLength={64} autoComplete="off" /></label>
          <button className="button" type="submit">Connect this device</button>
        </form>
        <p>What’s a code? It’s the pass you receive after buying a plan. <a href="/buy">See passes</a>.</p>
      </section>
      <small>Wi-Fi spot: {context.ssidName}</small>
    </main>, "Connect to Eshiet Wi-Fi");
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
    check(config.OMADA_OPERATOR_NAME && config.OMADA_OPERATOR_PASSWORD, "Wi-Fi activation is being configured.", 503);
    const redemption = await reserve(code, client);
    let connected = false;
    try {
      await authorize(context, redemption);
      connected = true;
    } catch (error) {
      req.log.warn({ error: error instanceof Error ? error.name : "Unknown" }, "Omada activation pending");
    }
    return page(res, <main className="panel auth-panel">
      <Brand />
      <h1>{connected ? "You’re connected" : "Activation pending"}</h1>
      <p>{connected ? "Your device has Wi-Fi access for the remaining time on your plan." : "Your device slot is reserved. Retry with the same code on this device in a moment."}</p>
      <a className="button" href="/omada/connect">{connected ? "Done" : "Return to code entry"}</a>
    </main>, "Wi-Fi activation");
  });
}
