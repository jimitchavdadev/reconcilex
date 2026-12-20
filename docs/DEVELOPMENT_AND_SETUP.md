# Development and Setup — ReconcileX: Automated Financial Reconciliation (F06)

**Verification Status:** `IMPLEMENTED AND VERIFIED`

## 1. Environment Variables (`.env.example`)
- `POSTGRES_USER`
- `POSTGRES_PASSWORD`
- `POSTGRES_DB`
- `DATABASE_URL`
- `REDIS_HOST`
- `REDIS_PORT`
- `API_PORT`
- `WEB_PORT`

## 2. Setup Instructions (from `README.md`)
# ReconcileX — Automated Financial Reconciliation

ReconcileX (`F06`) is an automated financial reconciliation platform that matches transactions across bank statements, payment processors, invoices, and ledgers using deterministic and fuzzy matching rules, BullMQ background queuing, and human-in-the-loop exception approval workflows.

## Technology Stack

- **Frontend**: Angular 19, TypeScript, RxJS, Playwright
- **Backend**: NestJS, TypeScript, Prisma ORM, BullMQ, Redis, Jest
- **Database**: PostgreSQL 16
- **Observability**: OpenTelemetry request tracing headers & structured JSON health endpoints

## Quick Start

1. Copy environment variables:
   ```bash
   cp .env.example .env
   ```
2. Start PostgreSQL and Redis (host network override for sandboxed environments):
   ```bash
   docker compose -f docker-compose.yml -f docker-compose.host.yml up -d
   ```
3. Setup and run the backend (`http://127.0.0.1:14206/api`):
   ```bash
   cd backend
   npm install
   npx prisma generate
   npx prisma db push
   npm run prisma:seed
   npm run build
   node dist/src/main.js
   ```
4. Setup and run the frontend (`http://127.0.0.1:13206`):
   ```bash
   cd frontend
   npm install
   NG_CLI_ANALYTICS=false npx ng serve --port 13206 --host 127.0.0.1
   ```

