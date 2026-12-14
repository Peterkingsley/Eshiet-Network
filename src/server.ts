import { buildApp } from "./app.js";
import { config } from "./core.js";

const app = buildApp();
await app.listen({ port: config.PORT, host: config.HOST });
