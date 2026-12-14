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
 values(${name === "customer" ? "Ada Demo" : `Demo ${name}`},${email},'+2348000000000',${hash},now(),${role})
 on conflict(normalized_email) do update set
   full_name=excluded.full_name,
   phone_e164=excluded.phone_e164,
   password_hash=excluded.password_hash,
   email_verified_at=excluded.email_verified_at,
   role=excluded.role,
   status='active',
   updated_at=now()`;
    console.log(email, role);
  }
} finally {
  await sql.end();
}
