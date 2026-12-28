import { beforeEach, describe, expect, it, vi } from 'vitest';
import request from 'supertest';
import argon2 from 'argon2';
import { RoleName, UnitStatus } from '@prisma/client';
import { createApp } from '../app';
import { prisma } from '../config/prisma';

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

describe('Authentication, Session, and CSRF', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('rejects POST /api/v1/auth/login without valid CSRF token', async () => {
    const app = createApp();
    const res = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'ano@example.com', password: 'Password!123' });

    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('CSRF_INVALID');
  });

  it('logs in an approved Unit Admin, sets session cookie, accesses /me, and logs out', async () => {
    const passwordHash = await argon2.hash('ValidAdminPass!2026');
    const mockAdmin = {
      id: 'user-admin-1',
      email: 'ano@unit1.in',
      passwordHash,
      fullName: 'Lt. Admin',
      isActive: true,
      deletedAt: null,
      unitId: 'unit-1',
      role: { id: 'role-admin', name: RoleName.ADMIN },
      unit: {
        id: 'unit-1',
        name: '1 Demo Bn NCC',
        slug: '1-demo-bn-ncc',
        status: UnitStatus.APPROVED,
        deletedAt: null,
      },
      permissions: [],
      operatorAssignments: [],
    };

    vi.mocked(prisma.user.findUnique).mockResolvedValue(mockAdmin as never);
    vi.mocked(prisma.user.update).mockResolvedValue(mockAdmin as never);
    vi.mocked(prisma.auditLog.create).mockResolvedValue({} as never);

    const app = createApp();
    const agent = request.agent(app);

    const csrfRes = await agent.get('/api/v1/auth/csrf-token');
    expect(csrfRes.status).toBe(200);
    const csrfToken = csrfRes.body.data.csrfToken as string;

    const loginRes = await agent
      .post('/api/v1/auth/login')
      .set('X-CSRF-Token', csrfToken)
      .send({ email: 'ano@unit1.in', password: 'ValidAdminPass!2026' });

    expect(loginRes.status).toBe(200);
    expect(loginRes.body.success).toBe(true);
    expect(loginRes.body.data.user.role).toBe('ADMIN');
    expect(loginRes.body.data.user.unitId).toBe('unit-1');

    const meRes = await agent.get('/api/v1/auth/me');
    expect(meRes.status).toBe(200);
    expect(meRes.body.data.user.email).toBe('ano@unit1.in');

    const logoutRes = await agent
      .post('/api/v1/auth/logout')
      .set('X-CSRF-Token', loginRes.body.data.csrfToken);
    expect(logoutRes.status).toBe(200);

    const meAfterLogout = await agent.get('/api/v1/auth/me');
    expect(meAfterLogout.status).toBe(401);
  });

  it('blocks login for units with PENDING verification status', async () => {
    const passwordHash = await argon2.hash('ValidAdminPass!2026');
    vi.mocked(prisma.user.findUnique).mockResolvedValueOnce({
      id: 'user-pending',
      email: 'pending@unit.in',
      passwordHash,
      fullName: 'Pending ANO',
      isActive: true,
      deletedAt: null,
      unitId: 'unit-pending',
      role: { id: 'role-admin', name: RoleName.ADMIN },
      unit: {
        id: 'unit-pending',
        name: 'Pending Unit',
        slug: 'pending-unit',
        status: UnitStatus.PENDING,
        deletedAt: null,
      },
      permissions: [],
      operatorAssignments: [],
    } as never);

    const app = createApp();
    const agent = request.agent(app);
    const csrfRes = await agent.get('/api/v1/auth/csrf-token');

    const res = await agent
      .post('/api/v1/auth/login')
      .set('X-CSRF-Token', csrfRes.body.data.csrfToken)
      .send({ email: 'pending@unit.in', password: 'ValidAdminPass!2026' });

    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('UNIT_PENDING');
  });

  it('returns 401 on GET /api/v1/auth/me when unauthenticated', async () => {
    const app = createApp();
    const res = await request(app).get('/api/v1/auth/me');

    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('UNAUTHORIZED');
  });
});
