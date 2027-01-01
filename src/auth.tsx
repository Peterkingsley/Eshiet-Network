import { current, csrf } from "./access.js";
import { randomUUID } from "node:crypto";
import { z } from "zod";
import {
  check,
  createSession,
  hash,
  normalizeEmail,
  normalizePhone,
  passwordHash,
  passwordMatches,
  sql,
  token,
  type AuthUser,
} from "./core.js";
import { sendPasswordReset, sendVerification } from "./email.js";
import { page } from "./http.js";
import type { FastifyReply, FastifyRequest } from "fastify";
import type { ReactNode } from "react";
import { ShieldCheck, LogOut } from "lucide-react";
import { Shell } from "./ui.js";
import { Brand } from "./brand.js";
const registerSchema = z.object({
  full_name: z.string().trim().min(2).max(120),
  email: z.string().email().max(254),
  phone: z
    .string()
    .trim()
    .max(24)
    .transform(normalizePhone)
    .pipe(z.string().regex(/^\+?[0-9]{7,15}$/)),
  password: z.string().min(12).max(128),
  terms: z.literal("on"),
  marketing: z.string().optional(),
});
const loginSchema = z.object({ email: z.string().email(), password: z.string().min(1) });
const resetSchema = z.object({ token: z.string().length(64), password: z.string().min(12).max(128) });
const verifySchema = z.object({ token: z.string().length(64) });
function form(req: FastifyRequest) {
  return typeof req.body === "object" && req.body !== null ? req.body : {};
}
// Only carry the known hotspot destination, never an arbitrary return URL.
function omadaNext(req: FastifyRequest) {
  return (req.query as { next?: string }).next === "omada" ? "?next=omada" : "";
}
function setAuth(reply: FastifyReply, auth: { sessionToken: string; csrfToken: string }) {
  reply.setCookie("eshiet_session", auth.sessionToken, {
    httpOnly: true,
    sameSite: "lax",
    secure: !process.env.APP_MODE || process.env.APP_MODE !== "local",
    path: "/",
    maxAge: 60 * 60 * 24 * 30,
  });
  reply.setCookie("eshiet_csrf", auth.csrfToken, {
    httpOnly: false,
    sameSite: "lax",
    secure: !process.env.APP_MODE || process.env.APP_MODE !== "local",
    path: "/",
    maxAge: 60 * 60 * 24 * 30,
  });
}
function shell(title: string, heading: string, content: ReactNode) {
  return (
    <main className="panel auth-panel">
      <Brand />
      <p className="eyebrow">{title}</p>
      <h1>{heading}</h1>
      {content}
    </main>
  );
}
export function registerAuthRoutes(app: import("./http.js").App) {
  app.get("/register", async (req: FastifyRequest, res: FastifyReply) =>
    page(
      res,
      shell("CREATE YOUR ACCOUNT", "Get connected in minutes.", <RegisterForm next={omadaNext(req)} />),
      "Create account",
    ),
  );
  app.post("/register", async (req: FastifyRequest, res: FastifyReply) => {
    const data = registerSchema.parse(form(req));
    const email = normalizeEmail(data.email),
      phone = normalizePhone(data.phone);
    const [existing] = await sql<
      { id: string; email_verified_at: string | null; guest: boolean }[]
    >`select id,email_verified_at,guest from users where normalized_email=${email}`;
    if (existing && !existing.guest) {
      check(false, "This email already exists.", 409);
    }
    const userId = existing?.id ?? randomUUID();
    const password = await passwordHash(data.password);
    const raw = token();
    await sql.begin(async (tx) => {
      if (existing) {
        const updated = await tx`update users set full_name=${data.full_name},phone_e164=${phone},password_hash=${password},guest=false,updated_at=now()
          where id=${userId} and guest=true returning id`;
        check(updated.length, "This email already exists.", 409);
      } else {
        await tx`insert into users(id,full_name,normalized_email,phone_e164,password_hash) values(${userId},${data.full_name},${email},${phone},${password})`;
      }
      await tx`insert into email_verification_tokens(user_id,token_hash,expires_at) values(${userId},${hash(raw)},now()+interval '24 hours')`;
      if (data.marketing)
        await tx`insert into marketing_consents(user_id,consented,source,notice_version) values(${userId},true,'registration','v1')`;
    });
    const link = `/verify-email?token=${raw}${omadaNext(req) ? "&next=omada" : ""}`;
    await sendVerification(email, link, data.full_name);
    return page(
      res,
      shell(
        "ACCOUNT CREATED",
        "Check your email.",
        <>
          <p>
            We sent a verification link to <strong>{email}</strong>.
          </p>
          {!process.env.RESEND_API_KEY && (
            <p className="sandbox-note">
              Local sandbox link <a href={link}>Verify this account</a>.
            </p>
          )}
          <p>
            <a href={`/login${omadaNext(req)}`}>Continue to login</a>
          </p>
        </>,
      ),
      "Verify email",
    );
  });
  app.get("/verify-email", async (req: any, res: FastifyReply) => {
    const parsed = verifySchema.safeParse(req.query);
    if (!parsed.success)
      return page(
        res,
        shell(
          "VERIFICATION",
          "Link unavailable.",
          <p role="alert">This verification link is invalid.</p>,
        ),
        "Verify email",
      );
    const [row] =
      await sql`update email_verification_tokens set used_at=now() where token_hash=${hash(parsed.data.token)} and used_at is null and expires_at>now() returning user_id`;
    if (!row)
      return page(
        res,
        shell(
          "VERIFICATION",
          "Link expired.",
          <>
            <p role="alert">Request a new verification email from support.</p>
            <p>
              <a href="/login">Go to login</a>
            </p>
          </>,
        ),
        "Verify email",
      );
    await sql`update users set email_verified_at=now(),updated_at=now() where id=${row.user_id}`;
    return page(
      res,
      shell(
        "VERIFIED",
        "Your email is verified.",
        <p>
          <a className="button" href={`/login${omadaNext(req)}`}>
            Log in <span>↗</span>
          </a>
        </p>,
      ),
      "Verified",
    );
  });
  app.get("/resend-verification", async (req: any, res: FastifyReply) =>
    page(
      res,
      shell(
        "VERIFICATION",
        "Send a new verification link.",
        <ResendVerificationForm email={typeof req.query?.email === "string" ? req.query.email : ""} />,
      ),
      "Resend verification",
    ),
  );
  app.post("/resend-verification", async (req: FastifyRequest, res: FastifyReply) => {
    const email = normalizeEmail(z.object({ email: z.string().email() }).parse(form(req)).email);
    const [user] = await sql<
      { id: string; email_verified_at: string | null }[]
    >`select id,email_verified_at from users where normalized_email=${email}`;
    let link = "";
    if (user && !user.email_verified_at) {
      const raw = token();
      await sql`insert into email_verification_tokens(user_id,token_hash,expires_at) values(${user.id},${hash(raw)},now()+interval '24 hours')`;
      link = `/verify-email?token=${raw}`;
      await sendVerification(email, link, "there");
    }
    return page(
      res,
      shell(
        "VERIFICATION",
        "Check your email.",
        <>
          <p>If the account exists and still needs verification, a new link has been sent.</p>
          {link && !process.env.RESEND_API_KEY && (
            <p className="sandbox-note">
              <a href={link}>Open local verification link</a>
            </p>
          )}
        </>,
      ),
      "Verification email",
    );
  });
  app.get("/login", async (req: FastifyRequest, res: FastifyReply) =>
    page(res, shell("WELCOME BACK", "Log in to your account.", <LoginForm next={omadaNext(req)} />), "Log in"),
  );
  app.post("/login", async (req: FastifyRequest, res: FastifyReply) => {
    const data = loginSchema.parse(form(req));
    const [user] = await sql<
      { id: string; password_hash: string; email_verified_at: string | null }[]
    >`select id,password_hash,email_verified_at from users where status='active' and not guest and normalized_email=${normalizeEmail(data.email)}`;
    check(
      user && (await passwordMatches(data.password, user.password_hash)),
      "Email or password is incorrect.",
      401,
    );
    if (!user.email_verified_at) {
      return page(
        res,
        shell(
          "VERIFICATION REQUIRED",
          "Check your email before logging in.",
          <>
            <p>We need to verify your email address before opening your account.</p>
            <p>
              <a
                className="button"
                href={`/resend-verification?email=${encodeURIComponent(data.email)}`}
              >
                Resend verification email
              </a>
            </p>
          </>,
        ),
        "Verify email",
      );
    }
    const auth = await createSession(user.id);
    setAuth(res, auth);
    const selected = z.uuid().safeParse(req.cookies.eshiet_selected_plan);
    res.clearCookie("eshiet_selected_plan", { path: "/" });
    if (selected.success && !["portal", "omada"].includes(String((req.query as { next?: string }).next)))
      return res.redirect(`/buy/confirm?planId=${selected.data}`);
    const next = (req.query as { next?: string }).next;
    return res.redirect(next === "omada" ? "/omada/connect" : next === "portal" ? "/portal" : "/dashboard");
  });
  app.post("/logout", async (req: FastifyRequest, res: FastifyReply) => {
    await csrf(req);
    if (req.cookies.eshiet_session)
      await sql`update sessions set revoked_at=now() where token_hash=${hash(req.cookies.eshiet_session)}`;
    res.clearCookie("eshiet_session", { path: "/" });
    res.clearCookie("eshiet_csrf", { path: "/" });
    return res.redirect("/");
  });
  app.get("/forgot-password", async (_: any, res: FastifyReply) =>
    page(res, shell("ACCOUNT RECOVERY", "Reset your password.", <ForgotForm />), "Forgot password"),
  );
  app.post("/forgot-password", async (req: FastifyRequest, res: FastifyReply) => {
    const email = normalizeEmail(z.object({ email: z.string().email() }).parse(form(req)).email);
    const [user] = await sql`select id from users where normalized_email=${email} and not guest`;
    let link = "";
    if (user) {
      const raw = token();
      await sql`insert into password_reset_tokens(user_id,token_hash,expires_at) values(${user.id},${hash(raw)},now()+interval '30 minutes')`;
      link = `/reset-password?token=${raw}`;
      await sendPasswordReset(email, link);
    }
    return page(
      res,
      shell(
        "ACCOUNT RECOVERY",
        "Check your email.",
        <>
          <p>If an account exists for that email, a reset link has been sent.</p>
          {link && process.env.APP_MODE === "local" && (
            <p className="sandbox-note">
              <a href={link}>Open local reset link</a>
            </p>
          )}
        </>,
      ),
      "Reset email",
    );
  });
  app.get("/reset-password", async (req: any, res: FastifyReply) =>
    page(
      res,
      shell(
        "ACCOUNT RECOVERY",
        "Choose a new password.",
        <ResetForm value={typeof req.query.token === "string" ? req.query.token : ""} />,
      ),
      "Reset password",
    ),
  );
  app.post("/reset-password", async (req: FastifyRequest, res: FastifyReply) => {
    const data = resetSchema.parse(form(req));
    const password = await passwordHash(data.password);
    await sql.begin(async (tx) => {
      const [row] =
        await tx`select u.id from users u join password_reset_tokens t on t.user_id=u.id where t.token_hash=${hash(data.token)} for update of u`;
      check(row, "This reset link is invalid or expired.", 400);
      const consumed =
        await tx`update password_reset_tokens set used_at=now() where token_hash=${hash(data.token)} and used_at is null and expires_at>clock_timestamp() returning user_id`;
      check(consumed.length, "This reset link is invalid or expired.", 400);
      await tx`update password_reset_tokens set used_at=now() where user_id=${row.id} and used_at is null`;
      await tx`update users set password_hash=${password},updated_at=now() where id=${row.id}`;
      await tx`update sessions set revoked_at=now() where user_id=${row.id} and revoked_at is null`;
    });
    return page(
      res,
      shell(
        "PASSWORD UPDATED",
        "You can log in again.",
        <p>
          <a className="button" href="/login">
            Log in <span>↗</span>
          </a>
        </p>,
      ),
      "Password updated",
    );
  });
  app.get("/profile", async (req: FastifyRequest, res: FastifyReply) => {
    const user = await current(req);
    if (!user) return res.redirect("/login");
    const [latest] =
      await sql`select consented from marketing_consents where user_id=${user.id} order by created_at desc limit 1`;
    return page(
      res,
      profileShell(
        <ProfileExact
          consented={!!latest?.consented}
          user={user}
          csrf={req.cookies.eshiet_csrf || ""}
        />,
      ),
      "Profile",
    );
  });
  app.post("/profile", async (req: FastifyRequest, res: FastifyReply) => {
    await csrf(req);
    const u = await current(req);
    check(u, "Please log in first.", 401);
    const data = registerSchema.pick({ full_name: true, phone: true }).parse(req.body);
    await sql`update users set full_name=${data.full_name},phone_e164=${data.phone},updated_at=now() where id=${u.id}`;
    return res.redirect("/profile", 303);
  });
  app.post("/profile/marketing-consent", async (req: FastifyRequest, res: FastifyReply) => {
    await csrf(req);
    const user = await current(req);
    check(user, "Please log in first.", 401);
    const consent = z.object({ consented: z.enum(["on", "off"]) }).parse(form(req)).consented === "on";
    if (consent)
      await sql`insert into marketing_consents(user_id,consented,source,notice_version) values(${user.id},true,'profile','v1')`;
    else
      await sql`insert into marketing_consents(user_id,consented,source,notice_version,withdrawn_at) values(${user.id},false,'profile','v1',now())`;
    return res.redirect("/profile");
  });
}
function RegisterForm({ next }: { next: string }) {
  return (
    <form method="post" className="form">
      <label>
        Full name
        <input name="full_name" required autoComplete="name" />
      </label>
      <label>
        Email
        <input name="email" type="email" required autoComplete="email" />
      </label>
      <label>
        Phone number
        <input name="phone" type="tel" required autoComplete="tel" />
      </label>
      <label>
        Password
        <input name="password" type="password" minLength={12} required autoComplete="new-password" />
        <small>Use at least 12 characters.</small>
      </label>
      <label className="check">
        <input type="checkbox" name="terms" required /> I accept the{" "}
        <a href="/terms">terms and privacy notice</a>.
      </label>
      <label className="check">
        <input type="checkbox" name="marketing" /> Send me optional marketing updates.
      </label>
      <button className="button" type="submit">
        Create account <span>↗</span>
      </button>
      <p>
        Already registered? <a href={`/login${next}`}>Log in</a>
      </p>
    </form>
  );
}
function LoginForm({ next }: { next: string }) {
  return (
    <form method="post" className="form">
      <label>
        Email
        <input name="email" type="email" required autoComplete="email" />
      </label>
      <label>
        Password
        <input name="password" type="password" required autoComplete="current-password" />
      </label>
      <button className="button" type="submit">
        Log in <span>↗</span>
      </button>
      <p>
        <a href="/forgot-password">Forgot your password?</a>
      </p>
      <p>
        New here? <a href={`/register${next}`}>Create an account</a>
      </p>
    </form>
  );
}
function ForgotForm() {
  return (
    <form method="post" className="form">
      <label>
        Email
        <input name="email" type="email" required autoComplete="email" />
      </label>
      <button className="button" type="submit">
        Send reset link <span>↗</span>
      </button>
      <p>
        <a href="/login">Back to login</a>
      </p>
    </form>
  );
}
function ResetForm({ value }: { value: string }) {
  return (
    <form method="post" className="form">
      <input type="hidden" name="token" value={value} />
      <label>
        New password
        <input name="password" type="password" minLength={12} required autoComplete="new-password" />
      </label>
      <button className="button" type="submit">
        Update password <span>↗</span>
      </button>
    </form>
  );
}
function ResendVerificationForm({ email = "" }: { email?: string }) {
  return (
    <form method="post" className="form">
      <label>
        Email
        <input name="email" type="email" required autoComplete="email" defaultValue={email} />
      </label>
      <button className="button" type="submit">
        Send link <span>↗</span>
      </button>
      <p>
        <a href="/login">Back to login</a>
      </p>
    </form>
  );
}
function ProfileExact({ user, csrf, consented }: { user: AuthUser; csrf: string; consented: boolean }) {
  return (
    <section className="profile-content">
      <div className="profile-summary card">
        <span className="avatar large">{user.full_name.slice(0, 1).toUpperCase()}</span>
        <div>
          <h2>{user.full_name}</h2>
          <p>{user.normalized_email}</p>
          <small>
            <ShieldCheck aria-hidden size={16} />
            {user.email_verified_at ? "Email verified" : "Email verification pending"}
          </small>
        </div>
      </div>
      <div className="profile-layout">
        <section>
          <h2>Personal details</h2>
          <form className="form card" method="post" action="/profile">
            <input type="hidden" name="csrf" value={csrf} />
            <label>
              Full name
              <input
                name="full_name"
                autoComplete="name"
                defaultValue={user.full_name}
                minLength={2}
                maxLength={120}
                required
              />
            </label>
            <label>
              Email address
              <input type="email" value={user.normalized_email} readOnly />
            </label>
            <label>
              Phone number
              <input
                type="tel"
                autoComplete="tel"
                name="phone"
                defaultValue={user.phone_e164}
                maxLength={24}
                required
              />
            </label>
            <button className="button">Save profile</button>
          </form>
        </section>
        <section>
          <h2>Your account</h2>
          <div className="link-list">
            <a href="/subscriptions">Plan &amp; subscriptions →</a>
            <a href="/devices">My devices →</a>
            <a href="/settings/security">Security settings →</a>
            <a href="/support">Help &amp; support →</a>
            <a href="/terms">Terms &amp; privacy →</a>
            {user.role !== "customer" && <a href="/admin">Staff dashboard →</a>}
          </div>
          <h2>Preferences</h2>
          <form className="form card" method="post" action="/profile/marketing-consent">
            <input type="hidden" name="csrf" value={csrf} />
            <label>
              Marketing emails
              <select name="consented" defaultValue={consented ? "on" : "off"}>
                <option value="on">Opt in</option>
                <option value="off">Opt out</option>
              </select>
            </label>
            <button className="button outline">Save preferences</button>
          </form>
          <a className="button outline" href="/logout">
            <LogOut aria-hidden size={18} />
            Log out
          </a>
        </section>
      </div>
    </section>
  );
}
function profileShell(content: ReactNode) {
  return (
    <Shell title="Profile" active="Profile">
      {content}
    </Shell>
  );
}
