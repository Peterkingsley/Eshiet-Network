# Eshiet Network

Mobile-first community Wi-Fi platform. Phase 1 provides a TypeScript Fastify foundation, PostgreSQL plan catalogue, health endpoint, API plan listing, local Compose services, and an original Eshiet Network landing page. Payment, wallet, identity, coupons, portal authorization and administration are scheduled in later phases.

## Local setup

Requirements are Node.js 24+, Docker and Docker Compose.

```sh
npm install
npm run setup
docker compose up -d --wait
npm run migrate
npm run build
npm run dev
```

Open http://localhost:3000. `GET /health` checks the database. `GET /api/v1/plans` returns the seeded Daily, Weekly and Monthly offers. The database migration is checksum-locked and safe to rerun. `.env` is local-only and never commit it.

The Kora, Resend, Render and MikroTik integrations are deliberately unconfigured sandbox placeholders. Do not treat the mock catalog or local page as proof of payment or internet enforcement.

## Documents

- [Architecture](docs/architecture.md)
- [Product decisions and open questions](docs/product-decisions.md)
- [Implementation plan](docs/implementation-plan.md)
- [Acceptance tests](docs/testing.md)
- [MikroTik lab checklist](docs/network/mikrotik-integration.md)

## Commands

`npm run check` runs lint, TypeScript build and tests. `npm run migrate` applies checksummed SQL. `npm run format` formats source files.
