import { beforeEach, describe, expect, it, vi } from 'vitest';
import request from 'supertest';
import argon2 from 'argon2';
import { RoleName, UnitStatus } from '@prisma/client';
import { Request, Response, NextFunction } from 'express';
import { createApp } from '../app';
import { prisma } from '../config/prisma';
import { assertUnitOwnership, requirePermission } from '../middleware/auth';
import { AuthContext } from '../types/express';

vi.mock('../config/prisma', () => ({
  prisma: {
    $queryRaw: vi.fn(),
    $disconnect: vi.fn(),
    $transaction: vi.fn(),
    user: {
      findUnique: vi.fn(),
      findFirst: vi.fn(),
      findMany: vi.fn(),
      update: vi.fn(),
      count: vi.fn(),
    },
    permission: {
      findMany: vi.fn(),
    },
    auditLog: {
      create: vi.fn(),
    },
  },
}));

async function loginAs(
  app: ReturnType<typeof createApp>,
  userRecord: {
    id: string;
    email: string;
    role: RoleName;
    unitId: string | null;
    permissions?: string[];
  },
) {
  const password = 'TestPassword!2026';
  const passwordHash = await argon2.hash(password);
  const fullRecord = {
    id: userRecord.id,
    email: userRecord.email,
    passwordHash,
    fullName: 'Test User',
    isActive: true,
    deletedAt: null,
    unitId: userRecord.unitId,
    role: { id: `role-${userRecord.role}`, name: userRecord.role },
    unit: userRecord.unitId
      ? {
          id: userRecord.unitId,
          name: 'Test Unit',
          slug: 'test-unit',
          status: UnitStatus.APPROVED,
          deletedAt: null,
        }
      : null,
    permissions: (userRecord.permissions ?? []).map((code) => ({
      permission: { code },
    })),
    operatorAssignments: [],
  };

  vi.mocked(prisma.user.findUnique).mockResolvedValue(fullRecord as never);
  vi.mocked(prisma.user.update).mockResolvedValue(fullRecord as never);
  vi.mocked(prisma.auditLog.create).mockResolvedValue({} as never);

  const agent = request.agent(app);
  const csrfRes = await agent.get('/api/v1/auth/csrf-token');
  const csrfToken = csrfRes.body.data.csrfToken as string;

  const loginRes = await agent
    .post('/api/v1/auth/login')
    .set('X-CSRF-Token', csrfToken)
    .send({ email: userRecord.email, password });

  expect(loginRes.status).toBe(200);
  return { agent, csrfToken: loginRes.body.data.csrfToken as string };
}

describe('RBAC, Operator Permissions & Tenant Isolation', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('blocks OPERATOR from accessing admin-only operator management and permissions catalog', async () => {
    const app = createApp();
    const { agent } = await loginAs(app, {
      id: 'op-1',
      email: 'op1@unit1.in',
      role: RoleName.OPERATOR,
      unitId: 'unit-1',
      permissions: ['cadets.view'],
    });

    const opRes = await agent.get('/api/v1/users/operators');
    expect(opRes.status).toBe(403);
    expect(opRes.body.error.code).toBe('FORBIDDEN_ROLE');

    const permRes = await agent.get('/api/v1/permissions');
    expect(permRes.status).toBe(403);
    expect(permRes.body.error.code).toBe('FORBIDDEN_ROLE');
  });

  it('prevents ADMIN from Unit A from modifying an operator belonging to Unit B', async () => {
    const app = createApp();
    const { agent, csrfToken } = await loginAs(app, {
      id: 'admin-unit-a',
      email: 'admin@unita.in',
      role: RoleName.ADMIN,
      unitId: 'unit-a',
    });

    // Prisma scoped query with { id: 'op-unit-b', unitId: 'unit-a' } returns null
    vi.mocked(prisma.user.findFirst).mockResolvedValueOnce(null);

    const res = await agent
      .patch('/api/v1/users/operators/op-unit-b')
      .set('X-CSRF-Token', csrfToken)
      .send({ isActive: false });

    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('OPERATOR_NOT_FOUND');
    expect(prisma.user.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          id: 'op-unit-b',
          unitId: 'unit-a',
        }),
      }),
    );
  });

  it('enforces granular operator permissions in requirePermission middleware', () => {
    const next = vi.fn() as unknown as NextFunction;
    const middleware = requirePermission('cadets.create');

    const operatorAuth: AuthContext = {
      userId: 'op-1',
      email: 'op@unit.in',
      fullName: 'Op',
      role: RoleName.OPERATOR,
      unitId: 'unit-1',
      unitName: 'Unit 1',
      unitSlug: 'unit-1',
      permissions: new Set(['cadets.view']),
      operatorAssignments: [],
    };

    middleware({ auth: operatorAuth } as Request, {} as Response, next);
    expect(next).toHaveBeenCalledWith(expect.objectContaining({ statusCode: 403 }));

    const nextAllowed = vi.fn() as unknown as NextFunction;
    operatorAuth.permissions.add('cadets.create');
    middleware({ auth: operatorAuth } as Request, {} as Response, nextAllowed);
    expect(nextAllowed).toHaveBeenCalledWith();
  });

  it('throws TENANT_ISOLATION_VIOLATION when non-super-admin accesses another unit record', () => {
    const adminUnitA: AuthContext = {
      userId: 'admin-a',
      email: 'a@unit.in',
      fullName: 'Admin A',
      role: RoleName.ADMIN,
      unitId: 'unit-a',
      unitName: 'Unit A',
      unitSlug: 'unit-a',
      permissions: new Set(),
      operatorAssignments: [],
    };

    expect(() => assertUnitOwnership('unit-b', adminUnitA)).toThrowError(
      'Access to external unit record is forbidden',
    );
    expect(() => assertUnitOwnership('unit-a', adminUnitA)).not.toThrow();
  });
});
