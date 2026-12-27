import { supportRoutes } from "./support.js";
import { adminRoutes } from "./admin.js";
import { portalRoutes } from "./portal.js";
import { dashboardRoutes } from "./dashboard.js";
import { planRoutes } from "./plans.js";
import { plans, sql } from "./core.js";
import { Home } from "./home.js";
import { page, server } from "./http.js";
import { registerAuthRoutes } from "./auth.js";
import { registerPaymentRoutes } from "./payments.js";
import { comingSoonRoutes } from "./coming-soon.js";
import { accountRoutes } from "./account.js";
export function buildApp() {
  const root = server();
  root.register(async (app) => {
    registerAuthRoutes(app);
    registerPaymentRoutes(app);
    planRoutes(app);
    dashboardRoutes(app);
    portalRoutes(app);
    adminRoutes(app);
    supportRoutes(app);
    comingSoonRoutes(app);
    accountRoutes(app);
    app.get("/health", async () => {
      await sql`select 1 from plans limit 1`;
      return { status: "ok" };
    });
    app.get("/api/v1/plans", plans);
    app.get("/", async (_, res) =>
      page(res, <Home offers={await plans()} />, "Unlimited Wi-Fi for work, study and play", [
        "/assets/landing.css",
      ]),
    );
  });
  return root;
}
