import { RoleName } from '@prisma/client';
import { prisma } from '../config/prisma';
import { AppError } from '../middleware/errorHandler';
import { AuthContext } from '../types/express';

/**
 * Returns the operator's assigned batch IDs if batch-scoped, or null for unit-wide access.
 */
export function getAssignedBatchIds(auth: AuthContext): string[] | null {
  if (auth.role !== RoleName.OPERATOR) {
    return null;
  }
  const batchIds = Array.from(
    new Set(
      auth.operatorAssignments
        .map((a) => a.batchId)
        .filter((id): id is string => Boolean(id)),
    ),
  );
  return batchIds.length > 0 ? batchIds : null;
}

/**
 * Verifies a batch belongs to the caller's unit and is within an operator's batch scope.
 */
export async function verifyUnitBatchAccess(
  unitId: string,
  batchId: string,
  auth: AuthContext,
) {
  const batch = await prisma.batch.findFirst({
    where: {
      id: batchId,
      unitId,
      deletedAt: null,
    },
  });

  if (!batch) {
    throw new AppError('Batch not found in your unit', 404, 'BATCH_NOT_FOUND');
  }

  const assignedBatchIds = getAssignedBatchIds(auth);
  if (assignedBatchIds && !assignedBatchIds.includes(batch.id)) {
    throw new AppError(
      'You are not assigned to access this batch',
      403,
      'FORBIDDEN_BATCH_SCOPE',
    );
  }

  return batch;
}

/**
 * Verifies a cadet belongs to the caller's unit and, when batch-scoped, an assigned batch.
 */
export async function verifyUnitCadetAccess(
  unitId: string,
  cadetId: string,
  auth: AuthContext,
) {
  const cadet = await prisma.cadet.findFirst({
    where: {
      id: cadetId,
      deletedAt: null,
      enrollments: {
        some: { unitId },
      },
    },
    include: {
      enrollments: {
        where: { unitId },
        select: { batchId: true, status: true },
      },
    },
  });

  if (!cadet) {
    throw new AppError('Cadet not found in your unit', 404, 'CADET_NOT_FOUND');
  }

  const assignedBatchIds = getAssignedBatchIds(auth);
  if (assignedBatchIds) {
    const allowed = cadet.enrollments.some(
      (e) => e.batchId && assignedBatchIds.includes(e.batchId),
    );
    if (!allowed) {
      throw new AppError(
        'You are not assigned to access this cadet’s batch',
        403,
        'FORBIDDEN_BATCH_SCOPE',
      );
    }
  }

  return cadet;
}
