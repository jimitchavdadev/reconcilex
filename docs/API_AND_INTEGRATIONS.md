# API & Integrations — ReconcileX

Global prefix: `/api` (`backend/src/main.ts`). All `/api/reconcile/*` routes require `Authorization: Bearer <token>`.

| Method | Path | Roles | Description |
|---|---|---|---|
| `GET` | `/api/health` | Public | Live PostgreSQL + Redis health check (`200` ok / `503` degraded). |
| `POST` | `/api/auth/login` | Public (rate-limited) | Authenticates user email/password, returns HS256 `accessToken` and `user`. |
| `GET` | `/api/auth/me` | Authenticated | Returns current authenticated user profile. |
| `GET` | `/api/reconcile/overview` | `ANALYST`, `CONTROLLER`, `ADMIN` | Paginated (`limit`, `offset`) overview, `sourceBreakdown`, `transactions`, `matches`, `exceptions`, `rules`. |
| `POST` | `/api/reconcile/ingest` | `ANALYST`, `CONTROLLER`, `ADMIN` | Validates `IngestDto` (`1..500` items, `@IsDateString()`), deduplicates on `(source, externalRef)`. Returns `400` on validation errors. |
| `POST` | `/api/reconcile/run` | `ANALYST`, `CONTROLLER`, `ADMIN` | Executes transactional reconciliation run synchronously. |
| `POST` | `/api/reconcile/run-async` | `ANALYST`, `CONTROLLER`, `ADMIN` | Enqueues reconciliation job on BullMQ `reconcile` queue. |
| `GET` | `/api/reconcile/jobs/:id` | `ANALYST`, `CONTROLLER`, `ADMIN` | Returns BullMQ job state and result. |
| `PATCH` | `/api/reconcile/exceptions/:id/approve` | `CONTROLLER`, `ADMIN` | Approves an `OPEN` exception using JWT-derived `approvedBy`. Returns `409` if already processed. |
| `GET` | `/api/reconcile/rules` | `ANALYST`, `CONTROLLER`, `ADMIN` | Lists reconciliation rules. |
| `POST` | `/api/reconcile/rules` | `CONTROLLER`, `ADMIN` | Creates a reconciliation rule. |
| `PATCH` | `/api/reconcile/rules/:id/activate` | `CONTROLLER`, `ADMIN` | Activates a specific rule inside a transaction. |
