import argon2 from 'argon2';
import { RoleName, SubscriptionStatus } from '@prisma/client';
import { prisma } from '../../config/prisma';
import { AppError } from '../../middleware/errorHandler';

async function resolvePermissionsByCode(codes: string[]) {
  if (codes.length === 0) return [];
  const uniqueCodes = Array.from(new Set(codes));
  const permissions = await prisma.permission.findMany({
    where: { code: { in: uniqueCodes } },
  });
  if (permissions.length !== uniqueCodes.length) {
    const found = new Set(permissions.map((p) => p.code));
    const missing = uniqueCodes.filter((c) => !found.has(c));
    throw new AppError(`Unknown permission codes: ${missing.join(', ')}`, 400, 'INVALID_PERMISSIONS');
  }
  return permissions;
}

async function verifyUnitBatches(unitId: string, batchIds: string[]) {
  if (batchIds.length === 0) return [];
  const uniqueBatchIds = Array.from(new Set(batchIds));
  const batches = await prisma.batch.findMany({
    where: {
      id: { in: uniqueBatchIds },
      unitId,
      deletedAt: null,
    },
    select: { id: true },
  });
  if (batches.length !== uniqueBatchIds.length) {
    throw new AppError(
      'One or more assigned batches do not belong to your unit',
      400,
      'INVALID_BATCH_ASSIGNMENT',
    );
  }
  return uniqueBatchIds;
}

export async function listUnitOperators(unitId: string) {
  const operators = await prisma.user.findMany({
    where: {
      unitId,
      deletedAt: null,
      role: { name: RoleName.OPERATOR },
    },
    select: {
      id: true,
      email: true,
      fullName: true,
      phone: true,
      isActive: true,
      lastLoginAt: true,
      createdAt: true,
      permissions: {
        include: {
          permission: { select: { code: true, module: true, description: true } },
        },
      },
      operatorAssignments: {
        select: {
          id: true,
          batchId: true,
          batch: { select: { id: true, name: true, academicYear: true } },
        },
      },
    },
    orderBy: { createdAt: 'desc' },
  });

  return operators.map((op) => ({
    id: op.id,
    email: op.email,
    fullName: op.fullName,
    phone: op.phone,
    isActive: op.isActive,
    lastLoginAt: op.lastLoginAt,
    createdAt: op.createdAt,
    permissions: op.permissions.map((p) => p.permission.code),
    assignedBatches: op.operatorAssignments
      .filter((a) => a.batch !== null)
      .map((a) => a.batch!),
  }));
}

export async function createUnitOperator(
  unitId: string,
  actorUserId: string,
  input: {
    email: string;
    fullName: string;
    phone?: string;
    password: string;
    permissionCodes: string[];
    batchIds?: string[];
  },
) {
  const existingEmail = await prisma.user.findUnique({ where: { email: input.email } });
  if (existingEmail) {
    throw new AppError('An account with this email already exists', 409, 'EMAIL_CONFLICT');
  }

  const activeSub = await prisma.subscription.findFirst({
    where: {
      unitId,
      status: { in: [SubscriptionStatus.ACTIVE, SubscriptionStatus.TRIAL] },
    },
    include: { plan: true },
    orderBy: { createdAt: 'desc' },
  });

  if (activeSub) {
    const currentOperatorCount = await prisma.user.count({
      where: {
        unitId,
        deletedAt: null,
        isActive: true,
        role: { name: RoleName.OPERATOR },
      },
    });
    if (currentOperatorCount >= activeSub.plan.maxOperators) {
      throw new AppError(
        `Operator limit (${activeSub.plan.maxOperators}) reached for your current plan`,
        403,
        'PLAN_OPERATOR_LIMIT_REACHED',
      );
    }
  }

  const operatorRole = await prisma.role.findUnique({
    where: { name: RoleName.OPERATOR },
  });
  if (!operatorRole) {
    throw new AppError('OPERATOR role is not configured', 500, 'ROLE_MISSING');
  }

  const permissions = await resolvePermissionsByCode(input.permissionCodes);
  const validBatchIds = input.batchIds ? await verifyUnitBatches(unitId, input.batchIds) : [];
  const passwordHash = await argon2.hash(input.password);

  const created = await prisma.$transaction(async (tx) => {
    const user = await tx.user.create({
      data: {
        unitId,
        roleId: operatorRole.id,
        email: input.email,
        passwordHash,
        fullName: input.fullName,
        phone: input.phone ?? null,
        isActive: true,
      },
    });

    if (permissions.length > 0) {
      await tx.userPermission.createMany({
        data: permissions.map((perm) => ({
          userId: user.id,
          permissionId: perm.id,
          grantedByUserId: actorUserId,
        })),
      });
    }

    if (validBatchIds.length > 0) {
      await tx.operatorAssignment.createMany({
        data: validBatchIds.map((batchId) => ({
          unitId,
          userId: user.id,
          batchId,
          resourceType: 'BATCH',
          resourceId: batchId,
        })),
      });
    }

    return user;
  });

  return {
    id: created.id,
    email: created.email,
    fullName: created.fullName,
    phone: created.phone,
    isActive: created.isActive,
    permissions: permissions.map((p) => p.code),
    assignedBatchIds: validBatchIds,
  };
}

