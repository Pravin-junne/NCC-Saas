# Database Design

PostgreSQL managed exclusively via Prisma ORM (`apps/backend/prisma/schema.prisma`).

## Core Entity Groups

1. **Platform & Tenancy**: `Unit`, `UnitVerification`, `Role`, `Permission`, `User`, `Session`, `UserPermission`, `OperatorAssignment`
2. **Cadets & Training**: `Batch`, `Cadet`, `CadetEnrollment` (decoupled from `Cadet` to preserve transfer history), `CadetDocument`, `CadetAchievement`
3. **Parades, Camps & Certificates**: `ParadeSession`, `AttendanceRecord` (unique `[paradeSessionId, cadetId]`), `Camp`, `CampParticipant`, `Certificate`
4. **Communication & Media**: `Notice`, `StudyMaterial`, `Event`, `EventParticipant`, `GalleryAlbum`, `GalleryImage`, `FileMetadata`
5. **SaaS Billing & Governance**: `SubscriptionPlan`, `PlanFeature`, `Subscription`, `Invoice`, `Payment`, `SupportTicket`, `AuditLog`
