# System Architecture

## Modular Monolith Structure

- `apps/backend`: Express REST API (`/api/v1`) organized by domain modules under `src/modules/`.
- `apps/frontend`: React + Vite SPA consuming `/api/v1` via typed API services and TanStack Query.
- `apps/backend/prisma`: PostgreSQL schema, migrations, and development seed scripts.

## Multi-Tenancy & Security Model

- Every tenant-owned entity carries a `unitId` foreign key referencing `Unit`.
- Unit context for `ADMIN` and `OPERATOR` users is strictly resolved from the authenticated server-side session, never from request body/query `unitId`.
- `SUPER_ADMIN` operates at platform scope (`unitId = null`) to manage onboarding, verification, plans, subscriptions, payments, and support.
- All file binaries are stored via storage adapter (local disk in development, Amazon S3 in production); PostgreSQL stores only `FileMetadata`.
