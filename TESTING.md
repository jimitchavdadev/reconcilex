# Testing Guide — ReconcileX

## Backend Unit & Integration E2E Tests (Jest)
Requires live PostgreSQL and Redis configured via `DATABASE_URL`, `REDIS_HOST`, and `REDIS_PORT`:
```bash
cd backend
npm run lint
npm run build
npm test
```
- `test/matching.spec.ts`: Unit tests for exact matching, date-window/currency guards, counterparty similarity scoring, best-candidate fuzzy selection, and cross-source partitioning.
- `test/reconcile.e2e-spec.ts`: Idempotent API integration suite testing `/api/health`, JWT login & 401 guards, DTO validation (`400`), deduplicated ingestion, transactional reconciliation, RBAC (`403` for `ANALYST`, `200` for `CONTROLLER`), double-approval `409` guard, and BullMQ async job execution.

## Frontend E2E Tests (Playwright)
Requires the backend API and built/served Angular frontend running:
```bash
cd frontend
npm run build
PLAYWRIGHT_BASE_URL=http://127.0.0.1:13206 npx playwright test --reporter=list
```
- `e2e/reconcilex.spec.ts`: Verifies invalid login error handling, `ANALYST` vs `CONTROLLER` RBAC, UI transaction ingestion, reconciliation engine execution, exception approval persistence across `page.reload()`, responsive layout (`1440x900`, `768x1024`, `375x812`), and zero console/page errors.
