import { beforeEach, describe, expect, it, vi } from 'vitest';
import request from 'supertest';
import argon2 from 'argon2';
import {
  NccWing,
  RoleName,
  SubscriptionStatus,
  UnitStatus,
  VerificationStatus,
  WebsiteStatus,
} from '@prisma/client';
import { createApp } from '../app';
import { prisma } from '../config/prisma';

vi.mock('node:fs/promises', () => ({
  default: {
    mkdir: vi.fn().mockResolvedValue(undefined),
    writeFile: vi.fn().mockResolvedValue(undefined),
    readFile: vi.fn().mockResolvedValue(Buffer.from('PDF_DOC')),
  },
}));

vi.mock('../config/prisma', () => ({
  prisma: {
    $queryRaw: vi.fn(),
    $disconnect: vi.fn(),
    $transaction: vi.fn(),
    user: {
      findUnique: vi.fn(),
      update: vi.fn(),
    },
    role: {
      findUnique: vi.fn(),
    },
    subscriptionPlan: {
      findUnique: vi.fn(),
      findFirst: vi.fn(),
    },
    unit: {
      findUnique: vi.fn(),
      findFirst: vi.fn(),
      findMany: vi.fn(),
      update: vi.fn(),
    },
    unitSlugHistory: {
      findUnique: vi.fn(),
    },
    unitVerification: {
      findFirst: vi.fn(),
      update: vi.fn(),
    },
    subscription: {
      update: vi.fn(),
    },
    unitWebsite: {
      update: vi.fn(),
    },
    auditLog: {
      create: vi.fn(),
    },
  },
}));

async function loginAs(
  app: ReturnType<typeof createApp>,
  opts: { id: string; email: string; role: RoleName; unitId: string | null },
) {
  const password = 'OnboardTestPassword!2026';
  const passwordHash = await argon2.hash(password);
  const record = {
    id: opts.id,
    email: opts.email,
    passwordHash,
    fullName: 'Test Reviewer',
    isActive: true,
    deletedAt: null,
    unitId: opts.unitId,
    role: { id: `role-${opts.role}`, name: opts.role },
    unit: opts.unitId
      ? {
          id: opts.unitId,
          name: 'Unit One',
          slug: 'unit-one',
          status: UnitStatus.APPROVED,
          deletedAt: null,
        }
      : null,
    permissions: [],
    operatorAssignments: [],
  };

  vi.mocked(prisma.user.findUnique).mockResolvedValue(record as never);
  vi.mocked(prisma.user.update).mockResolvedValue(record as never);
  vi.mocked(prisma.auditLog.create).mockResolvedValue({} as never);

  const agent = request.agent(app);
  const csrfRes = await agent.get('/api/v1/auth/csrf-token');
  const csrfToken = csrfRes.body.data.csrfToken as string;

  const loginRes = await agent
    .post('/api/v1/auth/login')
    .set('X-CSRF-Token', csrfToken)
    .send({ email: opts.email, password });

  expect(loginRes.status).toBe(200);
  return { agent, csrfToken: loginRes.body.data.csrfToken as string };
}

