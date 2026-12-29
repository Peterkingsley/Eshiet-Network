import { buildApp } from "./app.js";
import { config } from "./core.js";
import { logOutboundIp } from "./outbound-ip.js";
import { applyMigrations } from "./migrations.js";
import { retryCouponDeliveries } from "./billing.js";

await applyMigrations();
const app = buildApp();
await app.listen({ port: config.PORT, host: config.HOST });
void retryCouponDeliveries().catch((error) => app.log.error({ error }, "Coupon email retry failed"));
const retryTimer = setInterval(() => {
  void retryCouponDeliveries().catch((error) => app.log.error({ error }, "Coupon email retry failed"));
}, 5 * 60 * 1000);
retryTimer.unref();
if (process.env.RENDER === "true" && config.PAYMENT_PROVIDER === "kora") void logOutboundIp();
