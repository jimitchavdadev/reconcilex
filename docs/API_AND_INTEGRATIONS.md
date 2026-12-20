# API and Integrations — ReconcileX: Automated Financial Reconciliation (F06)

**Verification Status:** `IMPLEMENTED AND VERIFIED`

## 1. API Architecture
JSON-over-HTTP REST API serving the frontend application and automated test clients.

## 2. Detected Endpoints
- `GET /health`
- `GET /reconcile/overview`
- `POST /reconcile/ingest`
- `POST /reconcile/run`
- `PATCH /reconcile/exceptions/:id/approve`

## 3. Validation & Error Responses
- Malformed JSON or missing required parameters return `400 Bad Request` or `422 Unprocessable Entity`.
- Missing resources return `404 Not Found`.
