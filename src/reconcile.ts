import { sweep } from "./billing.js";
import { sql } from "./core.js";
try {
  const result = await sweep();
  console.log(JSON.stringify(result));
  if (result.failures) process.exitCode = 1;
} finally {
  await sql.end();
}