describe('Unit Onboarding & Verification Workflow', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('registers a new NCC unit as PENDING with ADMIN account, verification, and draft website', async () => {
    const app = createApp();
    const agent = request.agent(app);
    const csrfRes = await agent.get('/api/v1/auth/csrf-token');
    const csrfToken = csrfRes.body.data.csrfToken as string;

    const basePayload = {
      unitName: '3 Kerala Air Squadron NCC',
      institutionName: 'Model Engineering College, Kochi',
      wing: NccWing.AIR,
      unitType: 'Senior Division / Senior Wing',
      address: 'Thrikkakara Campus',
      city: 'Kochi',
      state: 'Kerala',
      pinCode: '682021',
      officialEmail: 'ncc@mec.ac.in',
      contactNumber: '+91-484-2577379',
      anoName: 'Fg Offr Arun Menon',
      preferredSlug: '3-kerala-air-ncc',
      adminFullName: 'Fg Offr Arun Menon',
      adminEmail: 'arun.menon@mec.ac.in',
      adminPassword: 'SecurePassword!2026',
    };

    const spamRes = await agent
      .post('/api/v1/public/units/register')
      .set('X-CSRF-Token', csrfToken)
      .send({ ...basePayload, website: 'http://spam.bot' });
    expect(spamRes.status).toBe(400);
    expect(spamRes.body.error.code).toBe('SPAM_DETECTED');

    vi.mocked(prisma.user.findUnique).mockResolvedValueOnce(null);
    vi.mocked(prisma.role.findUnique).mockResolvedValueOnce({
      id: 'role-admin',
      name: RoleName.ADMIN,
    } as never);
    vi.mocked(prisma.subscriptionPlan.findUnique).mockResolvedValueOnce({
      id: 'plan-starter',
      code: 'STARTER',
    } as never);
    vi.mocked(prisma.unit.findUnique).mockResolvedValueOnce(null);
    vi.mocked(prisma.unitSlugHistory.findUnique).mockResolvedValueOnce(null);
    vi.mocked(prisma.auditLog.create).mockResolvedValue({} as never);

    vi.mocked(prisma.$transaction).mockImplementationOnce(async (cb) => {
      const tx = {
        unit: {
          create: vi.fn().mockResolvedValue({
            id: 'unit-new',
            name: basePayload.unitName,
            slug: basePayload.preferredSlug,
            status: UnitStatus.PENDING,
          }),
        },
        user: {
          create: vi.fn().mockResolvedValue({
            id: 'user-new',
            email: basePayload.adminEmail,
          }),
        },
        unitVerification: {
          create: vi.fn().mockResolvedValue({ id: 'ver-new' }),
        },
        subscription: { create: vi.fn().mockResolvedValue({}) },
        unitWebsite: { create: vi.fn().mockResolvedValue({}) },
      };
      return (cb as (tx: unknown) => Promise<unknown>)(tx);
    });

    const okRes = await agent
      .post('/api/v1/public/units/register')
      .set('X-CSRF-Token', csrfToken)
      .send(basePayload);

    expect(okRes.status).toBe(201);
    expect(okRes.body.data.status).toBe(UnitStatus.PENDING);
    expect(okRes.body.data.slug).toBe('3-kerala-air-ncc');
  });

  it('blocks non-super-admins and allows SUPER_ADMIN to approve and suspend units', async () => {
    const app = createApp();
    const { agent: unitAdmin } = await loginAs(app, {
      id: 'admin-1',
      email: 'admin@unit1.in',
      role: RoleName.ADMIN,
      unitId: 'unit-1',
    });

    const deniedRes = await unitAdmin.get('/api/v1/super-admin/units');
    expect(deniedRes.status).toBe(403);
    expect(deniedRes.body.error.code).toBe('FORBIDDEN_ROLE');

    const { agent: superAdmin, csrfToken: superCsrf } = await loginAs(app, {
      id: 'super-1',
      email: 'super@nccsaas.local',
      role: RoleName.SUPER_ADMIN,
      unitId: null,
    });

    vi.mocked(prisma.unit.findFirst).mockResolvedValueOnce({
      id: 'unit-new',
      status: UnitStatus.PENDING,
      verifications: [{ id: 'ver-new', status: VerificationStatus.PENDING }],
      subscriptions: [{ id: 'sub-new', status: SubscriptionStatus.TRIAL }],
    } as never);

    vi.mocked(prisma.$transaction).mockImplementationOnce(async (cb) => {
      const tx = {
        unit: {
          update: vi.fn().mockResolvedValue({
            id: 'unit-new',
            status: UnitStatus.APPROVED,
          }),
        },
        unitVerification: { update: vi.fn().mockResolvedValue({}) },
        subscription: { update: vi.fn().mockResolvedValue({}) },
      };
      return (cb as (tx: unknown) => Promise<unknown>)(tx);
    });

    const approveRes = await superAdmin
      .patch('/api/v1/super-admin/units/unit-new/verify')
      .set('X-CSRF-Token', superCsrf)
      .send({ decision: 'APPROVED', remarks: 'Verified college letter' });

    expect(approveRes.status).toBe(200);
    expect(approveRes.body.data.status).toBe(UnitStatus.APPROVED);

    vi.mocked(prisma.unit.findFirst).mockResolvedValueOnce({
      id: 'unit-new',
      status: UnitStatus.APPROVED,
      website: { id: 'web-1', status: WebsiteStatus.PUBLISHED },
    } as never);

    const websiteUpdateMock = vi.fn().mockResolvedValue({});
    vi.mocked(prisma.$transaction).mockImplementationOnce(async (cb) => {
      const tx = {
        unit: {
          update: vi.fn().mockResolvedValue({
            id: 'unit-new',
            status: UnitStatus.SUSPENDED,
            publicPortalEnabled: false,
          }),
        },
        unitWebsite: { update: websiteUpdateMock },
        unitVerification: { findFirst: vi.fn().mockResolvedValue(null) },
      };
      return (cb as (tx: unknown) => Promise<unknown>)(tx);
    });

    const suspendRes = await superAdmin
      .patch('/api/v1/super-admin/units/unit-new/status')
      .set('X-CSRF-Token', superCsrf)
      .send({ status: UnitStatus.SUSPENDED });

    expect(suspendRes.status).toBe(200);
    expect(suspendRes.body.data.status).toBe(UnitStatus.SUSPENDED);
    expect(websiteUpdateMock).toHaveBeenCalledWith({
      where: { unitId: 'unit-new' },
      data: { status: WebsiteStatus.SUSPENDED },
    });
  });
});
