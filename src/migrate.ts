import { sql } from "./core.js";
import { applyMigrations } from "./migrations.js";

try {
  await applyMigrations();
} finally {
  await sql.end();
}
