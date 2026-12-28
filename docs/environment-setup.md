# Environment Setup

Copy `.env.example` to `.env` at the repository root before running migrations or starting servers.

## Key Variables

- `DATABASE_URL`: PostgreSQL connection string used by Prisma CLI, Prisma Client, and `connect-pg-simple` session storage.
  - **Neon PostgreSQL**: Paste your Neon **Direct connection** string (`postgresql://...neon.tech/neondb?sslmode=require`). SSL is automatically enabled for `neon.tech` and `sslmode=require` URLs.
  - **Docker Compose**: Default maps host port `5433` to container port `5432` to avoid conflicts with any local PostgreSQL service on `5432`.
- `SESSION_SECRET` / `CSRF_SECRET`: Cryptographically random strings (minimum 16 chars; 32+ recommended in production).
- `SEED_*_EMAIL` / `SEED_*_PASSWORD`: Development-only seed credentials consumed by `prisma/seed.ts`.
- `STORAGE_DRIVER`: `local` for development, `s3` for AWS production.
