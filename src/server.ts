import { buildApp } from "./app.js";
import { config } from "./core.js";
import { logOutboundIp } from "./outbound-ip.js";
import { applyMigrations } from "./migrations.js";

await applyMigrations();
const app = buildApp();
await app.listen({ port: config.PORT, host: config.HOST });
if (process.env.RENDER === "true" && config.PAYMENT_PROVIDER === "kora") void logOutboundIp();
