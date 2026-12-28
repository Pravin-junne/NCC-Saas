import { beforeEach, describe, expect, it, vi } from 'vitest';
import request from 'supertest';
import argon2 from 'argon2';
import {
  NccWing,
  RoleName,
  SlugRequestStatus,
  UnitStatus,
  WebsiteStatus,
} from '@prisma/client';
import { createApp } from '../app';
import { prisma } from '../config/prisma';

vi.mock('node:fs/promises', () => ({
  default: {
    mkdir: vi.fn().mockResolvedValue(undefined),
    writeFile: vi.fn().mockResolvedValue(undefined),
    readFile: vi.fn().mockResolvedValue(Buffer.from('PUBLIC_FILE')),
    unlink: vi.fn().mockResolvedValue(undefined),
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
    unit: {
      findFirst: vi.fn(),
      findUnique: vi.fn(),
      findMany: vi.fn(),
      update: vi.fn(),
    },
    unitWebsite: {
      findUnique: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
    },
    unitSlugHistory: {
      findUnique: vi.fn(),
      upsert: vi.fn(),
    },
    slugChangeRequest: {
      findUnique: vi.fn(),
      findFirst: vi.fn(),
      findMany: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
    },
    cadet: {
      findFirst: vi.fn(),
    },
    cadetPublicProfile: {
      count: vi.fn(),
      findMany: vi.fn(),
      findFirst: vi.fn(),
      findUnique: vi.fn(),
      upsert: vi.fn(),
    },
    batch: {
      findMany: vi.fn(),
    },
    event: {
      findMany: vi.fn(),
    },
    notice: {
      findMany: vi.fn(),
    },
    galleryImage: {
      findMany: vi.fn(),
    },
    galleryAlbum: {
      count: vi.fn(),
      findMany: vi.fn(),
      findFirst: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
    },
    unitAchievement: {
      findMany: vi.fn(),
    },
    fileMetadata: {
      findFirst: vi.fn(),
      aggregate: vi.fn(),
      groupBy: vi.fn(),
    },
    contactSubmission: {
      create: vi.fn(),
    },
    websiteVisitStat: {
      upsert: vi.fn(),
      groupBy: vi.fn(),
    },
    platformWebsiteSettings: {
      upsert: vi.fn(),
    },
  },
}));

