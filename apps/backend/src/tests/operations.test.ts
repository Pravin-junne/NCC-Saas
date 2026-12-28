import { beforeEach, describe, expect, it, vi } from 'vitest';
import request from 'supertest';
import argon2 from 'argon2';
import {
  AttendanceStatus,
  BatchStatus,
  CadetStatus,
  EnrollmentStatus,
  NccWing,
  RoleName,
  SubscriptionStatus,
  UnitStatus,
} from '@prisma/client';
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
    },
    batch: {
      findMany: vi.fn(),
      findFirst: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
    },
    cadet: {
      count: vi.fn(),
      findMany: vi.fn(),
      findFirst: vi.fn(),
      findUnique: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
    },
    cadetEnrollment: {
      count: vi.fn(),
      findMany: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
      updateMany: vi.fn(),
    },
    subscription: {
      findFirst: vi.fn(),
    },
    fileMetadata: {
      aggregate: vi.fn(),
      findFirst: vi.fn(),
      create: vi.fn(),
      delete: vi.fn(),
    },
    paradeSession: {
      findMany: vi.fn(),
      findFirst: vi.fn(),
      create: vi.fn(),
      delete: vi.fn(),
    },
    attendanceRecord: {
      groupBy: vi.fn(),
      findMany: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
    },
  },
}));

