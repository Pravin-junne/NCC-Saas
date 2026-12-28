import crypto from 'node:crypto';
import {
  ContactSubmissionStatus,
  EnrollmentStatus,
  Prisma,
  SlugRequestStatus,
  WebsiteStatus,
} from '@prisma/client';
import { prisma } from '../../config/prisma';
import { AppError } from '../../middleware/errorHandler';
import { AuthContext } from '../../types/express';
import { DEFAULT_WEBSITE_NAV, slugify } from '../../utils/slug';
import {
  decodeBase64Payload,
  deleteUnitStoredFile,
  IMAGE_MIME_TYPES,
  saveUnitFile,
} from '../../utils/storage';
import { verifyUnitCadetAccess } from '../../utils/tenantScope';

function unitFilePreviewUrl(unitSlug: string | null, fileId: string | null | undefined): string | null {
  if (!unitSlug || !fileId) return null;
  return `/api/v1/public/units/${unitSlug}/files/${fileId}`;
}

export async function ensureUnitWebsite(unitId: string) {
  const existing = await prisma.unitWebsite.findUnique({
    where: { unitId },
    include: { unit: { select: { id: true, name: true, slug: true, anoName: true, officialEmail: true, contactNumber: true, address: true, city: true, state: true, pinCode: true, publicPortalEnabled: true } } },
  });
  if (existing) return existing;

  const unit = await prisma.unit.findUnique({ where: { id: unitId } });
  if (!unit) throw new AppError('Unit not found', 404, 'UNIT_NOT_FOUND');

  return prisma.unitWebsite.create({
    data: {
      unitId: unit.id,
      status: unit.publicPortalEnabled ? WebsiteStatus.PUBLISHED : WebsiteStatus.DRAFT,
      siteTitle: unit.name,
      anoProfileName: unit.anoName,
      publicEmail: unit.officialEmail,
      publicPhone: unit.contactNumber,
      publicAddress: `${unit.address}, ${unit.city}, ${unit.state} - ${unit.pinCode}`,
      navigationConfig: DEFAULT_WEBSITE_NAV.map((n) => ({ ...n })),
    },
    include: {
      unit: {
        select: {
          id: true,
          name: true,
          slug: true,
          anoName: true,
          officialEmail: true,
          contactNumber: true,
          address: true,
          city: true,
          state: true,
          pinCode: true,
          publicPortalEnabled: true,
        },
      },
    },
  });
}

export async function getUnitWebsiteSettings(unitId: string) {
  const website = await ensureUnitWebsite(unitId);
  const [visitAgg, contactCounts, storageAgg] = await Promise.all([
    prisma.websiteVisitStat.aggregate({
      where: { unitId },
      _sum: { viewCount: true },
    }),
    prisma.contactSubmission.count({
      where: { unitId, status: ContactSubmissionStatus.NEW },
    }),
    prisma.fileMetadata.aggregate({
      where: { unitId },
      _sum: { sizeBytes: true },
    }),
  ]);

  return {
    ...website,
    logoUrl: unitFilePreviewUrl(website.unit.slug, website.logoFileId),
    faviconUrl: unitFilePreviewUrl(website.unit.slug, website.faviconFileId),
    bannerUrl: unitFilePreviewUrl(website.unit.slug, website.bannerFileId),
    ogImageUrl: unitFilePreviewUrl(website.unit.slug, website.ogImageFileId),
    analytics: {
      totalVisits: visitAgg._sum.viewCount ?? 0,
      unreadContacts: contactCounts,
      storageUsedBytes: storageAgg._sum.sizeBytes ?? 0,
    },
  };
}

export async function updateUnitWebsiteSettings(
  unitId: string,
  input: Record<string, unknown>,
) {
  const current = await ensureUnitWebsite(unitId);

  if (current.status === WebsiteStatus.SUSPENDED && input.status) {
    throw new AppError(
      'This unit website is suspended by Platform Super Admin and cannot be published',
      403,
      'WEBSITE_SUSPENDED',
    );
  }

  const nextStatus = input.status as WebsiteStatus | undefined;

  return prisma.$transaction(async (tx) => {
    const updated = await tx.unitWebsite.update({
      where: { unitId },
      data: {
        ...input,
        ...(nextStatus === WebsiteStatus.PUBLISHED && !current.publishedAt
          ? { publishedAt: new Date() }
          : {}),
        ...(input.navigationConfig
          ? { navigationConfig: input.navigationConfig as Prisma.InputJsonValue }
          : {}),
      },
      include: {
        unit: { select: { slug: true } },
      },
    });

    if (nextStatus !== undefined) {
      await tx.unit.update({
        where: { id: unitId },
        data: { publicPortalEnabled: nextStatus === WebsiteStatus.PUBLISHED },
      });
    }

    return updated;
  });
}

