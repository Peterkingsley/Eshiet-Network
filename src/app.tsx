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
import { omadaRoutes } from "./omada.js";
import { dataRequestRoutes } from "./data-requests.js";
export function buildApp() {
  const root = server();
  root.register(async (app) => {
    registerAuthRoutes(app);
    registerPaymentRoutes(app);
    planRoutes(app);
    dashboardRoutes(app);
    portalRoutes(app);
    omadaRoutes(app);
    adminRoutes(app);
    supportRoutes(app);
    comingSoonRoutes(app);
    accountRoutes(app);
    dataRequestRoutes(app);
    app.get("/health", async () => {
      await sql`select 1 from plans limit 1`;
      return { status: "ok" };
    });
    app.get("/api/v1/plans", plans);
    app.get("/", async (req, res) => {
      const query = req.query as { area?: unknown };
      const area = typeof query.area === "string" ? query.area.trim().slice(0, 120) : "";
      const [offers, locations] = await Promise.all([
        plans(),
        sql<{ name: string; public_address: string }[]>`select name, public_address from sites
          where active and nullif(trim(public_address), '') is not null order by name`,
      ]);
      return page(
        res,
        <Home offers={offers} locations={locations} area={area} />,
        "Eshiet Network | Prepaid unlimited Wi-Fi",
        ["/assets/landing.css"],
      );
    });
  });
  return root;
}
