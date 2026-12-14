import { buildApp } from "./app.js";
import { config } from "./core.js";

const app = buildApp();
await app.listen({ port: config.PORT, host: config.APP_MODE === "local" ? "127.0.0.1" : "0.0.0.0" });