export async function uploadWebsiteBrandingAsset(
  unitId: string,
  actorUserId: string,
  input: {
    slot: 'logo' | 'favicon' | 'banner' | 'ogImage';
    fileName: string;
    mimeType: string;
    contentBase64: string;
  },
) {
  const website = await ensureUnitWebsite(unitId);
  const buffer = decodeBase64Payload(input.contentBase64);

  const stored = await saveUnitFile({
    unitId,
    originalName: input.fileName,
    mimeType: input.mimeType,
    buffer,
    folder: 'branding',
    allowedMimes: IMAGE_MIME_TYPES,
  });

  const fieldMap = {
    logo: 'logoFileId',
    favicon: 'faviconFileId',
    banner: 'bannerFileId',
    ogImage: 'ogImageFileId',
  } as const;

  const targetField = fieldMap[input.slot];

  const fileMeta = await prisma.$transaction(async (tx) => {
    const createdFile = await tx.fileMetadata.create({
      data: {
        unitId,
        storageProvider: stored.storageProvider,
        objectKey: stored.objectKey,
        originalName: stored.originalName,
        mimeType: stored.mimeType,
        sizeBytes: stored.sizeBytes,
        uploadedByUserId: actorUserId,
        isPublic: true,
      },
    });

    await tx.unitWebsite.update({
      where: { id: website.id },
      data: { [targetField]: createdFile.id },
    });

    return createdFile;
  });

  return {
    slot: input.slot,
    fileId: fileMeta.id,
    url: unitFilePreviewUrl(website.unit.slug, fileMeta.id),
  };
}

export async function listUnitSlugRequests(unitId: string) {
  return prisma.slugChangeRequest.findMany({
    where: { unitId },
    orderBy: { createdAt: 'desc' },
  });
}

export async function createUnitSlugRequest(
  unitId: string,
  actorUserId: string,
  input: { requestedSlug: string; reason?: string | null },
) {
  const [unitConflict, historyConflict, pendingConflict] = await Promise.all([
    prisma.unit.findUnique({ where: { slug: input.requestedSlug }, select: { id: true } }),
    prisma.unitSlugHistory.findUnique({
      where: { oldSlug: input.requestedSlug },
      select: { id: true },
    }),
    prisma.slugChangeRequest.findFirst({
      where: { unitId, status: SlugRequestStatus.PENDING },
      select: { id: true },
    }),
  ]);

  if (unitConflict || historyConflict) {
    throw new AppError('This website slug is already in use', 409, 'SLUG_CONFLICT');
  }
  if (pendingConflict) {
    throw new AppError(
      'You already have a pending slug change request awaiting Super Admin review',
      409,
      'PENDING_REQUEST_EXISTS',
    );
  }

  return prisma.slugChangeRequest.create({
    data: {
      unitId,
      requestedByUserId: actorUserId,
      requestedSlug: input.requestedSlug,
      reason: input.reason ?? null,
    },
  });
}

export async function listUnitDomains(unitId: string) {
  const [settings, domains] = await Promise.all([
    prisma.platformWebsiteSettings.findUnique({ where: { id: 'global' } }),
    prisma.unitDomain.findMany({ where: { unitId }, orderBy: { createdAt: 'desc' } }),
  ]);
  return {
    customDomainsEnabled: settings?.customDomainsEnabled ?? false,
    domains,
  };
}

export async function registerUnitDomain(unitId: string, domain: string) {
  const settings = await prisma.platformWebsiteSettings.findUnique({ where: { id: 'global' } });
  if (!settings?.customDomainsEnabled) {
    throw new AppError(
      'Custom domains are currently disabled by platform policy',
      403,
      'CUSTOM_DOMAINS_DISABLED',
    );
  }

  const existing = await prisma.unitDomain.findUnique({ where: { domain } });
  if (existing) {
    throw new AppError('This domain is already registered on the platform', 409, 'DOMAIN_CONFLICT');
  }

  return prisma.unitDomain.create({
    data: {
      unitId,
      domain,
      verificationToken: `ncc-verify=${crypto.randomBytes(12).toString('hex')}`,
    },
  });
}

