# ReconcileX — Automated Financial Reconciliation

ReconcileX (`reconcilex`) is a full-stack financial reconciliation platform built with **NestJS**, **Prisma / PostgreSQL**, **BullMQ / Redis**, and **Angular 19**.

## Key Capabilities
- **Authentication & RBAC**: HS256 JWT authentication (`POST /api/auth/login`, `GET /api/auth/me`) with per-user salted `scrypt` password hashing, login rate limiting, and role enforcement (`ANALYST`, `CONTROLLER`, `ADMIN`).
- **Transaction Ingestion**: Validated batch ingestion (`POST /api/reconcile/ingest`) with ISO-8601 date validation, batch bounds (1–500), currency support, and idempotent `(source, externalRef)` deduplication.
- **Deterministic & Fuzzy Matching**: Cross-source matching across `BANK_STATEMENT`, `PROCESSOR`, `INVOICE`, and `LEDGER` with exact ref+amount+date-window matching, counterparty description Jaccard similarity scoring, and best-candidate selection inside `prisma.$transaction()`.
- **Async Queueing (BullMQ)**: Redis-backed `reconcile` queue (`POST /api/reconcile/run-async`, `GET /api/reconcile/jobs/:id`) alongside synchronous `POST /api/reconcile/run`.
- **Exception Approval Workflow**: Controller/Admin-only approval (`PATCH /api/reconcile/exceptions/:id/approve`) with JWT-derived `approvedBy` attribution and `409 Conflict` double-approval guard.
- **Health Monitoring**: `GET /api/health` verifies live PostgreSQL and Redis connectivity (`200` when healthy, `503` when degraded).

## Quick Start
1. Copy `.env.example` to `.env` and set `JWT_SECRET` and `CORS_ORIGINS`.
2. Start PostgreSQL and Redis (`docker compose up -d` or `docker-compose.host.yml`).
3. Backend:
   ```bash
   cd backend
   npx prisma generate
   npx prisma db push
   npm run prisma:seed
   npm run build
   npm start
   ```
4. Frontend:
   ```bash
   cd frontend
   npm run build
   npm start
   ```
5. Seeded demo accounts (development only):
   - `analyst@reconcilex.local` / `AnalystPass123!` (`ANALYST`)
   - `controller@reconcilex.local` / `ControllerPass123!` (`CONTROLLER`)
   - `admin@reconcilex.local` / `AdminPass123!` (`ADMIN`)
