# Business Logic and Workflows — ReconcileX: Automated Financial Reconciliation (F06)

**Verification Status:** `IMPLEMENTED AND VERIFIED`

## 1. Core Domain Workflows
```mermaid
sequenceDiagram
    participant U as User
    participant FE as Frontend
    participant API as Backend API
    participant DB as Database
    U->>FE: Submit domain action / query
    FE->>API: HTTP Request (JSON)
    API->>API: Validate & compute domain rules
    API->>DB: Persist / Query state
    DB-->>API: Rows / Result
    API-->>FE: JSON Response
    FE-->>U: Updated UI state
```

## 2. Implemented Feature Summary
# ReconcileX (`F06`) — Project Status

- **Status**: COMPLETED
- **Category**: 3. Financial Infrastructure
- **Directory**: `F/reconcilex`

## Implemented Features

- **Backend (`backend/`)**:
  - Prisma schema (`TransactionSource`, `ReconciliationRule`, `ReconciliationMatch`, `ReconciliationException`) seeded with sample bank, processor, invoice, and ledger records.
  - Deterministic & fuzzy matching engine (`src/matching.engine.ts`) with exact reference matching, amount/date tolerance window matching, and counterparty similarity scoring.
  - NestJS REST API (`src/reconcile.controller.ts`, `src/reconcile.service.ts`) exposing `/api/health`, `/api/reconcile/overview`, `/api/reconcile/ingest`, `/api/reconcile/run`, and `/api/reconcile/exceptions/:id/approve`.
  - BullMQ queue integration over Redis (`16506`) for asynchronous reconciliation jobs.
- **Frontend (`frontend/`)**:
  - Angular 19 standalone dashboard (`src/app/app.component.ts`) displaying reconciliation metrics, source breakdown, match/exception tables, CSV/JSON ingestion form, one-click reconciliation runner, and exception approval actions.

## Verification

- Backend lint, build, and Jest tests (`test/matching.spec.ts`, `test/reconcile.e2e-spec.ts`): 2 suites, 2 tests passed.
- Frontend production build (`ng build`): passed.
- Frontend Playwright E2E (`e2e/reconcilex.spec.ts`): 1 test passed against live NestJS API (`14206`) and Angular server (`13206`).