export async function listCadetPublicProfiles(unitId: string) {
  const enrollments = await prisma.cadetEnrollment.findMany({
    where: {
      unitId,
      status: EnrollmentStatus.ACTIVE,
      cadet: { deletedAt: null },
    },
    include: {
      batch: { select: { id: true, name: true } },
      cadet: {
        select: {
          id: true,
          registrationNumber: true,
          fullName: true,
          rank: true,
          wing: true,
          division: true,
          publicProfile: true,
        },
      },
    },
    orderBy: { cadet: { fullName: 'asc' } },
  });

  return enrollments.map((e) => ({
    cadetId: e.cadet.id,
    registrationNumber: e.cadet.registrationNumber,
    fullName: e.cadet.fullName,
    rank: e.cadet.rank,
    wing: e.cadet.wing,
    division: e.cadet.division,
    batchName: e.batch?.name ?? null,
    publicProfile: e.cadet.publicProfile,
  }));
}

export async function upsertCadetPublicProfile(
  unitId: string,
  cadetId: string,
  auth: AuthContext,
  input: {
    slug?: string;
    isPublished: boolean;
    isMinor: boolean;
    guardianConsentVerified: boolean;
    showRegistrationNumber: boolean;
    showPhoto: boolean;
    showBatch: boolean;
    showAchievements: boolean;
    showParticipation: boolean;
    shortBio?: string | null;
  },
) {
  if (input.isMinor && input.isPublished && !input.guardianConsentVerified) {
    throw new AppError(
      'Guardian consent verification is required before publishing a minor cadet profile',
      400,
      'MINOR_CONSENT_REQUIRED',
    );
  }

  const cadet = await verifyUnitCadetAccess(unitId, cadetId, auth);
  const existing = await prisma.cadetPublicProfile.findUnique({ where: { cadetId } });

  const candidateSlug = input.slug || existing?.slug || `${slugify(cadet.fullName, 'cadet')}-${cadet.id.slice(-4)}`;
  const duplicateSlug = await prisma.cadetPublicProfile.findFirst({
    where: {
      unitId,
      slug: candidateSlug,
      cadetId: { not: cadetId },
    },
    select: { id: true },
  });
  if (duplicateSlug) {
    throw new AppError('This public cadet profile URL slug is already in use', 409, 'SLUG_CONFLICT');
  }

  return prisma.cadetPublicProfile.upsert({
    where: { cadetId },
    update: {
      slug: candidateSlug,
      isPublished: input.isPublished,
      isMinor: input.isMinor,
      guardianConsentVerified: input.guardianConsentVerified,
      showRegistrationNumber: input.showRegistrationNumber,
      showPhoto: input.showPhoto,
      showBatch: input.showBatch,
      showAchievements: input.showAchievements,
      showParticipation: input.showParticipation,
      shortBio: input.shortBio ?? null,
      approvedByUserId: input.isPublished ? auth.userId : null,
      approvedAt: input.isPublished ? new Date() : null,
    },
    create: {
      unitId,
      cadetId,
      slug: candidateSlug,
      isPublished: input.isPublished,
      isMinor: input.isMinor,
      guardianConsentVerified: input.guardianConsentVerified,
      showRegistrationNumber: input.showRegistrationNumber,
      showPhoto: input.showPhoto,
      showBatch: input.showBatch,
      showAchievements: input.showAchievements,
      showParticipation: input.showParticipation,
      shortBio: input.shortBio ?? null,
      approvedByUserId: input.isPublished ? auth.userId : null,
      approvedAt: input.isPublished ? new Date() : null,
    },
  });
}

export async function listUnitGalleryAdmin(unitId: string) {
  const unit = await prisma.unit.findUnique({ where: { id: unitId }, select: { slug: true } });
  const albums = await prisma.galleryAlbum.findMany({
    where: { unitId, deletedAt: null },
    include: {
      images: {
        orderBy: [{ sortOrder: 'asc' }, { createdAt: 'desc' }],
        include: {
          fileMetadata: { select: { id: true, originalName: true, sizeBytes: true } },
        },
      },
    },
    orderBy: [{ createdAt: 'desc' }],
  });

  return albums.map((a) => ({
    ...a,
    coverUrl: unitFilePreviewUrl(
      unit?.slug ?? null,
      a.coverImageFileId || a.images[0]?.fileMetadataId || null,
    ),
    images: a.images.map((img) => ({
      ...img,
      url: unitFilePreviewUrl(unit?.slug ?? null, img.fileMetadataId),
    })),
  }));
}