async function loginAs(
  app: ReturnType<typeof createApp>,
  opts: { id: string; email: string; role: RoleName; unitId: string | null },
) {
  const password = 'WebsiteTestPassword!2026';
  const passwordHash = await argon2.hash(password);
  const record = {
    id: opts.id,
    email: opts.email,
    passwordHash,
    fullName: 'Portal Tester',
    isActive: true,
    deletedAt: null,
    unitId: opts.unitId,
    role: { id: `role-${opts.role}`, name: opts.role },
    unit: opts.unitId
      ? {
          id: opts.unitId,
          name: 'Unit Alpha',
          slug: 'unit-alpha',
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

const publishedUnitRecord = {
  id: 'unit-alpha',
  name: '1 Alpha Bn NCC',
  slug: 'unit-alpha',
  institutionName: 'Alpha College',
  wing: NccWing.ARMY,
  unitType: 'Senior Division',
  address: 'Campus Road',
  city: 'Pune',
  state: 'Maharashtra',
  pinCode: '411001',
  officialEmail: 'ncc@alpha.edu.in',
  contactNumber: '+91-20-12345678',
  anoName: 'Lt. Sharma',
  status: UnitStatus.APPROVED,
  publicPortalEnabled: true,
  deletedAt: null,
  website: {
    id: 'web-1',
    unitId: 'unit-alpha',
    status: WebsiteStatus.PUBLISHED,
    templateKey: 'classic-navy',
    siteTitle: 'Alpha College NCC',
    tagline: 'Unity and Discipline',
    welcomeMessage: 'Welcome',
    aboutIntro: 'About Alpha NCC',
    aboutHistory: null,
    objectives: null,
    trainingHighlights: null,
    anoProfileName: 'Lt. Sharma',
    anoProfileRank: 'Lieutenant',
    anoProfileBio: 'ANO',
    showAnoProfile: true,
    showContactPhone: true,
    showContactEmail: true,
    publicEmail: 'ncc@alpha.edu.in',
    publicPhone: '+91-20-12345678',
    publicAddress: 'Pune',
    mapLocationUrl: null,
    logoFileId: null,
    faviconFileId: null,
    bannerFileId: null,
    ogImageFileId: null,
    metaTitle: 'Alpha NCC',
    metaDescription: 'Official Portal',
    allowIndexing: true,
    cadetDirectoryEnabled: true,
    navigationConfig: [],
  },
};

describe('Unit Public Website & Portal Module', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('serves published unit website without authentication and blocks suspended/draft portals', async () => {
    const app = createApp();

    vi.mocked(prisma.unit.findFirst).mockResolvedValueOnce(publishedUnitRecord as never);
    vi.mocked(prisma.cadetPublicProfile.count).mockResolvedValueOnce(2);
    vi.mocked(prisma.event.findMany).mockResolvedValueOnce([] as never);
    vi.mocked(prisma.event.findMany).mockResolvedValueOnce([] as never);
    vi.mocked(prisma.notice.findMany).mockResolvedValueOnce([] as never);
    vi.mocked(prisma.galleryImage.findMany).mockResolvedValueOnce([] as never);
    vi.mocked(prisma.unitAchievement.findMany).mockResolvedValueOnce([] as never);

    const okRes = await request(app).get('/api/v1/public/units/unit-alpha');
    expect(okRes.status).toBe(200);
    expect(okRes.body.data.website.siteTitle).toBe('Alpha College NCC');
    expect(okRes.body.data.highlights.publicCadetCount).toBe(2);

    vi.mocked(prisma.unit.findFirst).mockResolvedValueOnce({
      ...publishedUnitRecord,
      status: UnitStatus.SUSPENDED,
    } as never);
    const suspendedRes = await request(app).get('/api/v1/public/units/unit-alpha');
    expect(suspendedRes.status).toBe(404);
    expect(suspendedRes.body.error.code).toBe('WEBSITE_UNAVAILABLE');
  });

  it('returns redirectSlug when visiting an old unit slug', async () => {
    const app = createApp();
    vi.mocked(prisma.unit.findFirst).mockResolvedValueOnce(null);
    vi.mocked(prisma.unitSlugHistory.findUnique).mockResolvedValueOnce({
      oldSlug: 'old-alpha',
      newSlug: 'unit-alpha',
    } as never);

    const res = await request(app).get('/api/v1/public/units/old-alpha');
    expect(res.status).toBe(200);
    expect(res.body.data.redirectSlug).toBe('unit-alpha');
  });

  it('enforces minor consent before publishing cadet profile and omits private fields publicly', async () => {
    const app = createApp();
    const { agent, csrfToken } = await loginAs(app, {
      id: 'admin-1',
      email: 'admin@alpha.edu.in',
      role: RoleName.ADMIN,
      unitId: 'unit-alpha',
    });

    const minorFail = await agent
      .put('/api/v1/website/cadets/cadet-minor')
      .set('X-CSRF-Token', csrfToken)
      .send({
        isPublished: true,
        isMinor: true,
        guardianConsentVerified: false,
      });
    expect(minorFail.status).toBe(400);
    expect(minorFail.body.error.code).toBe('MINOR_CONSENT_REQUIRED');

    vi.mocked(prisma.unit.findFirst).mockResolvedValueOnce(publishedUnitRecord as never);
    vi.mocked(prisma.cadetPublicProfile.count).mockResolvedValueOnce(1);
    vi.mocked(prisma.cadetPublicProfile.findMany).mockResolvedValueOnce([
      {
        slug: 'aarav-deshmukh',
        showRegistrationNumber: false,
        showPhoto: false,
        showBatch: true,
        showAchievements: true,
        shortBio: 'SUO Alpha',
        cadet: {
          id: 'c-1',
          fullName: 'Aarav Deshmukh',
          registrationNumber: 'MH26SDA100001',
          photoFileId: 'photo-1',
          wing: NccWing.ARMY,
          division: 'Senior Division',
          rank: 'Senior Under Officer',
          enrollments: [{ batch: { id: 'b-1', name: 'SD Alpha', academicYear: '2026-27' } }],
          unitAchievements: [],
        },
      },
    ] as never);
    vi.mocked(prisma.batch.findMany).mockResolvedValueOnce([] as never);

    const publicDir = await request(app).get('/api/v1/public/units/unit-alpha/cadets');
    expect(publicDir.status).toBe(200);
    const item = publicDir.body.data.items[0];
    expect(item.fullName).toBe('Aarav Deshmukh');
    expect(item.registrationNumber).toBeNull();
    expect(item.photoUrl).toBeNull();
    expect(item.email).toBeUndefined();
    expect(item.contactNumber).toBeUndefined();
    expect(item.address).toBeUndefined();
  });

  it('blocks public download of non-public files and protects contact endpoint against honeypot spam', async () => {
    const app = createApp();
    vi.mocked(prisma.unit.findFirst).mockResolvedValueOnce(publishedUnitRecord as never);
    vi.mocked(prisma.fileMetadata.findFirst).mockResolvedValueOnce(null);

    const fileRes = await request(app).get('/api/v1/public/units/unit-alpha/files/private-doc');
    expect(fileRes.status).toBe(404);

    const agent = request.agent(app);
    const csrfRes = await agent.get('/api/v1/auth/csrf-token');
    const csrfToken = csrfRes.body.data.csrfToken as string;

    const spamRes = await agent
      .post('/api/v1/public/units/unit-alpha/contact')
      .set('X-CSRF-Token', csrfToken)
      .send({
        visitorName: 'Bot',
        visitorEmail: 'bot@spam.example',
        subject: 'Buy stuff',
        message: 'Spam message longer than ten chars',
        website: 'http://spam-bot.example',
      });
    expect(spamRes.status).toBe(400);
    expect(spamRes.body.error.code).toBe('SPAM_DETECTED');

    vi.mocked(prisma.unit.findFirst).mockResolvedValueOnce(publishedUnitRecord as never);
    vi.mocked(prisma.contactSubmission.create).mockResolvedValueOnce({ id: 'cs-1' } as never);

    const okContact = await agent
      .post('/api/v1/public/units/unit-alpha/contact')
      .set('X-CSRF-Token', csrfToken)
      .send({
        visitorName: 'Student Applicant',
        visitorEmail: 'student@college.edu.in',
        subject: 'NCC Enrollment Query',
        message: 'When is the next enrollment selection parade?',
      });
    expect(okContact.status).toBe(201);
    expect(okContact.body.data.received).toBe(true);
  });

  it('restricts Super Admin website controls and approves slug change with redirect history', async () => {
    const app = createApp();
    const { agent: unitAdmin, csrfToken: adminCsrf } = await loginAs(app, {
      id: 'admin-1',
      email: 'admin@alpha.edu.in',
      role: RoleName.ADMIN,
      unitId: 'unit-alpha',
    });

    const forbidden = await unitAdmin.get('/api/v1/super-admin/websites');
    expect(forbidden.status).toBe(403);
    expect(forbidden.body.error.code).toBe('FORBIDDEN_ROLE');

    const forbiddenStatus = await unitAdmin
      .patch('/api/v1/super-admin/websites/unit-alpha/status')
      .set('X-CSRF-Token', adminCsrf)
      .send({ status: WebsiteStatus.SUSPENDED });
    expect(forbiddenStatus.status).toBe(403);

    const { agent: superAdmin, csrfToken: superCsrf } = await loginAs(app, {
      id: 'super-1',
      email: 'super@nccsaas.local',
      role: RoleName.SUPER_ADMIN,
      unitId: null,
    });

    vi.mocked(prisma.slugChangeRequest.findUnique).mockResolvedValueOnce({
      id: 'req-1',
      unitId: 'unit-alpha',
      requestedSlug: 'alpha-college-ncc',
      status: SlugRequestStatus.PENDING,
      unit: { slug: 'unit-alpha' },
    } as never);
    vi.mocked(prisma.unit.findFirst).mockResolvedValueOnce(null);
    vi.mocked(prisma.$transaction).mockImplementationOnce(async (cb) => {
      const tx = {
        unitSlugHistory: { upsert: vi.fn().mockResolvedValue({}) },
        unit: { update: vi.fn().mockResolvedValue({}) },
        slugChangeRequest: {
          update: vi.fn().mockResolvedValue({
            id: 'req-1',
            unitId: 'unit-alpha',
            requestedSlug: 'alpha-college-ncc',
            status: SlugRequestStatus.APPROVED,
          }),
        },
      };
      return (cb as (tx: unknown) => Promise<unknown>)(tx);
    });

    const approveRes = await superAdmin
      .patch('/api/v1/super-admin/websites/slug-requests/req-1')
      .set('X-CSRF-Token', superCsrf)
      .send({ decision: SlugRequestStatus.APPROVED, remarks: 'Verified institutional slug' });

    expect(approveRes.status).toBe(200);
    expect(approveRes.body.data.status).toBe(SlugRequestStatus.APPROVED);
  });

  it('scopes gallery albums per unit, auto-assigns cover on publish, and serves public unit gallery', async () => {
    const app = createApp();
    const { agent: alphaAdmin, csrfToken: alphaCsrf } = await loginAs(app, {
      id: 'admin-alpha',
      email: 'admin@alpha.edu.in',
      role: RoleName.ADMIN,
      unitId: 'unit-alpha',
    });

    // Cross-tenant isolation: unit-alpha cannot modify unit-beta's album
    vi.mocked(prisma.galleryAlbum.findFirst).mockResolvedValueOnce(null);
    const crossTenantPatch = await alphaAdmin
      .patch('/api/v1/website/gallery/albums/album-from-beta')
      .set('X-CSRF-Token', alphaCsrf)
      .send({ isPublic: true });
    expect(crossTenantPatch.status).toBe(404);
    expect(crossTenantPatch.body.error.code).toBe('ALBUM_NOT_FOUND');

    // Publishing an album auto-sets coverImageFileId from the first public photo
    vi.mocked(prisma.galleryAlbum.findFirst).mockResolvedValueOnce({
      id: 'album-1',
      unitId: 'unit-alpha',
      coverImageFileId: null,
      images: [{ fileMetadataId: 'file-img-1', isPublic: true }],
    } as never);
    let capturedUpdateData: Record<string, unknown> | undefined;
    vi.mocked(prisma.galleryAlbum.update).mockImplementationOnce(
      ({ data }: { data: Record<string, unknown> }) => {
        capturedUpdateData = data;
        return Promise.resolve({
          id: 'album-1',
          unitId: 'unit-alpha',
          title: 'Parade 2026',
          isPublic: true,
          coverImageFileId: 'file-img-1',
        }) as never;
      },
    );

    const publishRes = await alphaAdmin
      .patch('/api/v1/website/gallery/albums/album-1')
      .set('X-CSRF-Token', alphaCsrf)
      .send({ isPublic: true });
    expect(publishRes.status).toBe(200);
    expect(capturedUpdateData?.isPublic).toBe(true);
    expect(capturedUpdateData?.coverImageFileId).toBe('file-img-1');

    // Public gallery for unit-alpha returns published albums + distinct categories
    vi.mocked(prisma.unit.findFirst).mockResolvedValueOnce(publishedUnitRecord as never);
    vi.mocked(prisma.galleryAlbum.count).mockResolvedValueOnce(1);
    vi.mocked(prisma.galleryAlbum.findMany)
      .mockResolvedValueOnce([
        {
          id: 'album-1',
          slug: 'parade-2026',
          title: 'Parade 2026',
          description: 'Republic Day Parade',
          category: 'Parade',
          eventDate: new Date('2026-01-26'),
          coverImageFileId: 'file-img-1',
          images: [{ id: 'img-1', fileMetadataId: 'file-img-1', caption: 'Guard of Honour' }],
          _count: { images: 1 },
        },
      ] as never)
      .mockResolvedValueOnce([{ category: 'Parade' }] as never);

    const publicGalRes = await request(app).get('/api/v1/public/units/unit-alpha/gallery');
    expect(publicGalRes.status).toBe(200);
    expect(publicGalRes.body.data.items).toHaveLength(1);
    expect(publicGalRes.body.data.items[0].coverUrl).toBe(
      '/api/v1/public/units/unit-alpha/files/file-img-1',
    );
    expect(publicGalRes.body.data.categories).toEqual(['Parade']);
  });
});