async function loginAs(
  app: ReturnType<typeof createApp>,
  opts: {
    id: string;
    email: string;
    role: RoleName;
    unitId: string;
    permissions?: string[];
    batchIds?: string[];
  },
) {
  const password = 'OpsTestPassword!2026';
  const passwordHash = await argon2.hash(password);
  const fullRecord = {
    id: opts.id,
    email: opts.email,
    passwordHash,
    fullName: 'Unit Staff',
    isActive: true,
    deletedAt: null,
    unitId: opts.unitId,
    role: { id: `role-${opts.role}`, name: opts.role },
    unit: {
      id: opts.unitId,
      name: 'Test Unit',
      slug: 'test-unit',
      status: UnitStatus.APPROVED,
      deletedAt: null,
    },
    permissions: (opts.permissions ?? []).map((code) => ({
      permission: { code },
    })),
    operatorAssignments: (opts.batchIds ?? []).map((batchId, idx) => ({
      id: `assign-${idx}`,
      batchId,
      resourceType: 'batch',
      resourceId: batchId,
    })),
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
    .send({ email: opts.email, password });

  expect(loginRes.status).toBe(200);
  return { agent, csrfToken: loginRes.body.data.csrfToken as string };
}

describe('Phase 4: Batches, Cadets & Parade Attendance', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('allows ADMIN to create a batch and blocks OPERATOR from creating batches', async () => {
    const app = createApp();
    const { agent: adminAgent, csrfToken: adminCsrf } = await loginAs(app, {
      id: 'admin-1',
      email: 'admin@unit1.in',
      role: RoleName.ADMIN,
      unitId: 'unit-1',
    });

    vi.mocked(prisma.batch.findFirst).mockResolvedValueOnce(null);
    vi.mocked(prisma.batch.create).mockResolvedValueOnce({
      id: 'batch-1',
      unitId: 'unit-1',
      name: 'SD Army Alpha',
      academicYear: '2026-27',
      division: 'Senior Division',
      status: BatchStatus.ACTIVE,
      startDate: null,
      endDate: null,
      createdAt: new Date(),
      updatedAt: new Date(),
      deletedAt: null,
    } as never);

    const createRes = await adminAgent
      .post('/api/v1/batches')
      .set('X-CSRF-Token', adminCsrf)
      .send({
        name: 'SD Army Alpha',
        academicYear: '2026-27',
        division: 'Senior Division',
      });

    expect(createRes.status).toBe(201);
    expect(createRes.body.data.name).toBe('SD Army Alpha');

    const { agent: opAgent, csrfToken: opCsrf } = await loginAs(app, {
      id: 'op-1',
      email: 'op@unit1.in',
      role: RoleName.OPERATOR,
      unitId: 'unit-1',
      permissions: ['batches.view'],
    });

    const forbiddenRes = await opAgent
      .post('/api/v1/batches')
      .set('X-CSRF-Token', opCsrf)
      .send({
        name: 'Unauthorized Batch',
        academicYear: '2026-27',
        division: 'Senior Wing',
      });

    expect(forbiddenRes.status).toBe(403);
    expect(forbiddenRes.body.error.code).toBe('FORBIDDEN_ROLE');
  });

  it('enforces subscription maxCadets limit and creates cadet + enrollment in transaction', async () => {
    const app = createApp();
    const { agent, csrfToken } = await loginAs(app, {
      id: 'admin-1',
      email: 'admin@unit1.in',
      role: RoleName.ADMIN,
      unitId: 'unit-1',
    });

    vi.mocked(prisma.subscription.findFirst).mockResolvedValueOnce({
      id: 'sub-1',
      status: SubscriptionStatus.ACTIVE,
      plan: { maxCadets: 1 },
    } as never);
    vi.mocked(prisma.cadetEnrollment.count).mockResolvedValueOnce(1);

    const limitRes = await agent
      .post('/api/v1/cadets')
      .set('X-CSRF-Token', csrfToken)
      .send({
        registrationNumber: 'MH26SDA100099',
        fullName: 'Vikram Singh',
        wing: NccWing.ARMY,
        rank: 'Cadet',
      });

    expect(limitRes.status).toBe(403);
    expect(limitRes.body.error.code).toBe('PLAN_LIMIT_REACHED');

    vi.mocked(prisma.batch.findFirst).mockResolvedValueOnce({
      id: 'batch-1',
      unitId: 'unit-1',
      deletedAt: null,
    } as never);
    vi.mocked(prisma.subscription.findFirst).mockResolvedValueOnce({
      id: 'sub-1',
      status: SubscriptionStatus.ACTIVE,
      plan: { maxCadets: 150 },
    } as never);
    vi.mocked(prisma.cadetEnrollment.count).mockResolvedValueOnce(4);
    vi.mocked(prisma.cadet.findUnique).mockResolvedValueOnce(null);
    vi.mocked(prisma.$transaction).mockImplementationOnce(async (cb) => {
      const tx = {
        cadet: {
          create: vi.fn().mockResolvedValue({
            id: 'cadet-99',
            registrationNumber: 'MH26SDA100099',
            fullName: 'Vikram Singh',
            wing: NccWing.ARMY,
            rank: 'Cadet',
            status: CadetStatus.ACTIVE,
          }),
        },
        cadetEnrollment: {
          create: vi.fn().mockResolvedValue({
            id: 'enr-99',
            status: EnrollmentStatus.ACTIVE,
            enrollmentDate: new Date(),
            batch: { id: 'batch-1', name: 'SD Army Alpha', academicYear: '2026-27' },
          }),
        },
      };
      return (cb as (tx: unknown) => Promise<unknown>)(tx);
    });

    const okRes = await agent
      .post('/api/v1/cadets')
      .set('X-CSRF-Token', csrfToken)
      .send({
        registrationNumber: 'mh26sda100099',
        fullName: 'Vikram Singh',
        wing: NccWing.ARMY,
        rank: 'Cadet',
        batchId: 'batch-1',
      });

    expect(okRes.status).toBe(201);
    expect(okRes.body.data.registrationNumber).toBe('MH26SDA100099');
    expect(okRes.body.data.enrollment.batchId).toBe('batch-1');
  });

  it('prevents cross-tenant access to another unit cadet', async () => {
    const app = createApp();
    const { agent } = await loginAs(app, {
      id: 'admin-a',
      email: 'admin@unita.in',
      role: RoleName.ADMIN,
      unitId: 'unit-a',
    });

    vi.mocked(prisma.cadet.findFirst).mockResolvedValueOnce(null);

    const res = await agent.get('/api/v1/cadets/cadet-from-unit-b');
    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('CADET_NOT_FOUND');
  });

  it('restricts batch-scoped operators and enforces attendance.mark permission', async () => {
    const app = createApp();
    const { agent: scopedOp, csrfToken: scopedCsrf } = await loginAs(app, {
      id: 'op-scoped',
      email: 'op.scoped@unit1.in',
      role: RoleName.OPERATOR,
      unitId: 'unit-1',
      permissions: ['attendance.view', 'attendance.mark'],
      batchIds: ['batch-1'],
    });

    vi.mocked(prisma.paradeSession.findFirst).mockResolvedValueOnce({
      id: 'parade-b2',
      unitId: 'unit-1',
      batchId: 'batch-2',
      batch: { id: 'batch-2', name: 'Batch 2', academicYear: '2026-27', division: 'SW' },
      createdBy: null,
    } as never);

    const scopeRes = await scopedOp.get('/api/v1/parades/parade-b2');
    expect(scopeRes.status).toBe(403);
    expect(scopeRes.body.error.code).toBe('FORBIDDEN_BATCH_SCOPE');

    // Now test marking attendance in assigned batch-1
    vi.mocked(prisma.paradeSession.findFirst).mockResolvedValueOnce({
      id: 'parade-b1',
      unitId: 'unit-1',
      batchId: 'batch-1',
      batch: { id: 'batch-1', name: 'Batch 1', academicYear: '2026-27', division: 'SD' },
      createdBy: null,
    } as never);
    vi.mocked(prisma.cadetEnrollment.findMany).mockResolvedValueOnce([
      { cadetId: 'cadet-1' },
    ] as never);
    vi.mocked(prisma.attendanceRecord.findMany).mockResolvedValueOnce([] as never);
    vi.mocked(prisma.$transaction).mockImplementationOnce(async (cb) => {
      const tx = {
        attendanceRecord: {
          create: vi.fn().mockResolvedValue({ id: 'att-1', status: AttendanceStatus.PRESENT }),
          update: vi.fn(),
        },
      };
      return (cb as (tx: unknown) => Promise<unknown>)(tx);
    });

    const markRes = await scopedOp
      .put('/api/v1/parades/parade-b1/attendance')
      .set('X-CSRF-Token', scopedCsrf)
      .send({
        records: [{ cadetId: 'cadet-1', status: AttendanceStatus.PRESENT }],
      });

    expect(markRes.status).toBe(200);
    expect(markRes.body.data.updatedCount).toBe(1);

    // Operator with only attendance.view cannot mark attendance
    const { agent: readOnlyOp, csrfToken: readCsrf } = await loginAs(app, {
      id: 'op-readonly',
      email: 'op.read@unit1.in',
      role: RoleName.OPERATOR,
      unitId: 'unit-1',
      permissions: ['attendance.view'],
    });

    const deniedMark = await readOnlyOp
      .put('/api/v1/parades/parade-b1/attendance')
      .set('X-CSRF-Token', readCsrf)
      .send({
        records: [{ cadetId: 'cadet-1', status: AttendanceStatus.PRESENT }],
      });

    expect(deniedMark.status).toBe(403);
    expect(deniedMark.body.error.code).toBe('FORBIDDEN_PERMISSION');
  });

  it('enrolls a cadet with address, collegeName, and passportPhoto', async () => {
    const app = createApp();
    const { agent, csrfToken } = await loginAs(app, {
      id: 'admin-1',
      email: 'admin@unit1.in',
      role: RoleName.ADMIN,
      unitId: 'unit-1',
    });

    vi.mocked(prisma.subscription.findFirst).mockResolvedValue({
      id: 'sub-1',
      status: SubscriptionStatus.ACTIVE,
      plan: { maxCadets: 150, storageQuotaMb: 200 },
    } as never);
    vi.mocked(prisma.cadetEnrollment.count).mockResolvedValueOnce(2);
    vi.mocked(prisma.cadet.findUnique).mockResolvedValueOnce(null);
    vi.mocked(prisma.fileMetadata.aggregate).mockResolvedValueOnce({
      _sum: { sizeBytes: 1024 },
    } as never);

    let capturedCadetData: Record<string, unknown> | undefined;
    vi.mocked(prisma.$transaction).mockImplementationOnce(async (cb) => {
      const tx = {
        fileMetadata: {
          create: vi.fn().mockResolvedValue({ id: 'file-photo-1' }),
        },
        cadet: {
          create: vi.fn().mockImplementation(({ data }: { data: Record<string, unknown> }) => {
            capturedCadetData = data;
            return Promise.resolve({
              id: 'cadet-photo-1',
              ...data,
            });
          }),
        },
        cadetEnrollment: {
          create: vi.fn().mockResolvedValue({
            id: 'enr-photo-1',
            status: EnrollmentStatus.ACTIVE,
            enrollmentDate: new Date(),
            batch: null,
          }),
        },
      };
      return (cb as (tx: unknown) => Promise<unknown>)(tx);
    });

    // 1x1 transparent PNG
    const samplePngBase64 =
      'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=';

    const res = await agent
      .post('/api/v1/cadets')
      .set('X-CSRF-Token', csrfToken)
      .send({
        registrationNumber: 'MH26SDA100777',
        fullName: 'Rohan Patil',
        wing: NccWing.ARMY,
        rank: 'Cadet',
        address: '42 FC Road, Pune 411004',
        collegeName: 'MIT Pune',
        passportPhoto: {
          fileName: 'passport.png',
          mimeType: 'image/png',
          contentBase64: samplePngBase64,
        },
      });

    expect(res.status).toBe(201);
    expect(capturedCadetData?.address).toBe('42 FC Road, Pune 411004');
    expect(capturedCadetData?.collegeName).toBe('MIT Pune');
    expect(capturedCadetData?.photoFileId).toBe('file-photo-1');
  });
});