export async function updateUnitOperator(
  unitId: string,
  operatorId: string,
  actorUserId: string,
  input: {
    fullName?: string;
    phone?: string | null;
    isActive?: boolean;
    permissionCodes?: string[];
    batchIds?: string[];
  },
) {
  const operator = await prisma.user.findFirst({
    where: {
      id: operatorId,
      unitId,
      deletedAt: null,
      role: { name: RoleName.OPERATOR },
    },
  });

  if (!operator) {
    throw new AppError('Operator not found in your unit', 404, 'OPERATOR_NOT_FOUND');
  }

  const permissions =
    input.permissionCodes !== undefined
      ? await resolvePermissionsByCode(input.permissionCodes)
      : undefined;
  const validBatchIds =
    input.batchIds !== undefined ? await verifyUnitBatches(unitId, input.batchIds) : undefined;

  await prisma.$transaction(async (tx) => {
    await tx.user.update({
      where: { id: operator.id },
      data: {
        ...(input.fullName !== undefined ? { fullName: input.fullName } : {}),
        ...(input.phone !== undefined ? { phone: input.phone } : {}),
        ...(input.isActive !== undefined ? { isActive: input.isActive } : {}),
      },
    });

    if (permissions !== undefined) {
      await tx.userPermission.deleteMany({ where: { userId: operator.id } });
      if (permissions.length > 0) {
        await tx.userPermission.createMany({
          data: permissions.map((perm) => ({
            userId: operator.id,
            permissionId: perm.id,
            grantedByUserId: actorUserId,
          })),
        });
      }
    }

    if (validBatchIds !== undefined) {
      await tx.operatorAssignment.deleteMany({ where: { userId: operator.id, unitId } });
      if (validBatchIds.length > 0) {
        await tx.operatorAssignment.createMany({
          data: validBatchIds.map((batchId) => ({
            unitId,
            userId: operator.id,
            batchId,
            resourceType: 'BATCH',
            resourceId: batchId,
          })),
        });
      }
    }
  });

  return listUnitOperators(unitId).then((ops) => ops.find((o) => o.id === operator.id)!);
}

export async function resetUnitOperatorPassword(
  unitId: string,
  operatorId: string,
  newPassword: string,
): Promise<void> {
  const operator = await prisma.user.findFirst({
    where: {
      id: operatorId,
      unitId,
      deletedAt: null,
      role: { name: RoleName.OPERATOR },
    },
  });

  if (!operator) {
    throw new AppError('Operator not found in your unit', 404, 'OPERATOR_NOT_FOUND');
  }

  const passwordHash = await argon2.hash(newPassword);
  await prisma.user.update({
    where: { id: operator.id },
    data: { passwordHash },
  });
}
