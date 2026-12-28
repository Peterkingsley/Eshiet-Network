import { issue } from "./coupons.js";
import { readdirSync, readFileSync } from "node:fs";
import { deviceLimit, hash, sql } from "./core.js";

try {
  await sql.begin(async (tx) => {
    let backfillCoupons = false;
    await tx`select pg_advisory_xact_lock(982347)`;
    await tx`create table if not exists migrations(name text primary key, digest text not null)`;
    for (const name of readdirSync("db")
      .filter((n) => n.endsWith(".sql"))
      .sort()) {
      const source = readFileSync(`db/${name}`, "utf8");
      const [old] = await tx`select digest from migrations where name=${name}`;
      if (old) {
        if (old.digest !== hash(source)) throw Error(`Modified migration ${name}`);
        continue;
      }
      await tx.unsafe(source);
      await tx`insert into migrations values(${name},${hash(source)})`;
      console.log("Applied", name);
      if (name === "006_entitlements.sql") {
        backfillCoupons = true;
      }
    }
    if (backfillCoupons) {
      const previous =
        await tx`select id,speed_policy_snapshot from subscriptions where status='active' and expires_at>now()`;
      for (const row of previous) await issue(tx, row.id, deviceLimit(row.speed_policy_snapshot));
    }
  });
} finally {
  await sql.end();
}
