import { beforeEach, describe, expect, it, vi } from 'vitest';
import request from 'supertest';
import argon2 from 'argon2';
import {
  CampCategory,
  CampStatus,
  CertificateCategory,
  CertificateResult,
  NccWing,
  ParticipantApprovalStatus,
  RoleName,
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
    camp: {
      findMany: vi.fn(),
      findFirst: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
    },
    campParticipant: {
      findMany: vi.fn(),
      findFirst: vi.fn(),
      findUnique: vi.fn(),
      count: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
      delete: vi.fn(),
    },
    cadet: {
      findFirst: vi.fn(),
    },
    unit: {
      findUnique: vi.fn(),
      update: vi.fn(),
    },
    certificate: {
      findMany: vi.fn(),
      findFirst: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
      delete: vi.fn(),
    },
    event: {
      findMany: vi.fn(),
      findFirst: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
    },
    eventParticipant: {
      findMany: vi.fn(),
      findFirst: vi.fn(),
      findUnique: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
      delete: vi.fn(),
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
  const password = 'Phase5TestPassword!2026';
  const passwordHash = await argon2.hash(password);
  const record = {
    id: opts.id,
    email: opts.email,
    passwordHash,
    fullName: 'Phase 5 Tester',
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

describe('Phase 5: Camps, Certificates & Events', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('allows ADMIN to create a camp and enforces participant capacity and operator permissions', async () => {
    const app = createApp();
    const { agent: adminAgent, csrfToken: adminCsrf } = await loginAs(app, {
      id: 'admin-1',
      email: 'admin@unit1.in',
      role: RoleName.ADMIN,
      unitId: 'unit-1',
    });

    vi.mocked(prisma.camp.create).mockResolvedValueOnce({
      id: 'camp-1',
      unitId: 'unit-1',
      name: 'Annual Training Camp',
      category: CampCategory.ATC,
      location: 'Pune Cantonment',
      startDate: new Date('2026-12-28'),
      endDate: new Date('2027-01-06'),
      capacity: 1,
      status: CampStatus.UPCOMING,
    } as never);

    const createRes = await adminAgent
      .post('/api/v1/camps')
      .set('X-CSRF-Token', adminCsrf)
      .send({
        name: 'Annual Training Camp',
        category: CampCategory.ATC,
        location: 'Pune Cantonment',
        startDate: '2026-12-28',
        endDate: '2027-01-06',
        capacity: 1,
      });

    expect(createRes.status).toBe(201);
    expect(createRes.body.data.name).toBe('Annual Training Camp');

    const { agent: viewOnlyOp, csrfToken: viewCsrf } = await loginAs(app, {
      id: 'op-view',
      email: 'op.view@unit1.in',
      role: RoleName.OPERATOR,
      unitId: 'unit-1',
      permissions: ['camps.view'],
    });

    const deniedNom = await viewOnlyOp
      .post('/api/v1/camps/camp-1/participants')
      .set('X-CSRF-Token', viewCsrf)
      .send({ cadetId: 'cadet-1' });
    expect(deniedNom.status).toBe(403);
    expect(deniedNom.body.error.code).toBe('FORBIDDEN_PERMISSION');

    const { agent: mgrOp, csrfToken: mgrCsrf } = await loginAs(app, {
      id: 'op-mgr',
      email: 'op.mgr@unit1.in',
      role: RoleName.OPERATOR,
      unitId: 'unit-1',
      permissions: ['camps.view', 'camps.participants.manage'],
    });

    vi.mocked(prisma.camp.findFirst).mockResolvedValueOnce({
      id: 'camp-1',
      unitId: 'unit-1',
      capacity: 1,
      deletedAt: null,
    } as never);
    vi.mocked(prisma.cadet.findFirst).mockResolvedValueOnce({
      id: 'cadet-1',
      enrollments: [{ batchId: 'b-1', status: 'ACTIVE' }],
    } as never);
    vi.mocked(prisma.campParticipant.findUnique).mockResolvedValueOnce(null);
    vi.mocked(prisma.campParticipant.count).mockResolvedValueOnce(1);

    const capRes = await mgrOp
      .post('/api/v1/camps/camp-1/participants')
      .set('X-CSRF-Token', mgrCsrf)
      .send({ cadetId: 'cadet-1' });
    expect(capRes.status).toBe(409);
    expect(capRes.body.error.code).toBe('CAMP_CAPACITY_REACHED');

    vi.mocked(prisma.camp.findFirst).mockResolvedValueOnce({
      id: 'camp-1',
      unitId: 'unit-1',
      capacity: 10,
      deletedAt: null,
    } as never);
    vi.mocked(prisma.cadet.findFirst).mockResolvedValueOnce({
      id: 'cadet-1',
      enrollments: [{ batchId: 'b-1', status: 'ACTIVE' }],
    } as never);
    vi.mocked(prisma.campParticipant.findUnique).mockResolvedValueOnce(null);
    vi.mocked(prisma.campParticipant.count).mockResolvedValueOnce(0);
    vi.mocked(prisma.campParticipant.create).mockResolvedValueOnce({
      id: 'cp-1',
      campId: 'camp-1',
      cadetId: 'cadet-1',
      nominationStatus: ParticipantApprovalStatus.NOMINATED,
      cadet: {
        id: 'cadet-1',
        registrationNumber: 'MH26SDA100001',
        fullName: 'Aarav Deshmukh',
        rank: 'SUO',
        wing: NccWing.ARMY,
        division: 'Senior Division',
      },
    } as never);

    const okNom = await mgrOp
      .post('/api/v1/camps/camp-1/participants')
      .set('X-CSRF-Token', mgrCsrf)
      .send({ cadetId: 'cadet-1' });
    expect(okNom.status).toBe(201);
    expect(okNom.body.data.nominationStatus).toBe(ParticipantApprovalStatus.NOMINATED);
  });

  it('prevents cross-tenant access to camps and certificates', async () => {
    const app = createApp();
    const { agent, csrfToken } = await loginAs(app, {
      id: 'admin-a',
      email: 'admin@unita.in',
      role: RoleName.ADMIN,
      unitId: 'unit-a',
    });

    vi.mocked(prisma.camp.findFirst).mockResolvedValueOnce(null);
    const campRes = await agent.get('/api/v1/camps/camp-from-unit-b');
    expect(campRes.status).toBe(404);
    expect(campRes.body.error.code).toBe('CAMP_NOT_FOUND');

    vi.mocked(prisma.certificate.findFirst).mockResolvedValueOnce(null);
    const certRes = await agent
      .patch('/api/v1/certificates/cert-from-unit-b')
      .set('X-CSRF-Token', csrfToken)
      .send({ result: CertificateResult.PASSED });
    expect(certRes.status).toBe(404);
    expect(certRes.body.error.code).toBe('CERTIFICATE_NOT_FOUND');
  });

  it('allows ADMIN to manage certificates and restricts OPERATOR to certificates.view', async () => {
    const app = createApp();
    const { agent: adminAgent, csrfToken: adminCsrf } = await loginAs(app, {
      id: 'admin-1',
      email: 'admin@unit1.in',
      role: RoleName.ADMIN,
      unitId: 'unit-1',
    });

    vi.mocked(prisma.cadet.findFirst).mockResolvedValueOnce({
      id: 'cadet-1',
      enrollments: [{ batchId: 'b-1', status: 'ACTIVE' }],
    } as never);
    vi.mocked(prisma.certificate.create).mockResolvedValueOnce({
      id: 'cert-1',
      unitId: 'unit-1',
      cadetId: 'cadet-1',
      category: CertificateCategory.C_CERTIFICATE,
      examName: 'NCC C Certificate 2026',
      result: CertificateResult.PASSED,
      cadet: {
        id: 'cadet-1',
        registrationNumber: 'MH26SDA100001',
        fullName: 'Aarav Deshmukh',
        rank: 'SUO',
        wing: NccWing.ARMY,
      },
    } as never);

    const createCertRes = await adminAgent
      .post('/api/v1/certificates')
      .set('X-CSRF-Token', adminCsrf)
      .send({
        cadetId: 'cadet-1',
        category: CertificateCategory.C_CERTIFICATE,
        examName: 'NCC C Certificate 2026',
        result: CertificateResult.PASSED,
      });

    expect(createCertRes.status).toBe(201);
    expect(createCertRes.body.data.category).toBe(CertificateCategory.C_CERTIFICATE);

    const { agent: opAgent, csrfToken: opCsrf } = await loginAs(app, {
      id: 'op-cert',
      email: 'op.cert@unit1.in',
      role: RoleName.OPERATOR,
      unitId: 'unit-1',
      permissions: ['certificates.view'],
    });

    vi.mocked(prisma.certificate.findMany).mockResolvedValueOnce([] as never);
    const listCertRes = await opAgent.get('/api/v1/certificates');
    expect(listCertRes.status).toBe(200);

    const createDenied = await opAgent
      .post('/api/v1/certificates')
      .set('X-CSRF-Token', opCsrf)
      .send({
        cadetId: 'cadet-1',
        category: CertificateCategory.B_CERTIFICATE,
        examName: 'NCC B Certificate 2026',
      });
    expect(createDenied.status).toBe(403);
    expect(createDenied.body.error.code).toBe('FORBIDDEN_ROLE');
  });

  it('enforces events.manage permission for creating events and registering participants', async () => {
    const app = createApp();
    const { agent: viewOp, csrfToken: viewCsrf } = await loginAs(app, {
      id: 'op-ev-view',
      email: 'op.evview@unit1.in',
      role: RoleName.OPERATOR,
      unitId: 'unit-1',
      permissions: ['events.view'],
    });

    const deniedEvent = await viewOp
      .post('/api/v1/events')
      .set('X-CSRF-Token', viewCsrf)
      .send({
        title: 'Tree Plantation Drive',
        category: 'Social Service',
        eventDate: '2026-12-30',
      });
    expect(deniedEvent.status).toBe(403);
    expect(deniedEvent.body.error.code).toBe('FORBIDDEN_PERMISSION');

    const { agent: mgrOp, csrfToken: mgrCsrf } = await loginAs(app, {
      id: 'op-ev-mgr',
      email: 'op.evmgr@unit1.in',
      role: RoleName.OPERATOR,
      unitId: 'unit-1',
      permissions: ['events.view', 'events.manage'],
    });

    vi.mocked(prisma.event.create).mockResolvedValueOnce({
      id: 'ev-1',
      unitId: 'unit-1',
      title: 'Tree Plantation Drive',
      category: 'Social Service',
      eventDate: new Date('2026-12-30'),
      isPublic: true,
    } as never);

    const okEvent = await mgrOp
      .post('/api/v1/events')
      .set('X-CSRF-Token', mgrCsrf)
      .send({
        title: 'Tree Plantation Drive',
        category: 'Social Service',
        eventDate: '2026-12-30',
        isPublic: true,
      });
    expect(okEvent.status).toBe(201);
    expect(okEvent.body.data.title).toBe('Tree Plantation Drive');
  });

  it('supports adding/removing certificate category options and null optional fields on create', async () => {
    const app = createApp();
    const { agent: adminAgent, csrfToken: adminCsrf } = await loginAs(app, {
      id: 'admin-1',
      email: 'admin@unit1.in',
      role: RoleName.ADMIN,
      unitId: 'unit-1',
    });

    vi.mocked(prisma.unit.findUnique).mockResolvedValueOnce({
      certificateCategories: [],
    } as never);
    vi.mocked(prisma.unit.update).mockResolvedValueOnce({} as never);

    const addCatRes = await adminAgent
      .post('/api/v1/certificates/categories')
      .set('X-CSRF-Token', adminCsrf)
      .send({ name: 'RDC Merit' });
    expect(addCatRes.status).toBe(201);
    expect(addCatRes.body.data).toEqual(['RDC Merit']);

    vi.mocked(prisma.unit.findUnique).mockResolvedValueOnce({
      certificateCategories: ['RDC Merit', 'Best Cadet'],
    } as never);
    vi.mocked(prisma.unit.update).mockResolvedValueOnce({} as never);

    const delCatRes = await adminAgent
      .delete('/api/v1/certificates/categories')
      .set('X-CSRF-Token', adminCsrf)
      .send({ name: 'RDC Merit' });
    expect(delCatRes.status).toBe(200);
    expect(delCatRes.body.data).toEqual(['Best Cadet']);

    vi.mocked(prisma.cadet.findFirst).mockResolvedValueOnce({
      id: 'cadet-1',
      enrollments: [{ batchId: 'b-1', status: 'ACTIVE' }],
    } as never);
    vi.mocked(prisma.certificate.create).mockImplementationOnce(({ data }: { data: Record<string, unknown> }) =>
      Promise.resolve({
        id: 'cert-custom-1',
        ...data,
        cadet: {
          id: 'cadet-1',
          registrationNumber: 'MH26SDA100001',
          fullName: 'Aarav Deshmukh',
          rank: 'SUO',
          wing: NccWing.ARMY,
        },
      }) as never,
    );

    const createCertRes = await adminAgent
      .post('/api/v1/certificates')
      .set('X-CSRF-Token', adminCsrf)
      .send({
        cadetId: 'cadet-1',
        category: CertificateCategory.OTHER,
        customCategory: 'Best Cadet',
        examName: 'Annual Best Cadet Award',
        examDate: null,
        certificateNumber: null,
        result: CertificateResult.PASSED,
        remarks: null,
      });

    expect(createCertRes.status).toBe(201);
    expect(createCertRes.body.data.customCategory).toBe('Best Cadet');
    expect(createCertRes.body.data.examDate).toBeNull();

    // Also verify event creation with null optional fields succeeds
    vi.mocked(prisma.event.findFirst).mockResolvedValueOnce(null);
    vi.mocked(prisma.event.create).mockResolvedValueOnce({
      id: 'ev-null-1',
      unitId: 'unit-1',
      title: 'Republic Day Drill',
      category: 'Drill',
      eventDate: new Date('2026-01-26'),
      venue: null,
      description: null,
      reportSummary: null,
      isPublic: false,
    } as never);

    const evRes = await adminAgent
      .post('/api/v1/events')
      .set('X-CSRF-Token', adminCsrf)
      .send({
        title: 'Republic Day Drill',
        category: 'Drill',
        eventDate: '2026-01-26',
        venue: null,
        description: null,
        reportSummary: null,
        isPublic: false,
      });
    expect(evRes.status).toBe(201);
    expect(evRes.body.data.title).toBe('Republic Day Drill');
  });
});
