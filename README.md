# NCC Management System — Multi-Tenant SaaS Platform

Centralized, production-oriented multi-tenant SaaS platform for Indian NCC units, colleges, schools, and institutions.

## Architecture Overview

- **Monorepo**: npm workspaces (`apps/frontend`, `apps/backend`)
- **Architecture**: Modular monolith with strict backend tenant isolation (`unitId` derived from authenticated session)
- **Roles**: `SUPER_ADMIN` (platform owner), `ADMIN` (ANO/CTO/unit administrator), `OPERATOR` (authorized cadet captain/operator with granular permissions). Cadets are managed records without individual login accounts.

## Technology Stack

- **Frontend**: React 19, TypeScript, Vite, React Router DOM, Tailwind CSS, Lucide React, TanStack Query, React Hook Form, Zod, Recharts
- **Backend**: Node.js, Express, TypeScript, Zod, Swagger/OpenAPI
- **Database**: PostgreSQL + Prisma ORM + Prisma Migrate + Prisma Seed
- **Testing**: Vitest + Supertest
- **Infrastructure**: Docker & Docker Compose, S3-compatible file storage adapter (local dev / AWS S3 prod)

## Prerequisites

- Node.js >= 20
- npm >= 10
- Docker & Docker Compose (or local PostgreSQL 16/17)

## Installation & Setup

1. Install dependencies from the repository root:
   ```bash
   npm install
   ```

2. Create your local environment file from `.env.example`:
   ```bash
   cp .env.example .env
   ```

3. Start PostgreSQL via Docker Compose:
   ```bash
   docker compose up -d postgres
   ```

4. Generate Prisma client, run database migrations, and seed development data:
   ```bash
   npm run db:generate
   npm run db:migrate
   npm run db:seed
   ```

5. Start backend and frontend development servers:
   ```bash
   npm run dev
   ```
   - Frontend: `http://localhost:5173`
   - Backend API: `http://localhost:4000/api/v1/health`
   - Swagger Docs: `http://localhost:4000/api/docs`

## Useful Commands

- **Type-check all workspaces**: `npm run typecheck`
- **Build all workspaces**: `npm run build`
- **Run automated tests**: `npm run test`
- **Lint all workspaces**: `npm run lint`
- **Run backend only**: `npm run dev:backend`
- **Run frontend only**: `npm run dev:frontend`

## Documentation

- [Architecture](docs/architecture.md)
- [Database Design](docs/database-design.md)
- [Environment Setup](docs/environment-setup.md)
