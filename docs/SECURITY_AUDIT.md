# Security Audit — ReconcileX

## 1. Authentication & Password Storage
- **Password Hashing (`backend/src/auth/password.util.ts`)**: Uses Node `crypto.scryptSync` with a 16-byte random per-user salt (`salt:hex`) and `crypto.timingSafeEqual` verification.
- **JWT Tokens (`backend/src/auth/jwt.util.ts`)**: HS256 signed tokens with `sub`, `email`, `name`, `role`, `iat`, and `exp` (8h TTL), verified with `timingSafeEqual`. Production requires `JWT_SECRET` (`>= 16` chars).
- **Login Rate Limiting (`backend/src/auth/auth.service.ts`)**: Enforces 10 attempts per 60 seconds per `(ip, email)` key, returning `429 Too Many Requests` on abuse.

## 2. Authorization & Audit Integrity
- **Guards (`backend/src/auth/auth.guard.ts`, `reconcile.controller.ts`)**: `JwtAuthGuard` + `RolesGuard` protect every `/api/reconcile/*` route.
- **RBAC Enforcement**:
  - `ANALYST`: Read overview, ingest transactions, run reconciliation, view rules.
  - `CONTROLLER` / `ADMIN`: All analyst actions plus exception approval (`PATCH /api/reconcile/exceptions/:id/approve`) and rule creation/activation.
- **Non-Spoofable Audit Trail**: `approvedBy` and `approvedById` are derived exclusively from the verified JWT payload (`req.user`), never from client request bodies. Double-approval is blocked with `409 Conflict`.

## 3. Transport, Headers & Input Validation
- **CORS (`backend/src/main.ts`)**: Replaced `origin: true` with explicit `CORS_ORIGINS` allowlist; verified `Origin: https://evil.example.com` receives no `Access-Control-Allow-Origin` header.
- **Helmet & ValidationPipe**: `helmet()` security headers enabled; `ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true })` enforces strict DTO schemas (`@IsDateString()`, `@ArrayMinSize(1)`, `@ArrayMaxSize(500)`, `@MaxLength`).