export async function createGalleryAlbumAdmin(
  unitId: string,
  actorUserId: string,
  input: {
    title: string;
    description?: string | null;
    category: string;
    eventDate?: Date | null;
    isPublic: boolean;
    isFeatured: boolean;
  },
) {
  const baseSlug = slugify(input.title, 'album');
  const existing = await prisma.galleryAlbum.findFirst({
    where: { unitId, slug: baseSlug },
    select: { id: true },
  });
  const slug = existing ? `${baseSlug}-${Date.now().toString(36)}` : baseSlug;

  return prisma.galleryAlbum.create({
    data: {
      unitId,
      slug,
      title: input.title,
      description: input.description ?? null,
      category: input.category,
      eventDate: input.eventDate ?? null,
      isPublic: input.isPublic,
      isFeatured: input.isFeatured,
      createdByUserId: actorUserId,
    },
  });
}

export async function updateGalleryAlbumAdmin(
  unitId: string,
  albumId: string,
  input: Record<string, unknown>,
) {
  const album = await prisma.galleryAlbum.findFirst({
    where: { id: albumId, unitId, deletedAt: null },
    include: {
      images: {
        orderBy: [{ sortOrder: 'asc' }, { createdAt: 'desc' }],
        select: { fileMetadataId: true, isPublic: true },
      },
    },
  });
  if (!album) throw new AppError('Gallery album not found', 404, 'ALBUM_NOT_FOUND');

  const nextData: Record<string, unknown> = { ...input };

  if (typeof input.coverImageFileId === 'string' && input.coverImageFileId) {
    const belongsToAlbum = album.images.some(
      (img) => img.fileMetadataId === input.coverImageFileId,
    );
    if (!belongsToAlbum) {
      throw new AppError(
        'Selected cover photo does not belong to this album',
        400,
        'INVALID_COVER_IMAGE',
      );
    }
  } else if (input.isPublic === true && !album.coverImageFileId && nextData.coverImageFileId === undefined) {
    const firstCover =
      album.images.find((img) => img.isPublic)?.fileMetadataId ??
      album.images[0]?.fileMetadataId ??
      null;
    if (firstCover) {
      nextData.coverImageFileId = firstCover;
    }
  }

  return prisma.galleryAlbum.update({
    where: { id: album.id },
    data: nextData,
  });
}

export async function deleteGalleryAlbumAdmin(unitId: string, albumId: string) {
  const album = await prisma.galleryAlbum.findFirst({
    where: { id: albumId, unitId, deletedAt: null },
  });
  if (!album) throw new AppError('Gallery album not found', 404, 'ALBUM_NOT_FOUND');

  await prisma.galleryAlbum.update({
    where: { id: album.id },
    data: { deletedAt: new Date(), isPublic: false },
  });
}

export async function uploadGalleryImageAdmin(
  unitId: string,
  albumId: string,
  actorUserId: string,
  input: {
    fileName: string;
    mimeType: string;
    contentBase64: string;
    caption?: string | null;
    isPublic: boolean;
  },
) {
  const album = await prisma.galleryAlbum.findFirst({
    where: { id: albumId, unitId, deletedAt: null },
    include: { unit: { select: { slug: true } } },
  });
  if (!album) throw new AppError('Gallery album not found', 404, 'ALBUM_NOT_FOUND');

  const buffer = decodeBase64Payload(input.contentBase64);
  const stored = await saveUnitFile({
    unitId,
    originalName: input.fileName,
    mimeType: input.mimeType,
    buffer,
    folder: 'gallery',
    allowedMimes: IMAGE_MIME_TYPES,
  });

  const image = await prisma.$transaction(async (tx) => {
    const fileMeta = await tx.fileMetadata.create({
      data: {
        unitId,
        storageProvider: stored.storageProvider,
        objectKey: stored.objectKey,
        originalName: stored.originalName,
        mimeType: stored.mimeType,
        sizeBytes: stored.sizeBytes,
        uploadedByUserId: actorUserId,
        isPublic: input.isPublic,
      },
    });

    const createdImage = await tx.galleryImage.create({
      data: {
        unitId,
        albumId: album.id,
        fileMetadataId: fileMeta.id,
        caption: input.caption ?? null,
        isPublic: input.isPublic,
      },
    });

    if (!album.coverImageFileId && input.isPublic) {
      await tx.galleryAlbum.update({
        where: { id: album.id },
        data: { coverImageFileId: fileMeta.id },
      });
    }

    return createdImage;
  });

  return {
    ...image,
    url: unitFilePreviewUrl(album.unit.slug, image.fileMetadataId),
  };
}

