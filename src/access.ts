import type { FastifyRequest } from "fastify";
import { check, sessionCsrf, sessionFor, requireVerified, type Tx } from "./core.js";
export const current = (req: FastifyRequest) => sessionFor(req.cookies.eshiet_session);
export async function csrf(req: FastifyRequest) {
  const value = (req.body as { csrf?: unknown } | undefined)?.csrf ?? req.headers["x-csrf-token"];
  check(
    typeof value === "string" && (await sessionCsrf(req.cookies.eshiet_session, value)),
    "Invalid form token.",
    403,
  );
}
export async function member(req: FastifyRequest) {
  const user = await current(req);
  check(user, "Please log in first.", 401);
  if (req.method === "POST") await csrf(req);
  return user;
}
export async function verified(req: FastifyRequest) {
  return requireVerified(await member(req));
}
export async function staff(req: FastifyRequest, roles = ["admin"]) {
  const u = await verified(req);
  check(roles.includes(u.role), "Staff permission required.", 403);
  return u;
}
export async function audit(
  tx: Tx,
  actor: string,
  action: string,
  target: string,
  reason: string,
  request: string,
  before: unknown = null,
  after: unknown = null,
) {
  await tx`insert into admin_audit_logs(actor,action,target,reason,request_id,before_state,after_state)
 values(${actor},${action},${target},${reason},${request},${JSON.stringify(before)}::jsonb,${JSON.stringify(after)}::jsonb)`;
}
