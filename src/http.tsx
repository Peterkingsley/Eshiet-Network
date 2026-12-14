import { resolve } from "node:path";
import cookie from "@fastify/cookie";
import formbody from "@fastify/formbody";
import helmet from "@fastify/helmet";
import rateLimit from "@fastify/rate-limit";
import assets from "@fastify/static";
import Fastify, { type FastifyReply } from "fastify";
import type { ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { ZodError } from "zod";
import { check, config, Problem } from "./core.js";
export function page(reply: FastifyReply, body: ReactNode, title = "Community Wi-Fi") {
  return reply.type("text/html").send(
    "<!doctype html>" +
      renderToStaticMarkup(
        <html lang="en">
          <head>
            <meta charSet="utf-8" />
            <meta name="viewport" content="width=device-width,initial-scale=1" />
            <title>{`${title} · Eshiet Network`}</title>
            <link rel="stylesheet" href="/assets/main.css" />
            <script src="/assets/app.js" defer />
          </head>
          <body>{body}</body>
        </html>,
      ),
  );
}
export function server() {
  const authAttempts = new Map<string, { started: number; count: number }>();
  const app = Fastify({
    logger:
      process.env.NODE_ENV === "test"
        ? false
        : {
            level: "info",
            serializers: { req: (req) => ({ method: req.method, url: req.url.split("?")[0] }) },
          },
    bodyLimit: 16384,
  });
  app.register(helmet, {
    contentSecurityPolicy: { directives: { "style-src": ["'self'"], "form-action": ["'self'"] } },
  });
  app.register(formbody);
  app.register(cookie);
  app.register(rateLimit, { max: 100, timeWindow: 60000 });
  app.register(assets, { root: resolve("public"), prefix: "/assets/" });
  app.addHook("onRequest", async (req, res) => {
    res.header("Cache-Control", "no-store");
    if (req.method === "POST" && /^\/(login|register|forgot-password|resend-verification)$/.test(req.url.split("?")[0])) {
      const key = `${req.ip}:${req.url.split("?")[0]}`;
      const now = Date.now();
      const current = authAttempts.get(key);
      if (!current || now - current.started >= 60_000) authAttempts.set(key, { started: now, count: 1 });
      else { current.count += 1; if (current.count > 100) throw new Problem("Please try again later.", 429); }
    }
    if (!["GET", "HEAD"].includes(req.method) && !req.url.startsWith("/api/v1/webhooks/")) {
      check(req.headers.origin === config.ORIGIN, "Untrusted request origin", 403);
    }
  });
  app.setErrorHandler((err: any, req, res) => {
    const status = err instanceof ZodError ? 400 : (err.statusCode ?? 500);
    if (status >= 500) req.log.error({ code: err.code }, "Request failed");
    const message =
      err instanceof Problem
        ? err.message
        : status === 429
          ? "Please try again later."
          : status >= 500
            ? "Service unavailable. Please try again."
            : "Check the details and try again.";
    res.status(status);
    if (req.headers.accept?.includes("text/html"))
      return page(
        res,
        <main className="panel">
          <h1>Unable to continue</h1>
          <p role="alert">{message}</p>
          <a href="/">Home</a> · <a href="/dashboard">My account</a> · <a href="/portal">Portal</a>
        </main>,
        "Check details",
      );
    return res.send({ error: message, status });
  });
  return app;
}
export type App = ReturnType<typeof server>;