export async function updateGalleryImageAdmin(
  unitId: string,
  imageId: string,
  input: { caption?: string | null; isPublic?: boolean; sortOrder?: number },
) {
  const image = await prisma.galleryImage.findFirst({
    where: { id: imageId, unitId },
  });
  if (!image) throw new AppError('Gallery image not found', 404, 'IMAGE_NOT_FOUND');

  return prisma.$transaction(async (tx) => {
    if (input.isPublic !== undefined) {
      await tx.fileMetadata.update({
        where: { id: image.fileMetadataId },
        data: { isPublic: input.isPublic },
      });
    }
    return tx.galleryImage.update({
      where: { id: image.id },
      data: {
        ...(input.caption !== undefined ? { caption: input.caption } : {}),
        ...(input.isPublic !== undefined ? { isPublic: input.isPublic } : {}),
        ...(input.sortOrder !== undefined ? { sortOrder: input.sortOrder } : {}),
      },
    });
  });
}

export async function deleteGalleryImageAdmin(unitId: string, imageId: string) {
  const image = await prisma.galleryImage.findFirst({
    where: { id: imageId, unitId },
    include: { fileMetadata: true },
  });
  if (!image) throw new AppError('Gallery image not found', 404, 'IMAGE_NOT_FOUND');

  await prisma.galleryImage.delete({ where: { id: image.id } });
  await deleteUnitStoredFile(
    image.fileMetadata.objectKey,
    image.fileMetadata.storageProvider,
  );
}

export async function listUnitAchievementsAdmin(unitId: string) {
  return prisma.unitAchievement.findMany({
    where: { unitId, deletedAt: null },
    include: {
      cadet: { select: { id: true, fullName: true, registrationNumber: true, rank: true } },
    },
    orderBy: [{ achievedAt: 'desc' }, { createdAt: 'desc' }],
  });
}

export async function createUnitAchievementAdmin(
  unitId: string,
  auth: AuthContext,
  input: {
    cadetId?: string | null;
    title: string;
    category: string;
    level?: string | null;
    awardingBody?: string | null;
    achievedAt?: Date | null;
    description?: string | null;
    isPublic: boolean;
    isFeatured: boolean;
  },
) {
  if (input.cadetId) {
    await verifyUnitCadetAccess(unitId, input.cadetId, auth);
  }

  return prisma.unitAchievement.create({
    data: {
      unitId,
      cadetId: input.cadetId ?? null,
      title: input.title,
      category: input.category,
      level: input.level ?? null,
      awardingBody: input.awardingBody ?? null,
      achievedAt: input.achievedAt ?? null,
      description: input.description ?? null,
      isPublic: input.isPublic,
      isFeatured: input.isFeatured,
    },
  });
}

export async function updateUnitAchievementAdmin(
  unitId: string,
  achievementId: string,
  input: Record<string, unknown>,
) {
  const existing = await prisma.unitAchievement.findFirst({
    where: { id: achievementId, unitId, deletedAt: null },
  });
  if (!existing) throw new AppError('Achievement not found', 404, 'ACHIEVEMENT_NOT_FOUND');

  return prisma.unitAchievement.update({
    where: { id: existing.id },
    data: input,
  });
}

export async function deleteUnitAchievementAdmin(unitId: string, achievementId: string) {
  const existing = await prisma.unitAchievement.findFirst({
    where: { id: achievementId, unitId, deletedAt: null },
  });
  if (!existing) throw new AppError('Achievement not found', 404, 'ACHIEVEMENT_NOT_FOUND');

  await prisma.unitAchievement.update({
    where: { id: existing.id },
    data: { deletedAt: new Date(), isPublic: false },
  });
}

export async function listContactSubmissionsAdmin(unitId: string) {
  return prisma.contactSubmission.findMany({
    where: { unitId },
    orderBy: { createdAt: 'desc' },
    take: 100,
  });
}

export async function updateContactSubmissionStatusAdmin(
  unitId: string,
  submissionId: string,
  status: ContactSubmissionStatus,
) {
  const existing = await prisma.contactSubmission.findFirst({
    where: { id: submissionId, unitId },
  });
  if (!existing) throw new AppError('Contact submission not found', 404, 'SUBMISSION_NOT_FOUND');

  return prisma.contactSubmission.update({
    where: { id: existing.id },
    data: { status },
  });
}
