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
import { allowedOrigins, check, config, Problem } from "./core.js";
export function page(
  reply: FastifyReply,
  body: ReactNode,
  title = "Eshiet Data Bundles",
  styles: string[] = [],
  light = false,
) {
  return reply.type("text/html").send(
    "<!doctype html>" +
      renderToStaticMarkup(
        <html lang="en">
          <head>
            <meta charSet="utf-8" />
            <meta name="viewport" content="width=device-width,initial-scale=1" />
            <title>{`${title} · Eshiet Network`}</title>
            <link rel="icon" type="image/svg+xml" href="/assets/favicon.svg" />
            {light ? <link rel="stylesheet" href="/assets/portal.css" /> : <>
              <link rel="stylesheet" href="/assets/main.css" />
              <link rel="stylesheet" href="/assets/account.css" />
              <link rel="stylesheet" href="/assets/product-ui.css" />
            </>}
            {styles.map((href) => (
              <link key={href} rel="stylesheet" href={href} />
            ))}
            {light ? <script src="/assets/portal.js" defer /> : <script src="/assets/app.js" defer />}
          </head>
          <body>{body}</body>
        </html>,
      ),
  );
}
export const portalPage = (reply: FastifyReply, body: ReactNode, title: string) =>
  page(reply, body, title, [], true);
export function server() {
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
    hsts: config.APP_MODE !== "local",
    referrerPolicy: { policy: "same-origin" },
    contentSecurityPolicy: { directives: { "style-src": ["'self'"], "form-action": ["'self'"] } },
  });
  app.register(formbody);
  app.register(cookie);
  const sensitive = new Set([
    "/login",
    "/register",
    "/forgot-password",
    "/reset-password",
    "/resend-verification",
    "/orders/guest",
  ]);
  const bucket = (req: import("fastify").FastifyRequest) =>
    req.method === "POST" && sensitive.has(req.routeOptions.url ?? "")
      ? req.routeOptions.url
      : "general";
  app.register(rateLimit, {
    keyGenerator: (req) => `${req.ip}:${bucket(req)}`,
    max: (req) => (bucket(req) === "general" ? 180 : 15),
    timeWindow: 60000,
    allowList: (req) => req.routeOptions.url === "/assets/*",
  });
  app.register(assets, { root: resolve("public"), prefix: "/assets/" });
  app.addHook("onRequest", async (req, res) => {
    res.header("Cache-Control", "no-store");
    if (!["GET", "HEAD"].includes(req.method) && !req.url.startsWith("/api/v1/webhooks/")) {
      check(
        typeof req.headers.origin === "string" && allowedOrigins.has(req.headers.origin),
        "Untrusted request origin",
        403,
      );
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
          <a href="/">Home</a> · <a href="/dashboard">My account</a> · <a href="/connect">Connect to Eshiet Network</a>
        </main>,
        "Check details",
      );
    return res.send({ error: message, status });
  });
  return app;
}
export type App = import("fastify").FastifyInstance;
