# Roles, Permissions, and Tenant Isolation

## Authenticated Roles

Exactly three authenticated user roles exist:

1. `SUPER_ADMIN`: Platform owner (`unitId = null`). Manages units, verifications, subscription plans, payments, platform settings, support, and audit logs.
2. `ADMIN`: Authorized NCC unit administrator (ANO / CTO / Teacher). Strictly scoped to their own `unitId`. Can manage all unit operations and create/configure Operators.
3. `OPERATOR`: Authorized cadet captain or unit operator appointed by an `ADMIN`. Strictly scoped to their unit and explicitly granted permissions (and optional batch assignments).

Cadets are managed data records and do not have login accounts.

## Granular Operator Permissions

- `cadets.view`, `cadets.create`, `cadets.update`
- `batches.view`
- `attendance.view`, `attendance.mark`
- `camps.view`, `camps.participants.manage`
- `certificates.view`
- `notices.view`
- `events.view`, `events.manage`
- `gallery.view`, `gallery.upload`
- `reports.view`

## Backend Enforcement

- Unit context (`req.unitId`) is always derived from `req.session.userId` -> `User.unitId`, never from client-provided `unitId`.
- `requireAuth` validates session, active user status, and approved unit status.
- `requireRole(...)` enforces role boundaries.
- `requirePermission(...)` validates granular operator permissions.
- `assertUnitOwnership(recordUnitId, req.auth)` prevents cross-tenant IDOR access.
