# Deployment

Local development uses Compose for PostgreSQL and Redis. A future Render deployment should run `npm ci`, `npm run migrate`, then `npm run build` and `npm start`, with HTTPS, managed PostgreSQL, Redis, secret environment variables and private gateway connectivity. Do not deploy this Phase 1 catalogue as a payment or network-authorizing service. Add backups, restore drills, migrations, health checks, structured logs and a staging smoke test before production.
