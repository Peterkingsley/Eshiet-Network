import { check, config, local, sql, passwordHash } from "./core.js";
try {
  check(
    local && config.PAYMENT_PROVIDER === "mock" && config.DEMO_PASSWORD,
    "Seed only in local mock mode with a generated password.",
  );
  const hash = await passwordHash(config.DEMO_PASSWORD);
  for (const [name, role] of [
    ["customer", "customer"],
    ["friend", "customer"],
    ["admin", "admin"],
    ["approver", "admin"],
    ["support", "support"],
    ["operator", "operator"],
  ]) {
    const email = `${name}@example.test`;
    await sql`insert into users(full_name,normalized_email,phone_e164,password_hash,email_verified_at,role)
 values(${name === "customer" ? "Ada Demo" : `Demo ${name}`},${email},'+2348000000000',${hash},now(),${role}) on conflict(normalized_email) do nothing`;
    console.log(email, role);
  }
} finally {
  await sql.end();
}
