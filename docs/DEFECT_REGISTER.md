# Defect Register — ReconcileX

| ID | Severity | Component | Baseline Defect | Remediation & Verification | Status |
|---|---|---|---|---|---|
| `DEF-01` | **P0** | Backend Auth | All `/api/reconcile/*` endpoints unauthenticated; `approvedBy` client-spoofable | Added HS256 JWT + `scrypt` users + `JwtAuthGuard` + `RolesGuard`; `approvedBy` derived from `req.user` | **Resolved** |
| `DEF-02` | **P0** | Backend DB Tx | `runReconciliation()` & `approveException()` lacked `$transaction` and allowed re-approving `APPROVED` exceptions | Wrapped both in `prisma.$transaction()`, added atomic `UNMATCHED` claim & `409 Conflict` guard | **Resolved** |
| `DEF-03` | **P1** | Backend CORS | `app.enableCors({ origin: true, credentials: true })` reflected arbitrary origins | Replaced with `CORS_ORIGINS` allowlist in `main.ts`; verified untrusted origin receives no ACAO header | **Resolved** |
| `DEF-04` | **P1** | Matching Engine | Ignored `description` similarity, ignored `bookedDate` on exact match, unsorted first-wins fuzzy match | Added `computeSimilarity()`, exact date-window & currency checks, best-candidate scoring, `partitionSides()` | **Resolved** |
| `DEF-05` | **P1** | Prisma Schema | Missing FKs, unique constraints, enums, and `currency` column | Added `@relation` FKs, `@unique` on `(source, externalRef)`, `leftTxId`, `rightTxId`, `txId`, and enums | **Resolved** |
| `DEF-06` | **P1** | DTO Validation | Invalid `bookedDate` caused `HTTP 500`; missing array/string bounds | Added `@IsDateString()`, `@ArrayMinSize(1)`, `@ArrayMaxSize(500)`, `@MaxLength`, numeric bounds (`400`) | **Resolved** |
| `DEF-07` | **P1** | Frontend UI | Missing login, ingestion form, matches table, rules view, source breakdown | Implemented `LoginComponent`, `IngestFormComponent`, and full dashboard in `AppComponent` | **Resolved** |
| `DEF-08` | **P1** | Frontend UX/Config | Hardcoded `14206` URL, hardcoded `controller@reconcilex.local`, silent HTTP errors | Added `api.config.ts`, `AuthService`, error/success banners, loading/disabled states, empty states | **Resolved** |
| `DEF-09` | **P2** | Health & Queue | Stubbed `/api/health` and unused `BullModule.forRoot` | Implemented live Postgres+Redis check (`503` on failure) and `ReconcileProcessor` + `ReconcileQueueService` | **Resolved** |
| `DEF-10` | **P2** | Queries & Rules | Unbounded `getOverview()`, non-deterministic `findFirst` rule | Added `limit`/`offset` pagination, `groupBy` source breakdown, `orderBy: { createdAt: 'desc' }`, rule endpoints | **Resolved** |
