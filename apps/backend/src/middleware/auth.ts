import { NextFunction, Request, Response } from 'express';
import { RoleName, UnitStatus } from '@prisma/client';
import { prisma } from '../config/prisma';
import { AppError } from './errorHandler';
import { AuthContext } from '../types/express';

export async function requireAuth(req: Request, _res: Response, next: NextFunction): Promise<void> {
  try {
    const userId = req.session?.userId;
    if (!userId) {
      next(new AppError('Authentication required', 401, 'UNAUTHORIZED'));
      return;
    }

    const user = await prisma.user.findUnique({
      where: { id: userId },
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
            permission: {
              select: { code: true },
            },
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

    if (!user || !user.isActive || user.deletedAt) {
      next(new AppError('Account is inactive or unavailable', 401, 'ACCOUNT_INACTIVE'));
      return;
    }

    if (user.role.name !== RoleName.SUPER_ADMIN) {
      if (!user.unit || user.unit.deletedAt || user.unit.status !== UnitStatus.APPROVED) {
        next(new AppError('NCC unit is not active or approved', 403, 'UNIT_NOT_ACTIVE'));
        return;
      }
    }

    const authContext: AuthContext = {
      userId: user.id,
      email: user.email,
      fullName: user.fullName,
      role: user.role.name,
      unitId: user.unitId,
      unitName: user.unit?.name ?? null,
      unitSlug: user.unit?.slug ?? null,
      permissions: new Set(user.permissions.map((up) => up.permission.code)),
      operatorAssignments: user.operatorAssignments,
    };

    req.auth = authContext;
    if (authContext.unitId) {
      req.unitId = authContext.unitId;
    }

    next();
  } catch (err) {
    next(err);
  }
}

export function requireRole(...allowedRoles: RoleName[]) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.auth) {
      next(new AppError('Authentication required', 401, 'UNAUTHORIZED'));
      return;
    }
    if (!allowedRoles.includes(req.auth.role)) {
      next(new AppError('Insufficient role privileges', 403, 'FORBIDDEN_ROLE'));
      return;
    }
    next();
  };
}

export function requireUnitContext(req: Request, _res: Response, next: NextFunction): void {
  if (!req.auth) {
    next(new AppError('Authentication required', 401, 'UNAUTHORIZED'));
    return;
  }
  if (!req.auth.unitId) {
    next(new AppError('Tenant unit context is required', 403, 'UNIT_CONTEXT_REQUIRED'));
    return;
  }
  // Always derive unitId strictly from authenticated user session, never from request body/query/params
  req.unitId = req.auth.unitId;
  next();
}

export function requirePermission(...requiredPermissions: string[]) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.auth) {
      next(new AppError('Authentication required', 401, 'UNAUTHORIZED'));
      return;
    }

    if (req.auth.role === RoleName.SUPER_ADMIN || req.auth.role === RoleName.ADMIN) {
      next();
      return;
    }

    const hasAll = requiredPermissions.every((code) => req.auth!.permissions.has(code));
    if (!hasAll) {
      next(new AppError('Missing required operator permission', 403, 'FORBIDDEN_PERMISSION'));
      return;
    }

    next();
  };
}

export function assertUnitOwnership(recordUnitId: string, auth: AuthContext): void {
  if (auth.role === RoleName.SUPER_ADMIN) {
    return;
  }
  if (!auth.unitId || recordUnitId !== auth.unitId) {
    throw new AppError('Access to external unit record is forbidden', 403, 'TENANT_ISOLATION_VIOLATION');
  }
}
