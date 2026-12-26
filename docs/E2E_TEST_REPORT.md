# E2E Test Report — ReconcileX

## 1. Backend Integration & Unit Tests (Jest)
- **Command:** `npm test` (`jest --runInBand`) against live PostgreSQL (`127.0.0.1:25106`) and Redis (`127.0.0.1:26106`).
- **Idempotency:** Executed twice consecutively; both runs passed with identical results (`2 passed, 2 total` suites; `7 passed, 7 total` tests).
- **Suites:**
  - `test/matching.spec.ts` (3 tests): exact + fuzzy best-candidate selection, date-window/currency rejection, `minSimilarity` & `partitionSides()`.
  - `test/reconcile.e2e-spec.ts` (4 tests): live `/api/health`, JWT login + `401` guards, DTO `400` validation + deduplicated ingestion + `$transaction` reconciliation + `ANALYST` `403` / `CONTROLLER` `200` / double-approval `409`, and BullMQ `/run-async` + `/jobs/:id`.

## 2. Frontend Browser E2E Tests (Playwright + Chromium)
- **Command:** `PLAYWRIGHT_BASE_URL=http://127.0.0.1:29106 npx playwright test --reporter=list`
- **Result:** `2 passed (4.9s)` with **0 console errors** and **0 uncaught page errors**.
- **Covered Flows (`frontend/e2e/reconcilex.spec.ts`):**
  1. Unauthenticated login screen + invalid password error banner (`Invalid email or password`).
  2. `ANALYST` login, verification of KPIs, Matched Pairs, Reconciliation Rules, and absence of `Approve` buttons.
  3. Client-side form validation + ingesting matching pair (`PW-MATCH-1`) and unmatched item (`PW-EXC-1`) via UI.
  4. Running reconciliation engine and verifying completion notice.
  5. `CONTROLLER` login, approving an `OPEN` exception, verifying `Approved by controller@reconcilex.local`, and confirming persistence across `page.reload()`.
  6. Responsive layout checks (`document.documentElement.scrollWidth <= window.innerWidth`) and screenshots saved in `test-results/desktop.png`, `test-results/tablet.png`, and `test-results/mobile.png`.
