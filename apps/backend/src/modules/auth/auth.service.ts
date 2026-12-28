import argon2 from 'argon2';
import { RoleName, UnitStatus } from '@prisma/client';
import { prisma } from '../../config/prisma';
import { AppError } from '../../middleware/errorHandler';
import { AuthContext } from '../../types/express';

export interface AuthenticatedUserView {
  id: string;
  email: string;
  fullName: string;
  role: RoleName;
  unitId: string | null;
  unitName: string | null;
  unitSlug: string | null;
  permissions: string[];
  operatorAssignments: AuthContext['operatorAssignments'];
}

export async function authenticateCredentials(email: string, password: string) {
  const user = await prisma.user.findUnique({
    where: { email },
    include: {
      role: true,
      unit: {
        select: {
          id: true,
          name: true,
          slug: true,
          status: true,
          deletedAt: true,
        },
      },
      permissions: {
        include: {
          permission: { select: { code: true } },
        },
      },
      operatorAssignments: {
        select: {
          id: true,
          batchId: true,
          resourceType: true,
          resourceId: true,
        },
      },
    },
  });

  if (!user || user.deletedAt) {
    throw new AppError('Invalid email or password', 401, 'INVALID_CREDENTIALS');
  }

  const passwordValid = await argon2.verify(user.passwordHash, password);
  if (!passwordValid) {
    throw new AppError('Invalid email or password', 401, 'INVALID_CREDENTIALS');
  }

  if (!user.isActive) {
    throw new AppError('Your account has been deactivated', 403, 'ACCOUNT_DISABLED');
  }

  if (user.role.name !== RoleName.SUPER_ADMIN) {
    if (!user.unit || user.unit.deletedAt) {
      throw new AppError('Associated NCC unit was not found', 403, 'UNIT_NOT_FOUND');
    }
    if (user.unit.status === UnitStatus.PENDING) {
      throw new AppError('Unit registration is pending platform approval', 403, 'UNIT_PENDING');
    }
    if (user.unit.status !== UnitStatus.APPROVED) {
      throw new AppError('Unit account is suspended or inactive', 403, 'UNIT_NOT_APPROVED');
    }
  }

  await prisma.user.update({
    where: { id: user.id },
    data: { lastLoginAt: new Date() },
  });

  const view: AuthenticatedUserView = {
    id: user.id,
    email: user.email,
    fullName: user.fullName,
    role: user.role.name,
    unitId: user.unitId,
    unitName: user.unit?.name ?? null,
    unitSlug: user.unit?.slug ?? null,
    permissions: user.permissions.map((p) => p.permission.code),
    operatorAssignments: user.operatorAssignments,
  };

  return view;
}

export async function changeOwnPassword(
  userId: string,
  currentPassword: string,
  newPassword: string,
): Promise<void> {
  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user || user.deletedAt || !user.isActive) {
    throw new AppError('Account unavailable', 404, 'ACCOUNT_NOT_FOUND');
  }

  const matches = await argon2.verify(user.passwordHash, currentPassword);
  if (!matches) {
    throw new AppError('Current password is incorrect', 400, 'INVALID_CURRENT_PASSWORD');
  }

  const newHash = await argon2.hash(newPassword);
  await prisma.user.update({
    where: { id: userId },
    data: { passwordHash: newHash },
  });
}

export function toAuthenticatedUserView(auth: AuthContext): AuthenticatedUserView {
  return {
    id: auth.userId,
    email: auth.email,
    fullName: auth.fullName,
    role: auth.role,
    unitId: auth.unitId,
    unitName: auth.unitName,
    unitSlug: auth.unitSlug,
    permissions: Array.from(auth.permissions),
    operatorAssignments: auth.operatorAssignments,
  };
}
