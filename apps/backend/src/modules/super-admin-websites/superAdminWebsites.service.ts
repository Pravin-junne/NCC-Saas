import { SlugRequestStatus, WebsiteStatus } from '@prisma/client';
import { prisma } from '../../config/prisma';
import { AppError } from '../../middleware/errorHandler';

export async function listAllUnitWebsites() {
  const [units, slugRequests, visitGroups, storageGroups, globalSettings] = await Promise.all([
    prisma.unit.findMany({
      where: { deletedAt: null },
      include: {
        website: true,
        _count: {
          select: {
            cadetPublicProfiles: { where: { isPublished: true } },
            contactSubmissions: true,
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    }),
    prisma.slugChangeRequest.findMany({
      include: {
        unit: { select: { id: true, name: true, slug: true } },
        requestedBy: { select: { fullName: true, email: true } },
      },
      orderBy: { createdAt: 'desc' },
      take: 50,
    }),
    prisma.websiteVisitStat.groupBy({
      by: ['unitId'],
      _sum: { viewCount: true },
    }),
    prisma.fileMetadata.groupBy({
      by: ['unitId'],
      where: { unitId: { not: null } },
      _sum: { sizeBytes: true },
    }),
    prisma.platformWebsiteSettings.upsert({
      where: { id: 'global' },
      update: {},
      create: {
        id: 'global',
        defaultTemplate: 'classic-navy',
        customDomainsEnabled: false,
        allowPublicIndexingByDefault: true,
      },
    }),
  ]);

  const visitMap = new Map(visitGroups.map((v) => [v.unitId, v._sum.viewCount ?? 0]));
  const storageMap = new Map(storageGroups.map((s) => [s.unitId!, s._sum.sizeBytes ?? 0]));

  return {
    websites: units.map((u) => ({
      unitId: u.id,
      unitName: u.name,
      institutionName: u.institutionName,
      slug: u.slug,
      unitStatus: u.status,
      publicPortalEnabled: u.publicPortalEnabled,
      websiteStatus: u.website?.status ?? WebsiteStatus.DRAFT,
      templateKey: u.website?.templateKey ?? globalSettings.defaultTemplate,
      allowIndexing: u.website?.allowIndexing ?? true,
      publishedCadets: u._count.cadetPublicProfiles,
      contactSubmissions: u._count.contactSubmissions,
      totalVisits: visitMap.get(u.id) ?? 0,
      storageUsedBytes: storageMap.get(u.id) ?? 0,
      publishedAt: u.website?.publishedAt ?? null,
    })),
    slugRequests,
    globalSettings,
  };
}

export async function setUnitWebsiteStatusBySuperAdmin(unitId: string, status: WebsiteStatus) {
  const unit = await prisma.unit.findFirst({
    where: { id: unitId, deletedAt: null },
    include: { website: true },
  });
  if (!unit) throw new AppError('Unit not found', 404, 'UNIT_NOT_FOUND');

  return prisma.$transaction(async (tx) => {
    const website = unit.website
      ? await tx.unitWebsite.update({
          where: { unitId },
          data: { status },
        })
      : await tx.unitWebsite.create({
          data: {
            unitId,
            status,
            siteTitle: unit.name,
          },
        });

    await tx.unit.update({
      where: { id: unitId },
      data: { publicPortalEnabled: status === WebsiteStatus.PUBLISHED },
    });

    return website;
  });
}

export async function reviewSlugChangeRequest(
  requestId: string,
  reviewerUserId: string,
  decision: 'APPROVED' | 'REJECTED',
  remarks?: string,
) {
  const reqRecord = await prisma.slugChangeRequest.findUnique({
    where: { id: requestId },
    include: { unit: true },
  });
  if (!reqRecord) throw new AppError('Slug request not found', 404, 'SLUG_REQUEST_NOT_FOUND');
  if (reqRecord.status !== SlugRequestStatus.PENDING) {
    throw new AppError('Slug request has already been reviewed', 409, 'ALREADY_REVIEWED');
  }

  if (decision === SlugRequestStatus.REJECTED) {
    return prisma.slugChangeRequest.update({
      where: { id: reqRecord.id },
      data: {
        status: SlugRequestStatus.REJECTED,
        reviewedByUserId: reviewerUserId,
        reviewedAt: new Date(),
        reviewRemarks: remarks ?? null,
      },
    });
  }

  const conflict = await prisma.unit.findFirst({
    where: { slug: reqRecord.requestedSlug, id: { not: reqRecord.unitId } },
    select: { id: true },
  });
  if (conflict) {
    throw new AppError('Requested slug is no longer available', 409, 'SLUG_CONFLICT');
  }

  return prisma.$transaction(async (tx) => {
    await tx.unitSlugHistory.upsert({
      where: { oldSlug: reqRecord.unit.slug },
      update: { newSlug: reqRecord.requestedSlug, changedByUserId: reviewerUserId },
      create: {
        unitId: reqRecord.unitId,
        oldSlug: reqRecord.unit.slug,
        newSlug: reqRecord.requestedSlug,
        changedByUserId: reviewerUserId,
      },
    });

    await tx.unit.update({
      where: { id: reqRecord.unitId },
      data: { slug: reqRecord.requestedSlug },
    });

    return tx.slugChangeRequest.update({
      where: { id: reqRecord.id },
      data: {
        status: SlugRequestStatus.APPROVED,
        reviewedByUserId: reviewerUserId,
        reviewedAt: new Date(),
        reviewRemarks: remarks ?? null,
      },
    });
  });
}

export async function updatePlatformWebsiteSettings(input: {
  defaultTemplate?: string;
  customDomainsEnabled?: boolean;
  allowPublicIndexingByDefault?: boolean;
  moderationPolicyNote?: string | null;
}) {
  return prisma.platformWebsiteSettings.upsert({
    where: { id: 'global' },
    update: input,
    create: {
      id: 'global',
      defaultTemplate: input.defaultTemplate ?? 'classic-navy',
      customDomainsEnabled: input.customDomainsEnabled ?? false,
      allowPublicIndexingByDefault: input.allowPublicIndexingByDefault ?? true,
      moderationPolicyNote: input.moderationPolicyNote ?? null,
    },
  });
}
