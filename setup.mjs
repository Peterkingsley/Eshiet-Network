import { randomBytes } from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
const secret = () => randomBytes(32).toString("hex");
if (!existsSync(".env")) {
  const password = secret();
  const config = readFileSync(".env.example","utf8")
    .replace("GENERATE",password).replace("GENERATE",password).replaceAll("GENERATE",secret);
  writeFileSync(".env",config,{mode:0o600,flag:"wx"});
  console.log("Local .env created. See DEMO_PASSWORD for seeded accounts.");
}
