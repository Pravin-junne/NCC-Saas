import fs from 'node:fs/promises';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import request from 'supertest';
import argon2 from 'argon2';
import {
  AttendanceStatus,
  CertificateCategory,
  CertificateResult,
  NccWing,
  NoticeStatus,
  RoleName,
  SubscriptionStatus,
  UnitStatus,
} from '@prisma/client';
import { createApp } from '../app';
import { prisma } from '../config/prisma';

vi.mock('node:fs/promises', () => ({
  default: {
    mkdir: vi.fn().mockResolvedValue(undefined),
    writeFile: vi.fn().mockResolvedValue(undefined),
    readFile: vi.fn().mockResolvedValue(Buffer.from('PDF_BYTES')),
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
    auditLog: {
      create: vi.fn(),
    },
    subscription: {
      findFirst: vi.fn(),
    },
    fileMetadata: {
      aggregate: vi.fn(),
      create: vi.fn(),
    },
    studyMaterial: {
      findMany: vi.fn(),
      findFirst: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
    },
    notice: {
      findMany: vi.fn(),
      findFirst: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
    },
    batch: {
      findMany: vi.fn(),
      findFirst: vi.fn(),
    },
    cadetEnrollment: {
      findMany: vi.fn(),
    },
    paradeSession: {
      findMany: vi.fn(),
    },
    attendanceRecord: {
      findMany: vi.fn(),
    },
    camp: {
      findMany: vi.fn(),
    },
    certificate: {
      groupBy: vi.fn(),
      findMany: vi.fn(),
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
  },
) {
  const password = 'Phase6TestPassword!2026';
  const passwordHash = await argon2.hash(password);
  const record = {
    id: opts.id,
    email: opts.email,
    passwordHash,
    fullName: 'Phase 6 User',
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

describe('Phase 6: Study Library, Notices & Reports', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('validates MIME type, enforces storage quota, and saves study material for ADMIN', async () => {
    const app = createApp();
    const { agent: adminAgent, csrfToken: adminCsrf } = await loginAs(app, {
      id: 'admin-1',
      email: 'admin@unit1.in',
      role: RoleName.ADMIN,
      unitId: 'unit-1',
    });

    const badMimeRes = await adminAgent
      .post('/api/v1/library')
      .set('X-CSRF-Token', adminCsrf)
      .send({
        title: 'Bad File',
        category: 'Drill',
        fileName: 'malware.exe',
        mimeType: 'application/x-msdownload',
        contentBase64: Buffer.from('MZ').toString('base64'),
      });
    expect(badMimeRes.status).toBe(400);
    expect(badMimeRes.body.error.code).toBe('UNSUPPORTED_FILE_TYPE');

    vi.mocked(prisma.subscription.findFirst).mockResolvedValueOnce({
      id: 'sub-1',
      status: SubscriptionStatus.ACTIVE,
      plan: { storageQuotaMb: 1 },
    } as never);
    vi.mocked(prisma.fileMetadata.aggregate).mockResolvedValueOnce({
      _sum: { sizeBytes: 1024 * 1024 },
    } as never);

    const quotaRes = await adminAgent
      .post('/api/v1/library')
      .set('X-CSRF-Token', adminCsrf)
      .send({
        title: 'Drill Handbook',
        category: 'Drill',
        fileName: 'handbook.pdf',
        mimeType: 'application/pdf',
        contentBase64: Buffer.from('hello world').toString('base64'),
      });
    expect(quotaRes.status).toBe(403);
    expect(quotaRes.body.error.code).toBe('STORAGE_QUOTA_EXCEEDED');

    vi.mocked(prisma.subscription.findFirst).mockResolvedValueOnce({
      id: 'sub-1',
      status: SubscriptionStatus.ACTIVE,
      plan: { storageQuotaMb: 1024 },
    } as never);
    vi.mocked(prisma.fileMetadata.aggregate).mockResolvedValueOnce({
      _sum: { sizeBytes: 100 },
    } as never);
    vi.mocked(prisma.$transaction).mockImplementationOnce(async (cb) => {
      const tx = {
        fileMetadata: {
          create: vi.fn().mockResolvedValue({
            id: 'file-1',
            originalName: 'handbook.pdf',
            mimeType: 'application/pdf',
            sizeBytes: 11,
          }),
        },
        studyMaterial: {
          create: vi.fn().mockResolvedValue({
            id: 'mat-1',
            title: 'Drill Handbook',
            description: null,
            category: 'Drill',
            wing: NccWing.ARMY,
            certificateLevel: CertificateCategory.B_CERTIFICATE,
            isPublic: false,
            fileMetadata: {
              id: 'file-1',
              originalName: 'handbook.pdf',
              mimeType: 'application/pdf',
              sizeBytes: 11,
            },
            createdAt: new Date(),
          }),
        },
      };
      return (cb as (tx: unknown) => Promise<unknown>)(tx);
    });

    const okRes = await adminAgent
      .post('/api/v1/library')
      .set('X-CSRF-Token', adminCsrf)
      .send({
        title: 'Drill Handbook',
        category: 'Drill',
        wing: NccWing.ARMY,
        certificateLevel: CertificateCategory.B_CERTIFICATE,
        fileName: 'handbook.pdf',
        mimeType: 'application/pdf',
        contentBase64: Buffer.from('hello world').toString('base64'),
      });
    expect(okRes.status).toBe(201);
    expect(okRes.body.data.title).toBe('Drill Handbook');
    expect(fs.writeFile).toHaveBeenCalledTimes(1);

    const { agent: opAgent, csrfToken: opCsrf } = await loginAs(app, {
      id: 'op-1',
      email: 'op@unit1.in',
      role: RoleName.OPERATOR,
      unitId: 'unit-1',
      permissions: [],
    });
    const opUploadDenied = await opAgent
      .post('/api/v1/library')
      .set('X-CSRF-Token', opCsrf)
      .send({
        title: 'Attempt',
        category: 'Drill',
        fileName: 'test.txt',
        mimeType: 'text/plain',
        contentBase64: Buffer.from('abc').toString('base64'),
      });
    expect(opUploadDenied.status).toBe(403);
    expect(opUploadDenied.body.error.code).toBe('FORBIDDEN_ROLE');
  });

  it('enforces notices.view and ADMIN-only notice creation', async () => {
    const app = createApp();
    const { agent: noPermOp } = await loginAs(app, {
      id: 'op-no-notice',
      email: 'op.none@unit1.in',
      role: RoleName.OPERATOR,
      unitId: 'unit-1',
      permissions: [],
    });

    const deniedList = await noPermOp.get('/api/v1/notices');
    expect(deniedList.status).toBe(403);
    expect(deniedList.body.error.code).toBe('FORBIDDEN_PERMISSION');

    const { agent: noticeOp, csrfToken: opCsrf } = await loginAs(app, {
      id: 'op-notice',
      email: 'op.notice@unit1.in',
      role: RoleName.OPERATOR,
      unitId: 'unit-1',
      permissions: ['notices.view'],
    });

    vi.mocked(prisma.notice.findMany).mockResolvedValueOnce([
      {
        id: 'n-1',
        title: 'Sunday Parade Reporting',
        content: 'Report at 0630 hrs in uniform.',
        category: 'Parade',
        status: NoticeStatus.PUBLISHED,
        isPinned: true,
        isPublic: false,
        publishAt: new Date(),
        targetBatch: null,
        createdBy: { fullName: 'Lt. Rajesh' },
        createdAt: new Date(),
        updatedAt: new Date(),
      },
    ] as never);

    const listRes = await noticeOp.get('/api/v1/notices');
    expect(listRes.status).toBe(200);
    expect(listRes.body.data).toHaveLength(1);

    const createDenied = await noticeOp
      .post('/api/v1/notices')
      .set('X-CSRF-Token', opCsrf)
      .send({
        title: 'Unauthorized Notice',
        content: 'Should fail',
        category: 'General',
      });
    expect(createDenied.status).toBe(403);
    expect(createDenied.body.error.code).toBe('FORBIDDEN_ROLE');
  });

  it('enforces reports.view and neutralizes CSV formula injection in exports', async () => {
    const app = createApp();
    const { agent: noRepOp } = await loginAs(app, {
      id: 'op-norep',
      email: 'op.norep@unit1.in',
      role: RoleName.OPERATOR,
      unitId: 'unit-1',
      permissions: ['cadets.view'],
    });

    const deniedRes = await noRepOp.get('/api/v1/reports/overview');
    expect(deniedRes.status).toBe(403);
    expect(deniedRes.body.error.code).toBe('FORBIDDEN_PERMISSION');

    const { agent: repOp } = await loginAs(app, {
      id: 'op-rep',
      email: 'op.rep@unit1.in',
      role: RoleName.OPERATOR,
      unitId: 'unit-1',
      permissions: ['reports.view'],
    });

    vi.mocked(prisma.cadetEnrollment.findMany).mockResolvedValueOnce([
      {
        cadet: {
          id: 'c-1',
          registrationNumber: 'MH26SDA100001',
          fullName: '=HYPERLINK("http://bad")',
          rank: 'Cadet',
          wing: NccWing.ARMY,
        },
        batch: { id: 'b-1', name: 'SD Alpha', academicYear: '2026-27' },
      },
    ] as never);
    vi.mocked(prisma.batch.findMany).mockResolvedValueOnce([
      {
        id: 'b-1',
        name: 'SD Alpha',
        academicYear: '2026-27',
        _count: { enrollments: 1 },
      },
    ] as never);
    vi.mocked(prisma.paradeSession.findMany).mockResolvedValueOnce([
      { id: 'p-1', batchId: 'b-1' },
    ] as never);
    vi.mocked(prisma.attendanceRecord.findMany).mockResolvedValueOnce([
      {
        cadetId: 'c-1',
        status: AttendanceStatus.PRESENT,
        paradeSession: { batchId: 'b-1' },
      },
    ] as never);
    vi.mocked(prisma.camp.findMany).mockResolvedValueOnce([] as never);
    vi.mocked(prisma.certificate.groupBy).mockResolvedValueOnce([
      {
        category: CertificateCategory.C_CERTIFICATE,
        result: CertificateResult.PASSED,
        _count: { _all: 3 },
      },
    ] as never);

    const csvRes = await repOp.get('/api/v1/reports/export?type=attendance');
    expect(csvRes.status).toBe(200);
    expect(csvRes.headers['content-type']).toContain('text/csv');
    expect(csvRes.text).toContain("'=HYPERLINK");
    expect(csvRes.text).toContain('MH26SDA100001');
  });
});
