# ReconcileX — Automated Financial Reconciliation Platform

ReconcileX (`F06`) is an automated financial reconciliation platform that matches transactions across bank statements, payment processors, invoices, and general ledgers using deterministic and fuzzy counterparty-similarity matching, BullMQ background queuing, transactional state locks, and RBAC-protected exception approval.

![TypeScript](https://img.shields.io/badge/TypeScript-5.x-3178C6?logo=typescript&logoColor=white)
![NestJS](https://img.shields.io/badge/NestJS-10-E0234E?logo=nestjs&logoColor=white)
![Angular](https://img.shields.io/badge/Angular-19-DD0031?logo=angular&logoColor=white)
![Prisma](https://img.shields.io/badge/Prisma-5-2D3748?logo=prisma&logoColor=white)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-16-4169E1?logo=postgresql&logoColor=white)
![Redis](https://img.shields.io/badge/Redis-7-DC382D?logo=redis&logoColor=white)

---

## Table of Contents

1. [Problem Statement & Value Proposition](#1-problem-statement--value-proposition)
2. [Key Capabilities](#2-key-capabilities)
3. [Application Screenshots & Visual Verification](#3-application-screenshots--visual-verification)
4. [Technology Stack](#4-technology-stack)
5. [System Architecture](#5-system-architecture)
6. [Major Workflows](#6-major-workflows)
7. [Database & Data Model](#7-database--data-model)
8. [API Overview](#8-api-overview)
9. [Authentication & Security](#9-authentication--security)
10. [Project Directory Structure](#10-project-directory-structure)
11. [Local Setup & Running the Application](#11-local-setup--running-the-application)
12. [Automated Testing & Verification Results](#12-automated-testing--verification-results)
13. [Deployment Notes](#13-deployment-notes)
14. [Limitations & Known Issues](#14-limitations--known-issues)
15. [Development Roadmap](#15-development-roadmap)
16. [Documentation Index](#16-documentation-index)
17. [Contributing](#17-contributing)

---

## 1. Problem Statement & Value Proposition

Finance teams reconciling high-volume bank statements, payment processor payouts, invoices, and internal ledgers face timing lags, minor fee discrepancies, and unreviewed manual overrides.

ReconcileX automates this workflow by:
- Running **deterministic exact matching** (reference, currency, amount, date window) followed by **best-candidate fuzzy matching** using token Jaccard counterparty similarity.
- Executing reconciliation and exception approvals inside **atomic Prisma `$transaction()` blocks** with `409 Conflict` double-approval guards.
- Enforcing **RBAC separation of duties**: `ANALYST` can ingest and run matching, while only `CONTROLLER` or `ADMIN` can approve exceptions with JWT-derived identity.

---

## 2. Key Capabilities

| Capability | Implementation Summary |
|---|---|
| **Deterministic & Fuzzy Matching** | `matching.engine.ts` partitions external (`BANK_STATEMENT`, `PROCESSOR`) vs internal (`INVOICE`, `LEDGER`) records, enforces currency & date tolerances, and scores counterparty similarity (`computeSimilarity`). |
| **Transactional State Integrity** | `runReconciliation()`, `approveException()`, `createRule()`, and `activateRule()` execute inside `prisma.$transaction()` with atomic `UNMATCHED` claims. |
| **BullMQ Background Queue** | `reconcile.queue.ts` registers an active BullMQ `reconcile` queue + `@Processor` backed by Redis 7. |
| **Full Angular 19 Dashboard** | Single + CSV/JSON bulk ingestion (`IngestFormComponent`), source breakdown, matched pairs table, exception approval queue, and rules panel. |
| **RBAC & Rate-Limited Auth** | Salted `scrypt` password hashing, HS256 JWT, `JwtAuthGuard` + `RolesGuard`, and sliding-window login rate limiting. |
| **Live Infrastructure Health** | `GET /api/health` verifies live PostgreSQL and Redis connectivity (`200` ok / `503` degraded). |

---

## 3. Application Screenshots & Visual Verification

All screenshots below were captured from the live application running against PostgreSQL 16, Redis 7, NestJS, and Angular 19.

### Sign-In Screen (`docs/assets/screenshots/login.png`)
![ReconcileX Sign-In](docs/assets/screenshots/login.png)

### Analyst Overview, Matches & Rules (`docs/assets/screenshots/dashboard.png`)
![ReconcileX Dashboard](docs/assets/screenshots/dashboard.png)

### Ingestion, Reconciliation & Controller Approval (`docs/assets/screenshots/workflow-completed.png`)
![ReconcileX Workflow Completed](docs/assets/screenshots/workflow-completed.png)

### Responsive Mobile Layout — `375x812` (`docs/assets/screenshots/mobile-dashboard.png`)
![ReconcileX Mobile](docs/assets/screenshots/mobile-dashboard.png)

| Screenshot | What It Demonstrates | Verification Reference |
|---|---|---|
| `docs/assets/screenshots/login.png` | Sign-in gate blocking unauthenticated access | `reconcilex.spec.ts` test 1 |
| `docs/assets/screenshots/dashboard.png` | `ANALYST` view with KPIs, source breakdown, matches, rules, and hidden Approve button | `reconcilex.spec.ts` test 2 |
| `docs/assets/screenshots/workflow-completed.png` | Live ingestion, reconciliation match, and `CONTROLLER` exception approval persisted | `reconcilex.spec.ts` test 2 |
| `docs/assets/screenshots/mobile-dashboard.png` | Mobile `375x812` responsive layout with `0` horizontal overflow | `reconcilex.spec.ts` test 2 |

---

## 4. Technology Stack

- **Backend**: NestJS 10, TypeScript, Prisma 5, BullMQ 5, `ioredis`, `class-validator`
- **Database & Queue**: PostgreSQL 16, Redis 7
- **Frontend**: Angular 19, TypeScript, RxJS
- **Testing**: Jest (`npm test`), Supertest, Playwright

---

## 5. System Architecture

```mermaid
flowchart LR
    UI["Angular 19 SPA"] -->|"REST + Bearer JWT"| API["NestJS API (/api)"]
    API --> Auth["AuthModule (scrypt + HS256 JWT + RolesGuard)"]
    API --> Rec["ReconcileService ($transaction)"]
    Rec --> Engine["matching.engine.ts (Exact + Jaccard Fuzzy)"]
    Rec --> PG[("PostgreSQL 16 (Prisma)")]
    API --> Queue["BullMQ reconcile queue"] --> Redis[("Redis 7")]
```

---

## 6. Major Workflows

1. **Authentication**: Users log in via `POST /api/auth/login` (`429` after excess failed attempts).
2. **Transaction Ingestion**: `POST /api/reconcile/ingest` validates ISO dates, bounds (`1..500` items), and source enums, persisting `TransactionRecord` rows.
3. **Reconciliation Run**: `POST /api/reconcile/run` (or async BullMQ job) matches `UNMATCHED` records and emits `ReconciliationMatch` or `ExceptionItem` rows atomically.
4. **Exception Approval**: `PATCH /api/reconcile/exceptions/:id/approve` (`CONTROLLER` / `ADMIN` only) marks exceptions `APPROVED` with JWT-derived `approvedBy` and rejects duplicate approvals with `409 Conflict`.

---

## 7. Database & Data Model

| Model | Purpose | Key Constraints |
|---|---|---|
| `User` | Analysts, Controllers, Admins | Unique `email`, `Role` enum, salted `scrypt` `passwordHash` |
| `TransactionRecord` | Ingested financial entries | `source` enum, `status` enum, `currency`, `amountCents`, unique `(source, externalRef)` |
| `ReconciliationRule` | Matching tolerances | `amountToleranceCents`, `dateWindowDays`, `isActive` |
| `ReconciliationMatch` | Confirmed/suggested pairs | FKs to `TransactionRecord`, `MatchType` enum, `confidence` |
| `ExceptionItem` | Unmatched review items | FK to `TransactionRecord`, `ExceptionStatus`, `approvedBy` |

---

## 8. API Overview

| Method & Path | Auth / Role | Purpose |
|---|---|---|
| `GET /api/health` | Public | Live PostgreSQL + Redis connectivity check (`200` / `503`) |
| `POST /api/auth/login` | Public (rate-limited) | Issue HS256 JWT |
| `GET /api/reconcile/overview` | Authenticated | Paginated overview, KPIs, source breakdown, matches, exceptions, rules |
| `POST /api/reconcile/ingest` | `ANALYST`+ | Validate & ingest transactions |
| `POST /api/reconcile/run` | `ANALYST`+ | Execute deterministic + fuzzy matching engine |
| `PATCH /api/reconcile/exceptions/:id/approve` | `CONTROLLER`, `ADMIN` | Atomically approve exception (`409` on re-approval) |
| `POST/PATCH /api/reconcile/rules` | `CONTROLLER`, `ADMIN` | Create or activate matching rules |

---

## 9. Authentication & Security

- **Password Hashing**: `crypto.scryptSync` with per-user random 16-byte salts.
- **RBAC**: `JwtAuthGuard` + `RolesGuard` enforce least privilege (`ANALYST` vs `CONTROLLER` vs `ADMIN`); `approvedBy` is derived from JWT `email`.
- **CORS & Validation**: `CORS_ORIGINS` allowlist; NestJS global `ValidationPipe` (`whitelist: true`, `forbidNonWhitelisted: true`).

---

## 10. Project Directory Structure

```text
reconcilex/
├── backend/
│   ├── prisma/              # schema.prisma, seed.ts
│   ├── src/
│   │   ├── auth/            # auth.service.ts, auth.guard.ts, jwt.util.ts, password.util.ts
│   │   ├── health.controller.ts
│   │   ├── matching.engine.ts
│   │   ├── reconcile.controller.ts
│   │   ├── reconcile.dto.ts
│   │   ├── reconcile.queue.ts
│   │   └── reconcile.service.ts
│   └── test/
├── frontend/
│   ├── src/app/             # app.component.ts, auth.service.ts, login.component.ts, ingest-form.component.ts
│   └── e2e/reconcilex.spec.ts
└── docs/                    # Architecture, DB, API, Security & 8 Audit Reports
```

---

## 11. Local Setup & Running the Application

1. Copy env and start Postgres + Redis:
   ```bash
   cp .env.example .env
   docker compose -f docker-compose.yml -f docker-compose.host.yml up -d
   ```
2. Setup & run Backend (`http://127.0.0.1:14206/api`):
   ```bash
   cd backend && npm install && npx prisma generate && npx prisma db push && npm run prisma:seed
   npm run build && node dist/src/main.js
   ```
3. Run Frontend (`http://127.0.0.1:13206`):
   ```bash
   cd frontend && npm install && npx ng serve --host 127.0.0.1 --port 13206
   ```
   Seeded demo users: `analyst@reconcilex.local` / `AnalystPass123!`, `controller@reconcilex.local` / `ControllerPass123!`.

---

## 12. Automated Testing & Verification Results

| Verification Suite | Result | Scope |
|---|---|---|
| **Backend Jest (`npm test`)** | **7 passed, 2 suites (idempotent)** | Unit + integration tests against PostgreSQL 16 & Redis 7 |
| **Backend Lint & Build** | **Passed** | `tsc --noEmit` & `nest build` |
| **Frontend Build** | **Passed** | `ng build` (`238.50 kB` initial bundle) |
| **Playwright E2E (`reconcilex.spec.ts`)** | **2 passed (4.9s)** | Invalid login, RBAC, UI ingestion, matching, approval persistence, 3 viewports (`0` console/page errors) |

---

## 13. Deployment Notes

- Set `NODE_ENV=production`, a strong `JWT_SECRET` (`>= 32` chars), explicit `CORS_ORIGINS`, and managed PostgreSQL 16 + Redis 7.

---

## 14. Limitations & Known Issues

- **Schema Sync**: Uses `prisma db push` in local setup; adopt versioned `prisma migrate deploy` for production releases.
- **In-Memory Login Limiter**: Per-process rate limiting; use Redis-backed throttling for horizontally scaled API pods.

---

## 15. Development Roadmap

- Adopt versioned Prisma migrations and Redis-backed login rate limiting.
- Add direct CSV file upload parsing on the Angular ingestion panel.

---

## 16. Documentation Index

- [AUDIT_REPORT.md](docs/AUDIT_REPORT.md) | [FINAL_QUALITY_REPORT.md](docs/FINAL_QUALITY_REPORT.md)
- [FEATURE_VERIFICATION_MATRIX.md](docs/FEATURE_VERIFICATION_MATRIX.md) | [DEFECT_REGISTER.md](docs/DEFECT_REGISTER.md)
- [SECURITY_AUDIT.md](docs/SECURITY_AUDIT.md) | [CODE_QUALITY_REPORT.md](docs/CODE_QUALITY_REPORT.md)
- [E2E_TEST_REPORT.md](docs/E2E_TEST_REPORT.md) | [REMEDIATION_REPORT.md](docs/REMEDIATION_REPORT.md)
- [SYSTEM_ARCHITECTURE.md](docs/SYSTEM_ARCHITECTURE.md) | [DATABASE_AND_DATA_MODEL.md](docs/DATABASE_AND_DATA_MODEL.md) | [API_AND_INTEGRATIONS.md](docs/API_AND_INTEGRATIONS.md)

---

## 17. Contributing

1. Branch from `audit/remediation` or `dev`.
2. Keep non-generated source files `<= 200` lines.
3. Run `npm test`, `ng build`, and Playwright E2E before opening a pull request.

## License

Copyright 2026 Jimit Chavda. Licensed under the [Apache License, Version 2.0](LICENSE).
