import { NoticeStatus, Prisma } from '@prisma/client';
import { prisma } from '../../config/prisma';
import { AppError } from '../../middleware/errorHandler';
import { AuthContext } from '../../types/express';
import { getAssignedBatchIds, verifyUnitBatchAccess } from '../../utils/tenantScope';

export async function listUnitNotices(
  unitId: string,
  auth: AuthContext,
  query: {
    status?: NoticeStatus;
    category?: string;
    search?: string;
  },
) {
  const assignedBatchIds = getAssignedBatchIds(auth);

  const where: Prisma.NoticeWhereInput = {
    unitId,
    deletedAt: null,
    ...(assignedBatchIds
      ? {
          OR: [{ targetBatchId: null }, { targetBatchId: { in: assignedBatchIds } }],
        }
      : {}),
    ...(query.status ? { status: query.status } : {}),
    ...(query.category ? { category: { equals: query.category, mode: 'insensitive' } } : {}),
    ...(query.search
      ? {
          AND: [
            {
              OR: [
                { title: { contains: query.search, mode: 'insensitive' } },
                { content: { contains: query.search, mode: 'insensitive' } },
              ],
            },
          ],
        }
      : {}),
  };

  const notices = await prisma.notice.findMany({
    where,
    include: {
      targetBatch: { select: { id: true, name: true, academicYear: true } },
      createdBy: { select: { fullName: true } },
    },
    orderBy: [{ isPinned: 'desc' }, { createdAt: 'desc' }],
  });

  return notices.map((n) => ({
    id: n.id,
    title: n.title,
    content: n.content,
    category: n.category,
    status: n.status,
    isPinned: n.isPinned,
    isPublic: n.isPublic,
    publishAt: n.publishAt,
    expiresAt: n.expiresAt,
    targetBatch: n.targetBatch,
    createdByName: n.createdBy?.fullName ?? null,
    createdAt: n.createdAt,
    updatedAt: n.updatedAt,
  }));
}

export async function createUnitNotice(
  unitId: string,
  auth: AuthContext,
  input: {
    title: string;
    content: string;
    category: string;
    targetBatchId?: string | null;
    status: NoticeStatus;
    isPinned: boolean;
    isPublic: boolean;
    expiresAt?: Date | null;
  },
) {
  if (input.targetBatchId) {
    await verifyUnitBatchAccess(unitId, input.targetBatchId, auth);
  }

  return prisma.notice.create({
    data: {
      unitId,
      title: input.title,
      content: input.content,
      category: input.category,
      targetBatchId: input.targetBatchId ?? null,
      status: input.status,
      isPinned: input.isPinned,
      isPublic: input.isPublic,
      publishAt: input.status === NoticeStatus.PUBLISHED ? new Date() : null,
      expiresAt: input.expiresAt ?? null,
      createdByUserId: auth.userId,
    },
    include: {
      targetBatch: { select: { id: true, name: true, academicYear: true } },
    },
  });
}

export async function updateUnitNotice(
  unitId: string,
  noticeId: string,
  auth: AuthContext,
  input: {
    title?: string;
    content?: string;
    category?: string;
    targetBatchId?: string | null;
    status?: NoticeStatus;
    isPinned?: boolean;
    isPublic?: boolean;
    expiresAt?: Date | null;
  },
) {
  const existing = await prisma.notice.findFirst({
    where: { id: noticeId, unitId, deletedAt: null },
  });

  if (!existing) {
    throw new AppError('Notice not found in your unit', 404, 'NOTICE_NOT_FOUND');
  }

  if (input.targetBatchId) {
    await verifyUnitBatchAccess(unitId, input.targetBatchId, auth);
  }

  return prisma.notice.update({
    where: { id: existing.id },
    data: {
      ...(input.title !== undefined ? { title: input.title } : {}),
      ...(input.content !== undefined ? { content: input.content } : {}),
      ...(input.category !== undefined ? { category: input.category } : {}),
      ...(input.targetBatchId !== undefined ? { targetBatchId: input.targetBatchId } : {}),
      ...(input.status !== undefined
        ? {
            status: input.status,
            publishAt:
              input.status === NoticeStatus.PUBLISHED && !existing.publishAt
                ? new Date()
                : existing.publishAt,
          }
        : {}),
      ...(input.isPinned !== undefined ? { isPinned: input.isPinned } : {}),
      ...(input.isPublic !== undefined ? { isPublic: input.isPublic } : {}),
      ...(input.expiresAt !== undefined ? { expiresAt: input.expiresAt } : {}),
    },
    include: {
      targetBatch: { select: { id: true, name: true, academicYear: true } },
    },
  });
}

export async function deleteUnitNotice(unitId: string, noticeId: string) {
  const existing = await prisma.notice.findFirst({
    where: { id: noticeId, unitId, deletedAt: null },
  });

  if (!existing) {
    throw new AppError('Notice not found in your unit', 404, 'NOTICE_NOT_FOUND');
  }

  await prisma.notice.update({
    where: { id: existing.id },
    data: { deletedAt: new Date(), status: NoticeStatus.ARCHIVED },
  });
}
