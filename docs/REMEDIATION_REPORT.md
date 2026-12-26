# Remediation Report — ReconcileX

## Summary of Changes on `audit/remediation`
1. **Database Schema & Seeding (`backend/prisma/schema.prisma`, `backend/prisma/seed.ts`)**:
   - Added `User` model with `Role` enum (`ANALYST`, `CONTROLLER`, `ADMIN`) and salted `scrypt` password hashes.
   - Added `MatchType` and `ExceptionStatus` enums, `currency` and `minSimilarity` fields, `@relation` foreign keys, and `@unique` constraints on `(source, externalRef)`, `leftTxId`, `rightTxId`, and `txId`.
   - Made `prisma/seed.ts` idempotent via `upsert`.
2. **Authentication, RBAC & CORS (`backend/src/auth/*`, `backend/src/main.ts`)**:
   - Implemented HS256 JWT signing/verification, `JwtAuthGuard`, `RolesGuard`, and rate-limited `POST /api/auth/login`.
   - Replaced `origin: true` CORS with `CORS_ORIGINS` allowlist.
3. **Transactional Engine & Matching (`backend/src/matching.engine.ts`, `backend/src/reconcile.service.ts`, `backend/src/reconcile.dto.ts`)**:
   - Added `computeSimilarity()` (token Jaccard), exact date-window & currency checks, best-candidate fuzzy matching, and `partitionSides()`.
   - Wrapped `runReconciliation()`, `approveException()`, `createRule()`, and `activateRule()` in `prisma.$transaction()` with `409 Conflict` double-approval guard.
4. **Live Health & BullMQ Queue (`backend/src/health.controller.ts`, `backend/src/reconcile.queue.ts`)**:
   - Wired live Postgres + Redis checks in `GET /api/health` (`503` on failure) and real BullMQ `ReconcileProcessor` + `ReconcileQueueService`.
5. **Angular 19 Frontend (`frontend/src/app/*`, `frontend/src/styles.css`, `frontend/src/index.html`)**:
   - Added configurable API base URL, Login UI, AuthService, single & CSV/JSON bulk ingestion form, source breakdown, matched pairs, rules view, RBAC-gated approval button, loading/error banners, empty states, and responsive breakpoints.
