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
      update: vi.fn(),
    },
    auditLog: {
      create: vi.fn(),
      findMany: vi.fn(),
    },
    cadetEnrollment: { count: vi.fn() },
    batch: { count: vi.fn() },
    attendanceRecord: { groupBy: vi.fn() },
    paradeSession: { findMany: vi.fn() },
    camp: { findMany: vi.fn() },
    notice: { findMany: vi.fn() },
    event: { findMany: vi.fn() },
    certificate: { groupBy: vi.fn() },
    unit: { count: vi.fn(), findMany: vi.fn() },
    subscription: { count: vi.fn(), groupBy: vi.fn() },
    payment: { aggregate: vi.fn(), findMany: vi.fn() },
    supportTicket: { findMany: vi.fn() },
    subscriptionPlan: { findMany: vi.fn() },
  },
}));

async function authenticateAs(app: ReturnType<typeof createApp>, role: RoleName, unitId: string | null) {
  const password = 'DashPassword!2026';
  const passwordHash = await argon2.hash(password);
  const record = {
    id: `user-${role}`,
    email: `${role.toLowerCase()}@test.in`,
    passwordHash,
    fullName: `Test ${role}`,
    isActive: true,
    deletedAt: null,
    unitId,
    role: { id: `role-${role}`, name: role },
    unit: unitId
      ? { id: unitId, name: 'Test Unit', slug: 'test-unit', status: UnitStatus.APPROVED, deletedAt: null }
      : null,
    permissions: role === RoleName.OPERATOR ? [{ permission: { code: 'cadets.view' } }] : [],
    operatorAssignments: [],
  };

  vi.mocked(prisma.user.findUnique).mockResolvedValue(record as never);
  vi.mocked(prisma.user.update).mockResolvedValue(record as never);
  vi.mocked(prisma.auditLog.create).mockResolvedValue({} as never);

  const agent = request.agent(app);
  const csrfRes = await agent.get('/api/v1/auth/csrf-token');
  const loginRes = await agent
    .post('/api/v1/auth/login')
    .set('X-CSRF-Token', csrfRes.body.data.csrfToken)
    .send({ email: record.email, password });

  expect(loginRes.status).toBe(200);
  return agent;
}

describe('Dashboard Authorization & Real Data Endpoints', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('prevents Unit Admin from accessing Super Admin dashboard', async () => {
    const app = createApp();
    const agent = await authenticateAs(app, RoleName.ADMIN, 'unit-1');

    const res = await agent.get('/api/v1/dashboard/super-admin');
    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('FORBIDDEN_ROLE');
  });

  it('prevents Operator from accessing Unit Admin full unit dashboard', async () => {
    const app = createApp();
    const agent = await authenticateAs(app, RoleName.OPERATOR, 'unit-1');

    const res = await agent.get('/api/v1/dashboard/unit');
    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('FORBIDDEN_ROLE');
  });

  it('returns permission-filtered operator dashboard metrics', async () => {
    const app = createApp();
    const agent = await authenticateAs(app, RoleName.OPERATOR, 'unit-1');

    vi.mocked(prisma.cadetEnrollment.count).mockResolvedValueOnce(42);

    const res = await agent.get('/api/v1/dashboard/operator');
    expect(res.status).toBe(200);
    expect(res.body.data.metrics.activeCadets).toBe(42);
    // Operator did not have batches.view, so totalBatches must be null
    expect(res.body.data.metrics.totalBatches).toBeNull();
  });

  it('serves Super Admin metrics exclusively to SUPER_ADMIN', async () => {
    const app = createApp();
    const agent = await authenticateAs(app, RoleName.SUPER_ADMIN, null);

    vi.mocked(prisma.unit.count).mockResolvedValue(5);
    vi.mocked(prisma.subscription.count).mockResolvedValue(3);
    vi.mocked(prisma.payment.aggregate).mockResolvedValue({ _sum: { amountInPaise: 150000 } } as never);
    vi.mocked(prisma.subscription.groupBy).mockResolvedValue([] as never);
    vi.mocked(prisma.unit.findMany).mockResolvedValue([] as never);
    vi.mocked(prisma.payment.findMany).mockResolvedValue([] as never);
    vi.mocked(prisma.supportTicket.findMany).mockResolvedValue([] as never);
    vi.mocked(prisma.auditLog.findMany).mockResolvedValue([] as never);
    vi.mocked(prisma.subscriptionPlan.findMany).mockResolvedValue([] as never);

    const res = await agent.get('/api/v1/dashboard/super-admin');
    expect(res.status).toBe(200);
    expect(res.body.data.metrics.totalUnits).toBe(5);
    expect(res.body.data.metrics.totalRevenueInPaise).toBe(150000);
  });
});
