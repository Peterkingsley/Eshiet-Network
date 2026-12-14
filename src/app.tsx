import { plans, sql } from "./core.js";
import { Home } from "./home.js";
import { page, server } from "./http.js";
export function buildApp() {
  const app = server();
  app.get("/health", async () => {
    await sql`select 1 from plans limit 1`;
    return { status: "ok" };
  });
  app.get("/api/v1/plans", plans);
  app.get("/", async (_, res) => page(res, <Home offers={await plans()} />));
  return app;
}
