import { Prisma } from '@prisma/client';
import { Request } from 'express';
import { prisma } from '../config/prisma';

export interface AuditLogInput {
  unitId?: string | null;
  actorUserId?: string | null;
  action: string;
  entityType: string;
  entityId?: string | null;
  metadata?: Prisma.InputJsonValue;
  req?: Request;
}

export async function recordAuditLog(input: AuditLogInput): Promise<void> {
  try {
    await prisma.auditLog.create({
      data: {
        unitId: input.unitId ?? null,
        actorUserId: input.actorUserId ?? null,
        action: input.action,
        entityType: input.entityType,
        entityId: input.entityId ?? null,
        metadata: input.metadata ?? undefined,
        ipAddress: input.req?.ip ?? null,
        userAgent: input.req?.get('user-agent')?.slice(0, 500) ?? null,
      },
    });
  } catch {
    // Audit log failures must not crash primary auth/API flows in non-critical contexts
  }
}
