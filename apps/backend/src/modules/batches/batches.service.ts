import { BatchStatus, EnrollmentStatus, Prisma } from '@prisma/client';
import { prisma } from '../../config/prisma';
import { AppError } from '../../middleware/errorHandler';
import { AuthContext } from '../../types/express';
import { getAssignedBatchIds } from '../../utils/tenantScope';

export async function listUnitBatches(
  unitId: string,
  auth: AuthContext,
  query: { status?: BatchStatus; search?: string },
) {
  const assignedBatchIds = getAssignedBatchIds(auth);

  const where: Prisma.BatchWhereInput = {
    unitId,
    deletedAt: null,
    ...(assignedBatchIds ? { id: { in: assignedBatchIds } } : {}),
    ...(query.status ? { status: query.status } : {}),
    ...(query.search
      ? {
          OR: [
            { name: { contains: query.search, mode: 'insensitive' } },
            { academicYear: { contains: query.search, mode: 'insensitive' } },
            { division: { contains: query.search, mode: 'insensitive' } },
          ],
        }
      : {}),
  };

  const batches = await prisma.batch.findMany({
    where,
    include: {
      _count: {
        select: {
          enrollments: {
            where: { status: EnrollmentStatus.ACTIVE },
          },
          paradeSessions: true,
        },
      },
    },
    orderBy: [{ status: 'asc' }, { academicYear: 'desc' }, { name: 'asc' }],
  });

  return batches.map((b) => ({
    id: b.id,
    name: b.name,
    academicYear: b.academicYear,
    division: b.division,
    startDate: b.startDate,
    endDate: b.endDate,
    status: b.status,
    createdAt: b.createdAt,
    updatedAt: b.updatedAt,
    activeCadetCount: b._count.enrollments,
    paradeSessionCount: b._count.paradeSessions,
  }));
}

export async function createUnitBatch(
  unitId: string,
  input: {
    name: string;
    academicYear: string;
    division: string;
    startDate?: Date | null;
    endDate?: Date | null;
  },
) {
  if (input.startDate && input.endDate && input.endDate < input.startDate) {
    throw new AppError('End date cannot be earlier than start date', 400, 'INVALID_DATE_RANGE');
  }

  const existing = await prisma.batch.findFirst({
    where: {
      unitId,
      name: input.name,
      academicYear: input.academicYear,
      deletedAt: null,
    },
  });

  if (existing) {
    throw new AppError(
      'A batch with this name and academic year already exists in your unit',
      409,
      'BATCH_CONFLICT',
    );
  }

  return prisma.batch.create({
    data: {
      unitId,
      name: input.name,
      academicYear: input.academicYear,
      division: input.division,
      startDate: input.startDate ?? null,
      endDate: input.endDate ?? null,
      status: BatchStatus.ACTIVE,
    },
  });
}

export async function updateUnitBatch(
  unitId: string,
  batchId: string,
  input: {
    name?: string;
    academicYear?: string;
    division?: string;
    status?: BatchStatus;
    startDate?: Date | null;
    endDate?: Date | null;
  },
) {
  const existing = await prisma.batch.findFirst({
    where: { id: batchId, unitId, deletedAt: null },
  });

  if (!existing) {
    throw new AppError('Batch not found', 404, 'BATCH_NOT_FOUND');
  }

  const nextStart = input.startDate !== undefined ? input.startDate : existing.startDate;
  const nextEnd = input.endDate !== undefined ? input.endDate : existing.endDate;
  if (nextStart && nextEnd && nextEnd < nextStart) {
    throw new AppError('End date cannot be earlier than start date', 400, 'INVALID_DATE_RANGE');
  }

  const nextName = input.name ?? existing.name;
  const nextAcademicYear = input.academicYear ?? existing.academicYear;

  if (nextName !== existing.name || nextAcademicYear !== existing.academicYear) {
    const duplicate = await prisma.batch.findFirst({
      where: {
        unitId,
        name: nextName,
        academicYear: nextAcademicYear,
        deletedAt: null,
        id: { not: batchId },
      },
    });
    if (duplicate) {
      throw new AppError(
        'Another batch with this name and academic year already exists',
        409,
        'BATCH_CONFLICT',
      );
    }
  }

  return prisma.batch.update({
    where: { id: batchId },
    data: {
      ...(input.name !== undefined ? { name: input.name } : {}),
      ...(input.academicYear !== undefined ? { academicYear: input.academicYear } : {}),
      ...(input.division !== undefined ? { division: input.division } : {}),
      ...(input.status !== undefined ? { status: input.status } : {}),
      ...(input.startDate !== undefined ? { startDate: input.startDate } : {}),
      ...(input.endDate !== undefined ? { endDate: input.endDate } : {}),
    },
  });
}

export async function deleteUnitBatch(unitId: string, batchId: string) {
  const existing = await prisma.batch.findFirst({
    where: { id: batchId, unitId, deletedAt: null },
    include: {
      _count: {
        select: {
          enrollments: { where: { status: EnrollmentStatus.ACTIVE } },
        },
      },
    },
  });

  if (!existing) {
    throw new AppError('Batch not found', 404, 'BATCH_NOT_FOUND');
  }

  if (existing._count.enrollments > 0) {
    throw new AppError(
      'Cannot delete a batch that still has active cadet enrollments. Transfer or archive cadets first.',
      409,
      'BATCH_HAS_ACTIVE_ENROLLMENTS',
    );
  }

  await prisma.batch.update({
    where: { id: batchId },
    data: {
      status: BatchStatus.ARCHIVED,
      deletedAt: new Date(),
    },
  });
}
