import { randomUUID } from "node:crypto";
import { sql, createSession, sessionFor, config, check, local, plans } from "../src/core.js";
import { checkout } from "../src/billing.js";
check(local && config.PAYMENT_PROVIDER === "mock", "Run against a local mock database only.");
export async function account(role = "customer") {
  const [row] =
    await sql`insert into users(full_name,normalized_email,phone_e164,password_hash,email_verified_at,role) values('Test User',${`${randomUUID()}@example.test`},'+2348000000000','disabled',now(),${role}) returning id`;
  const auth = await createSession(row.id);
  const u = await sessionFor(auth.sessionToken);
  check(u, "Missing fixture");
  return {
    u,
    csrf: auth.csrfToken,
    headers: {
      origin: config.ORIGIN,
      cookie: `eshiet_session=${auth.sessionToken}; eshiet_csrf=${auth.csrfToken}`,
    },
  };
}
export async function intent(a: Awaited<ReturnType<typeof account>>, name?: string) {
  const plan = (await plans()).find((p) => p.name === name);
  const key = randomUUID();
  const url = await checkout(
    a.u,
    plan
      ? { kind: "kora", planId: plan.id, version: plan.version, key }
      : { kind: "topup", amount: 70000, fee: config.TOPUP_FEE ?? 0, key },
  );
  const ref = url.split("/").pop() ?? "";
  await sql`update payments set mock_result='succeeded' where provider_reference=${ref}`;
  return ref;
}
