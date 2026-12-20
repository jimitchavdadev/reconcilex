# Codebase Guide — ReconcileX: Automated Financial Reconciliation (F06)

**Verification Status:** `IMPLEMENTED AND VERIFIED`

## 1. Directory & File Inventory
Total tracked source/config files (excluding `node_modules`, `.next`, `.git`, build caches): **35**

```text
.env
.env.example
.gitignore
CHANGELOG.md
PROJECT_STATUS.md
README.md
TESTING.md
docker-compose.host.yml
docker-compose.yml
backend/jest.config.ts
backend/nest-cli.json
backend/package-lock.json
backend/package.json
backend/tsconfig.build.json
backend/tsconfig.json
backend/prisma/schema.prisma
backend/prisma/seed.ts
backend/src/app.module.ts
backend/src/main.ts
backend/src/matching.engine.ts
backend/src/prisma.module.ts
backend/src/reconcile.controller.ts
backend/src/reconcile.service.ts
backend/test/matching.spec.ts
backend/test/reconcile.e2e-spec.ts
frontend/angular.json
frontend/package-lock.json
frontend/package.json
frontend/playwright.config.ts
frontend/tsconfig.app.json
frontend/e2e/reconcilex.spec.ts
frontend/src/index.html
frontend/src/main.ts
frontend/src/styles.css
frontend/src/app/app.component.ts
```

## 2. Entry Points & Key Files
- **Frontend entry/pages:**
- `frontend/src/app/app.component.ts`
- **Test suites:**
- `backend/test/matching.spec.ts`
- `frontend/e2e/reconcilex.spec.ts`

## 3. Dependency Management
- **Backend packages:** @nestjs/bullmq, @nestjs/cli, @nestjs/common, @nestjs/core, @nestjs/platform-express, @nestjs/testing, @prisma/client, @types/express, @types/jest, @types/node, @types/supertest, bullmq, class-transformer, class-validator, helmet, ioredis, jest, prisma, reflect-metadata, rxjs, supertest, ts-jest, ts-node, typescript
- **Frontend packages:** @angular-devkit/build-angular, @angular/cli, @angular/common, @angular/compiler, @angular/compiler-cli, @angular/core, @angular/forms, @angular/platform-browser, @angular/platform-browser-dynamic, @playwright/test, rxjs, tslib, typescript, zone.js
