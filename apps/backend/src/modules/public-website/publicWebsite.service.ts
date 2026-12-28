import {
  CertificateCategory,
  EnrollmentStatus,
  EventStatus,
  NccWing,
  NoticeStatus,
  ParticipantApprovalStatus,
  Prisma,
  UnitStatus,
  WebsiteStatus,
} from '@prisma/client';
import { prisma } from '../../config/prisma';
import { AppError } from '../../middleware/errorHandler';
import { DEFAULT_WEBSITE_NAV } from '../../utils/slug';
import { readUnitFile } from '../../utils/storage';

export interface NavItemConfig {
  key: string;
  label: string;
  enabled: boolean;
  order: number;
}

function publicFileUrl(unitSlug: string, fileId: string | null | undefined): string | null {
  if (!fileId) return null;
  return `/api/v1/public/units/${unitSlug}/files/${fileId}`;
}

function normalizeNavigation(raw: unknown): NavItemConfig[] {
  if (!Array.isArray(raw) || raw.length === 0) {
    return DEFAULT_WEBSITE_NAV.map((n) => ({ ...n }));
  }
  return raw
    .filter(
      (item): item is NavItemConfig =>
        typeof item === 'object' &&
        item !== null &&
        typeof (item as NavItemConfig).key === 'string' &&
        typeof (item as NavItemConfig).label === 'string',
    )
    .map((item, idx) => ({
      key: item.key,
      label: item.label,
      enabled: item.enabled !== false,
      order: typeof item.order === 'number' ? item.order : idx + 1,
    }))
    .sort((a, b) => a.order - b.order);
}

export async function resolvePublishedUnit(slug: string) {
  const unit = await prisma.unit.findFirst({
    where: { slug, deletedAt: null },
    include: { website: true },
  });

  if (!unit) {
    const history = await prisma.unitSlugHistory.findUnique({
      where: { oldSlug: slug },
    });
    if (history) {
      return { redirectSlug: history.newSlug, unit: null };
    }
    throw new AppError('Unit website not found', 404, 'WEBSITE_NOT_FOUND');
  }

  if (
    unit.status !== UnitStatus.APPROVED ||
    !unit.publicPortalEnabled ||
    !unit.website ||
    unit.website.status !== WebsiteStatus.PUBLISHED
  ) {
    throw new AppError('This NCC unit portal is currently unavailable', 404, 'WEBSITE_UNAVAILABLE');
  }

  return { redirectSlug: null, unit };
}

export async function recordWebsiteVisit(unitId: string, pagePath: string): Promise<void> {
  try {
    const today = new Date(new Date().toISOString().slice(0, 10));
    await prisma.websiteVisitStat.upsert({
      where: {
        unitId_visitDate_pagePath: {
          unitId,
          visitDate: today,
          pagePath: pagePath.slice(0, 160),
        },
      },
      update: {
        viewCount: { increment: 1 },
      },
      create: {
        unitId,
        visitDate: today,
        pagePath: pagePath.slice(0, 160),
        viewCount: 1,
      },
    });
  } catch {
    // Analytics tracking must never break public page loads
  }
}

export async function getPublicUnitOverview(slug: string, trackVisit = false) {
  const resolved = await resolvePublishedUnit(slug);
  if (resolved.redirectSlug) {
    return { redirectSlug: resolved.redirectSlug };
  }
  const unit = resolved.unit!;
  const website = unit.website!;

  if (trackVisit) {
    await recordWebsiteVisit(unit.id, `/u/${unit.slug}`);
  }

  const now = new Date();

  const [
    publicCadetCount,
    upcomingEvents,
    recentEvents,
    recentNotices,
    latestImages,
    featuredAchievements,
  ] = await Promise.all([
    website.cadetDirectoryEnabled
      ? prisma.cadetPublicProfile.count({
          where: {
            unitId: unit.id,
            isPublished: true,
            OR: [{ isMinor: false }, { guardianConsentVerified: true }],
            cadet: { deletedAt: null },
          },
        })
      : Promise.resolve(0),
    prisma.event.findMany({
      where: {
        unitId: unit.id,
        deletedAt: null,
        isPublic: true,
        status: EventStatus.PUBLISHED,
        eventDate: { gte: now },
      },
      orderBy: [{ isFeatured: 'desc' }, { eventDate: 'asc' }],
      take: 4,
      select: {
        id: true,
        slug: true,
        title: true,
        category: true,
        eventDate: true,
        venue: true,
        description: true,
        bannerFileId: true,
        isFeatured: true,
      },
    }),
    prisma.event.findMany({
      where: {
        unitId: unit.id,
        deletedAt: null,
        isPublic: true,
        status: EventStatus.PUBLISHED,
      },
      orderBy: [{ isFeatured: 'desc' }, { eventDate: 'desc' }],
      take: 4,
      select: {
        id: true,
        slug: true,
        title: true,
        category: true,
        eventDate: true,
        venue: true,
        reportSummary: true,
        bannerFileId: true,
      },
    }),
    prisma.notice.findMany({
      where: {
        unitId: unit.id,
        deletedAt: null,
        isPublic: true,
        status: NoticeStatus.PUBLISHED,
        OR: [{ expiresAt: null }, { expiresAt: { gt: now } }],
      },
      orderBy: [{ isPinned: 'desc' }, { publishAt: 'desc' }, { createdAt: 'desc' }],
      take: 5,
      select: {
        id: true,
        title: true,
        category: true,
        content: true,
        isPinned: true,
        publishAt: true,
        expiresAt: true,
        attachmentFileId: true,
        createdAt: true,
      },
    }),
    prisma.galleryImage.findMany({
      where: {
        unitId: unit.id,
        isPublic: true,
        album: { isPublic: true, deletedAt: null },
      },
      orderBy: [{ sortOrder: 'asc' }, { createdAt: 'desc' }],
      take: 8,
      include: {
        album: { select: { id: true, slug: true, title: true, category: true, eventDate: true } },
      },
    }),
    prisma.unitAchievement.findMany({
      where: {
        unitId: unit.id,
        deletedAt: null,
        isPublic: true,
      },
      orderBy: [{ isFeatured: 'desc' }, { achievedAt: 'desc' }, { createdAt: 'desc' }],
      take: 4,
      include: {
        cadet: {
          select: {
            fullName: true,
            rank: true,
            publicProfile: { select: { isPublished: true, slug: true } },
          },
        },
      },
    }),
  ]);

  return {
    redirectSlug: null,
    unit: {
      id: unit.id,
      name: unit.name,
      slug: unit.slug,
      institutionName: unit.institutionName,
      wing: unit.wing,
      unitType: unit.unitType,
      city: unit.city,
      state: unit.state,
    },
    website: {
      templateKey: website.templateKey,
      siteTitle: website.siteTitle,
      tagline: website.tagline,
      welcomeMessage: website.welcomeMessage,
      aboutIntro: website.aboutIntro,
      aboutHistory: website.aboutHistory,
      objectives: website.objectives,
      trainingHighlights: website.trainingHighlights,
      anoProfile: website.showAnoProfile
        ? {
            name: website.anoProfileName || unit.anoName,
            rank: website.anoProfileRank,
            bio: website.anoProfileBio,
          }
        : null,
      contact: {
        address: website.publicAddress || `${unit.address}, ${unit.city}, ${unit.state} - ${unit.pinCode}`,
        email: website.showContactEmail ? website.publicEmail || unit.officialEmail : null,
        phone: website.showContactPhone ? website.publicPhone || unit.contactNumber : null,
        mapLocationUrl: website.mapLocationUrl,
      },
      branding: {
        logoUrl: publicFileUrl(unit.slug, website.logoFileId),
        faviconUrl: publicFileUrl(unit.slug, website.faviconFileId),
        bannerUrl: publicFileUrl(unit.slug, website.bannerFileId),
        ogImageUrl: publicFileUrl(unit.slug, website.ogImageFileId),
      },
      seo: {
        metaTitle: website.metaTitle || website.siteTitle,
        metaDescription: website.metaDescription || website.tagline || website.aboutIntro || unit.institutionName,
        allowIndexing: website.allowIndexing,
      },
      cadetDirectoryEnabled: website.cadetDirectoryEnabled,
      navigation: normalizeNavigation(website.navigationConfig),
    },
    highlights: {
      publicCadetCount,
      upcomingEvents: upcomingEvents.map((e) => ({
        ...e,
        bannerUrl: publicFileUrl(unit.slug, e.bannerFileId),
      })),
      recentReports: recentEvents.map((e) => ({
        ...e,
        bannerUrl: publicFileUrl(unit.slug, e.bannerFileId),
      })),
      recentNotices: recentNotices.map((n) => ({
        ...n,
        attachmentUrl: publicFileUrl(unit.slug, n.attachmentFileId),
      })),
      latestGallery: latestImages.map((img) => ({
        id: img.id,
        caption: img.caption,
        imageUrl: publicFileUrl(unit.slug, img.fileMetadataId),
        album: img.album,
      })),
      featuredAchievements: featuredAchievements.map((a) => ({
        id: a.id,
        title: a.title,
        category: a.category,
        level: a.level,
        awardingBody: a.awardingBody,
        achievedAt: a.achievedAt,
        description: a.description,
        photoUrl: publicFileUrl(unit.slug, a.photoFileId),
        cadetName: a.cadet?.publicProfile?.isPublished ? a.cadet.fullName : null,
        cadetSlug: a.cadet?.publicProfile?.isPublished ? a.cadet.publicProfile.slug : null,
      })),
    },
  };
}

export async function listPublicCadets(
  slug: string,
  query: {
    search?: string;
    batchId?: string;
    wing?: NccWing;
    rank?: string;
    page: number;
    pageSize: number;
  },
) {
  const resolved = await resolvePublishedUnit(slug);
  if (resolved.redirectSlug) return { redirectSlug: resolved.redirectSlug };
  const unit = resolved.unit!;
  const website = unit.website!;

  if (!website.cadetDirectoryEnabled) {
    throw new AppError('Public cadet directory is disabled for this unit', 404, 'DIRECTORY_DISABLED');
  }

  const where: Prisma.CadetPublicProfileWhereInput = {
    unitId: unit.id,
    isPublished: true,
    OR: [{ isMinor: false }, { guardianConsentVerified: true }],
    cadet: {
      deletedAt: null,
      ...(query.wing ? { wing: query.wing } : {}),
      ...(query.rank ? { rank: { equals: query.rank, mode: 'insensitive' } } : {}),
      ...(query.search ? { fullName: { contains: query.search, mode: 'insensitive' } } : {}),
      ...(query.batchId
        ? {
            enrollments: {
              some: {
                unitId: unit.id,
                batchId: query.batchId,
                status: EnrollmentStatus.ACTIVE,
              },
            },
          }
        : {}),
    },
  };

  const skip = (query.page - 1) * query.pageSize;

  const [total, profiles, batches] = await Promise.all([
    prisma.cadetPublicProfile.count({ where }),
    prisma.cadetPublicProfile.findMany({
      where,
      include: {
        cadet: {
          select: {
            id: true,
            fullName: true,
            registrationNumber: true,
            photoFileId: true,
            wing: true,
            division: true,
            rank: true,
            enrollments: {
              where: { unitId: unit.id, status: EnrollmentStatus.ACTIVE },
              include: {
                batch: { select: { id: true, name: true, academicYear: true } },
              },
              take: 1,
            },
            unitAchievements: {
              where: { unitId: unit.id, isPublic: true, deletedAt: null },
              select: { id: true, title: true, level: true },
              take: 3,
            },
          },
        },
      },
      orderBy: { cadet: { fullName: 'asc' } },
      skip,
      take: query.pageSize,
    }),
    prisma.batch.findMany({
      where: { unitId: unit.id, deletedAt: null },
      select: { id: true, name: true, academicYear: true },
      orderBy: { name: 'asc' },
    }),
  ]);

  return {
    redirectSlug: null,
    items: profiles.map((p) => ({
      slug: p.slug,
      fullName: p.cadet.fullName,
      rank: p.cadet.rank,
      wing: p.cadet.wing,
      division: p.cadet.division,
      registrationNumber: p.showRegistrationNumber ? p.cadet.registrationNumber : null,
      photoUrl: p.showPhoto ? publicFileUrl(unit.slug, p.cadet.photoFileId) : null,
      batch: p.showBatch ? p.cadet.enrollments[0]?.batch ?? null : null,
      shortBio: p.shortBio,
      achievements: p.showAchievements ? p.cadet.unitAchievements : [],
    })),
    batches,
    total,
    page: query.page,
    pageSize: query.pageSize,
    totalPages: Math.max(1, Math.ceil(total / query.pageSize)),
  };
}

export async function getPublicCadetDetail(slug: string, cadetSlug: string) {
  const resolved = await resolvePublishedUnit(slug);
  if (resolved.redirectSlug) return { redirectSlug: resolved.redirectSlug };
  const unit = resolved.unit!;
  const website = unit.website!;

  if (!website.cadetDirectoryEnabled) {
    throw new AppError('Public cadet directory is disabled for this unit', 404, 'DIRECTORY_DISABLED');
  }

  const profile = await prisma.cadetPublicProfile.findFirst({
    where: {
      unitId: unit.id,
      slug: cadetSlug,
      isPublished: true,
      OR: [{ isMinor: false }, { guardianConsentVerified: true }],
      cadet: { deletedAt: null },
    },
    include: {
      cadet: {
        select: {
          id: true,
          fullName: true,
          registrationNumber: true,
          photoFileId: true,
          wing: true,
          division: true,
          rank: true,
          enrollments: {
            where: { unitId: unit.id, status: EnrollmentStatus.ACTIVE },
            include: {
              batch: { select: { id: true, name: true, academicYear: true } },
            },
            take: 1,
          },
          unitAchievements: {
            where: { unitId: unit.id, isPublic: true, deletedAt: null },
            orderBy: { achievedAt: 'desc' },
            select: {
              id: true,
              title: true,
              category: true,
              level: true,
              awardingBody: true,
              achievedAt: true,
              description: true,
            },
          },
          campParticipants: {
            where: {
              unitId: unit.id,
              nominationStatus: ParticipantApprovalStatus.APPROVED,
              completed: true,
              camp: { deletedAt: null },
            },
            include: {
              camp: { select: { name: true, category: true, location: true, startDate: true } },
            },
          },
          eventParticipants: {
            where: {
              unitId: unit.id,
              attended: true,
              event: { isPublic: true, status: EventStatus.PUBLISHED, deletedAt: null },
            },
            include: {
              event: { select: { slug: true, title: true, eventDate: true, category: true } },
            },
          },
        },
      },
    },
  });

  if (!profile) {
    throw new AppError('Public cadet profile not found', 404, 'CADET_PROFILE_NOT_FOUND');
  }

  return {
    redirectSlug: null,
    cadet: {
      slug: profile.slug,
      fullName: profile.cadet.fullName,
      rank: profile.cadet.rank,
      wing: profile.cadet.wing,
      division: profile.cadet.division,
      registrationNumber: profile.showRegistrationNumber
        ? profile.cadet.registrationNumber
        : null,
      photoUrl: profile.showPhoto ? publicFileUrl(unit.slug, profile.cadet.photoFileId) : null,
      batch: profile.showBatch ? profile.cadet.enrollments[0]?.batch ?? null : null,
      shortBio: profile.shortBio,
      achievements: profile.showAchievements ? profile.cadet.unitAchievements : [],
      participation: profile.showParticipation
        ? {
            camps: profile.cadet.campParticipants.map((cp) => cp.camp),
            events: profile.cadet.eventParticipants.map((ep) => ({
              ...ep.event,
              role: ep.role,
              achievementNote: ep.achievementNote,
            })),
          }
        : null,
    },
  };
}

export async function listPublicGallery(
  slug: string,
  query: { category?: string; page: number; pageSize: number },
) {
  const resolved = await resolvePublishedUnit(slug);
  if (resolved.redirectSlug) return { redirectSlug: resolved.redirectSlug };
  const unit = resolved.unit!;

  const where: Prisma.GalleryAlbumWhereInput = {
    unitId: unit.id,
    deletedAt: null,
    isPublic: true,
    ...(query.category ? { category: { equals: query.category, mode: 'insensitive' } } : {}),
  };

  const skip = (query.page - 1) * query.pageSize;

  const [total, albums, categoryRows] = await Promise.all([
    prisma.galleryAlbum.count({ where }),
    prisma.galleryAlbum.findMany({
      where,
      include: {
        images: {
          where: { isPublic: true },
          orderBy: [{ sortOrder: 'asc' }, { createdAt: 'desc' }],
          take: 4,
          select: { id: true, fileMetadataId: true, caption: true },
        },
        _count: { select: { images: { where: { isPublic: true } } } },
      },
      orderBy: [{ isFeatured: 'desc' }, { eventDate: 'desc' }, { createdAt: 'desc' }],
      skip,
      take: query.pageSize,
    }),
    prisma.galleryAlbum.findMany({
      where: { unitId: unit.id, deletedAt: null, isPublic: true },
      distinct: ['category'],
      select: { category: true },
      orderBy: { category: 'asc' },
    }),
  ]);

  return {
    redirectSlug: null,
    items: albums.map((a) => ({
      id: a.id,
      slug: a.slug || a.id,
      title: a.title,
      description: a.description,
      category: a.category,
      eventDate: a.eventDate,
      coverUrl: publicFileUrl(
        unit.slug,
        a.coverImageFileId || a.images[0]?.fileMetadataId || null,
      ),
      imageCount: a._count.images,
      previewImages: a.images.map((img) => ({
        id: img.id,
        caption: img.caption,
        url: publicFileUrl(unit.slug, img.fileMetadataId),
      })),
    })),
    categories: categoryRows.map((c) => c.category).filter(Boolean),
    total,
    page: query.page,
    pageSize: query.pageSize,
    totalPages: Math.max(1, Math.ceil(total / query.pageSize)),
  };
}

export async function getPublicGalleryAlbum(slug: string, albumSlug: string) {
  const resolved = await resolvePublishedUnit(slug);
  if (resolved.redirectSlug) return { redirectSlug: resolved.redirectSlug };
  const unit = resolved.unit!;

  const album = await prisma.galleryAlbum.findFirst({
    where: {
      unitId: unit.id,
      deletedAt: null,
      isPublic: true,
      OR: [{ slug: albumSlug }, { id: albumSlug }],
    },
    include: {
      images: {
        where: { isPublic: true },
        orderBy: [{ sortOrder: 'asc' }, { createdAt: 'desc' }],
      },
    },
  });

  if (!album) {
    throw new AppError('Gallery album not found', 404, 'ALBUM_NOT_FOUND');
  }

  return {
    redirectSlug: null,
    album: {
      id: album.id,
      slug: album.slug || album.id,
      title: album.title,
      description: album.description,
      category: album.category,
      eventDate: album.eventDate,
      images: album.images.map((img) => ({
        id: img.id,
        caption: img.caption,
        url: publicFileUrl(unit.slug, img.fileMetadataId),
      })),
    },
  };
}

export async function listPublicStudyMaterials(
  slug: string,
  query: {
    search?: string;
    category?: string;
    wing?: NccWing;
    certificateLevel?: CertificateCategory;
    page: number;
    pageSize: number;
  },
) {
  const resolved = await resolvePublishedUnit(slug);
  if (resolved.redirectSlug) return { redirectSlug: resolved.redirectSlug };
  const unit = resolved.unit!;

  const where: Prisma.StudyMaterialWhereInput = {
    unitId: unit.id,
    deletedAt: null,
    isPublic: true,
    ...(query.category ? { category: { equals: query.category, mode: 'insensitive' } } : {}),
    ...(query.wing ? { wing: query.wing } : {}),
    ...(query.certificateLevel ? { certificateLevel: query.certificateLevel } : {}),
    ...(query.search
      ? {
          OR: [
            { title: { contains: query.search, mode: 'insensitive' } },
            { description: { contains: query.search, mode: 'insensitive' } },
            { category: { contains: query.search, mode: 'insensitive' } },
          ],
        }
      : {}),
  };

  const skip = (query.page - 1) * query.pageSize;

  const [total, items] = await Promise.all([
    prisma.studyMaterial.count({ where }),
    prisma.studyMaterial.findMany({
      where,
      include: {
        fileMetadata: {
          select: { id: true, originalName: true, mimeType: true, sizeBytes: true },
        },
      },
      orderBy: [{ isFeatured: 'desc' }, { createdAt: 'desc' }],
      skip,
      take: query.pageSize,
    }),
  ]);

  return {
    redirectSlug: null,
    items: items.map((m) => ({
      id: m.id,
      title: m.title,
      description: m.description,
      category: m.category,
      wing: m.wing,
      certificateLevel: m.certificateLevel,
      createdAt: m.createdAt,
      fileName: m.fileMetadata.originalName,
      mimeType: m.fileMetadata.mimeType,
      sizeBytes: m.fileMetadata.sizeBytes,
      previewUrl: `/api/v1/public/units/${unit.slug}/files/${m.fileMetadata.id}`,
      downloadUrl: `/api/v1/public/units/${unit.slug}/files/${m.fileMetadata.id}?download=1`,
    })),
    total,
    page: query.page,
    pageSize: query.pageSize,
    totalPages: Math.max(1, Math.ceil(total / query.pageSize)),
  };
}

export async function listPublicEvents(
  slug: string,
  query: { category?: string; search?: string; page: number; pageSize: number },
) {
  const resolved = await resolvePublishedUnit(slug);
  if (resolved.redirectSlug) return { redirectSlug: resolved.redirectSlug };
  const unit = resolved.unit!;

  const where: Prisma.EventWhereInput = {
    unitId: unit.id,
    deletedAt: null,
    isPublic: true,
    status: EventStatus.PUBLISHED,
    ...(query.category ? { category: { equals: query.category, mode: 'insensitive' } } : {}),
    ...(query.search
      ? {
          OR: [
            { title: { contains: query.search, mode: 'insensitive' } },
            { description: { contains: query.search, mode: 'insensitive' } },
            { venue: { contains: query.search, mode: 'insensitive' } },
          ],
        }
      : {}),
  };

  const skip = (query.page - 1) * query.pageSize;

  const [total, items] = await Promise.all([
    prisma.event.count({ where }),
    prisma.event.findMany({
      where,
      orderBy: [{ isFeatured: 'desc' }, { eventDate: 'desc' }],
      skip,
      take: query.pageSize,
    }),
  ]);

  return {
    redirectSlug: null,
    items: items.map((e) => ({
      id: e.id,
      slug: e.slug || e.id,
      title: e.title,
      category: e.category,
      eventDate: e.eventDate,
      venue: e.venue,
      description: e.description,
      reportSummary: e.reportSummary,
      outcomes: e.outcomes,
      isFeatured: e.isFeatured,
      bannerUrl: publicFileUrl(unit.slug, e.bannerFileId),
      reportUrl: publicFileUrl(unit.slug, e.reportFileId),
    })),
    total,
    page: query.page,
    pageSize: query.pageSize,
    totalPages: Math.max(1, Math.ceil(total / query.pageSize)),
  };
}

export async function getPublicEventDetail(slug: string, eventSlug: string) {
  const resolved = await resolvePublishedUnit(slug);
  if (resolved.redirectSlug) return { redirectSlug: resolved.redirectSlug };
  const unit = resolved.unit!;

  const event = await prisma.event.findFirst({
    where: {
      unitId: unit.id,
      deletedAt: null,
      isPublic: true,
      status: EventStatus.PUBLISHED,
      OR: [{ slug: eventSlug }, { id: eventSlug }],
    },
    include: {
      participants: {
        where: {
          cadet: {
            deletedAt: null,
            publicProfile: {
              isPublished: true,
              OR: [{ isMinor: false }, { guardianConsentVerified: true }],
            },
          },
        },
        include: {
          cadet: {
            select: {
              fullName: true,
              rank: true,
              publicProfile: { select: { slug: true } },
            },
          },
        },
      },
      galleryAlbums: {
        where: { isPublic: true, deletedAt: null },
        include: {
          images: {
            where: { isPublic: true },
            orderBy: { sortOrder: 'asc' },
          },
        },
      },
    },
  });

  if (!event) {
    throw new AppError('Published event not found', 404, 'EVENT_NOT_FOUND');
  }

  return {
    redirectSlug: null,
    event: {
      id: event.id,
      slug: event.slug || event.id,
      title: event.title,
      category: event.category,
      eventDate: event.eventDate,
      venue: event.venue,
      description: event.description,
      reportSummary: event.reportSummary,
      outcomes: event.outcomes,
      bannerUrl: publicFileUrl(unit.slug, event.bannerFileId),
      reportUrl: event.reportFileId
        ? `/api/v1/public/units/${unit.slug}/files/${event.reportFileId}?download=1`
        : null,
      participants: event.participants.map((p) => ({
        cadetName: p.cadet.fullName,
        rank: p.cadet.rank,
        cadetSlug: p.cadet.publicProfile?.slug ?? null,
        role: p.role,
        achievementNote: p.achievementNote,
      })),
      photos: event.galleryAlbums.flatMap((album) =>
        album.images.map((img) => ({
          id: img.id,
          caption: img.caption,
          url: publicFileUrl(unit.slug, img.fileMetadataId),
        })),
      ),
    },
  };
}

export async function listPublicNotices(
  slug: string,
  query: { category?: string; search?: string; page: number; pageSize: number },
) {
  const resolved = await resolvePublishedUnit(slug);
  if (resolved.redirectSlug) return { redirectSlug: resolved.redirectSlug };
  const unit = resolved.unit!;
  const now = new Date();

  const where: Prisma.NoticeWhereInput = {
    unitId: unit.id,
    deletedAt: null,
    isPublic: true,
    status: NoticeStatus.PUBLISHED,
    OR: [{ expiresAt: null }, { expiresAt: { gt: now } }],
    ...(query.category ? { category: { equals: query.category, mode: 'insensitive' } } : {}),
    ...(query.search
      ? {
          AND: [
            {
              OR: [
                { title: { contains: query.search, mode: 'insensitive' } },
                { content: { contains: query.search, mode: 'insensitive' } },
              ],
            },
          ],
        }
      : {}),
  };

  const skip = (query.page - 1) * query.pageSize;

  const [total, items] = await Promise.all([
    prisma.notice.count({ where }),
    prisma.notice.findMany({
      where,
      orderBy: [{ isPinned: 'desc' }, { publishAt: 'desc' }, { createdAt: 'desc' }],
      skip,
      take: query.pageSize,
    }),
  ]);

  return {
    redirectSlug: null,
    items: items.map((n) => ({
      id: n.id,
      title: n.title,
      content: n.content,
      category: n.category,
      isPinned: n.isPinned,
      publishAt: n.publishAt || n.createdAt,
      expiresAt: n.expiresAt,
      attachmentUrl: n.attachmentFileId
        ? `/api/v1/public/units/${unit.slug}/files/${n.attachmentFileId}?download=1`
        : null,
    })),
    total,
    page: query.page,
    pageSize: query.pageSize,
    totalPages: Math.max(1, Math.ceil(total / query.pageSize)),
  };
}

export async function listPublicAchievements(
  slug: string,
  query: { category?: string; page: number; pageSize: number },
) {
  const resolved = await resolvePublishedUnit(slug);
  if (resolved.redirectSlug) return { redirectSlug: resolved.redirectSlug };
  const unit = resolved.unit!;

  const where: Prisma.UnitAchievementWhereInput = {
    unitId: unit.id,
    deletedAt: null,
    isPublic: true,
    ...(query.category ? { category: { equals: query.category, mode: 'insensitive' } } : {}),
  };

  const skip = (query.page - 1) * query.pageSize;

  const [total, items] = await Promise.all([
    prisma.unitAchievement.count({ where }),
    prisma.unitAchievement.findMany({
      where,
      include: {
        cadet: {
          select: {
            fullName: true,
            rank: true,
            publicProfile: { select: { isPublished: true, slug: true } },
          },
        },
      },
      orderBy: [{ isFeatured: 'desc' }, { achievedAt: 'desc' }, { createdAt: 'desc' }],
      skip,
      take: query.pageSize,
    }),
  ]);

  return {
    redirectSlug: null,
    items: items.map((a) => ({
      id: a.id,
      title: a.title,
      category: a.category,
      level: a.level,
      awardingBody: a.awardingBody,
      achievedAt: a.achievedAt,
      description: a.description,
      isFeatured: a.isFeatured,
      photoUrl: publicFileUrl(unit.slug, a.photoFileId),
      cadetName: a.cadet?.publicProfile?.isPublished ? a.cadet.fullName : null,
      cadetSlug: a.cadet?.publicProfile?.isPublished ? a.cadet.publicProfile.slug : null,
    })),
    total,
    page: query.page,
    pageSize: query.pageSize,
    totalPages: Math.max(1, Math.ceil(total / query.pageSize)),
  };
}

export async function submitPublicContact(
  slug: string,
  input: {
    visitorName: string;
    visitorEmail: string;
    subject: string;
    message: string;
    website?: string;
  },
  ipAddress?: string,
) {
  if (input.website && input.website.trim().length > 0) {
    throw new AppError('Spam submission rejected', 400, 'SPAM_DETECTED');
  }

  const resolved = await resolvePublishedUnit(slug);
  if (resolved.redirectSlug || !resolved.unit) {
    throw new AppError('Unit website unavailable', 404, 'WEBSITE_UNAVAILABLE');
  }

  const submission = await prisma.contactSubmission.create({
    data: {
      unitId: resolved.unit.id,
      visitorName: input.visitorName,
      visitorEmail: input.visitorEmail,
      subject: input.subject,
      message: input.message,
      ipAddress: ipAddress ?? null,
    },
  });

  return { id: submission.id, received: true };
}

export async function readPublicUnitFile(slug: string, fileId: string) {
  const resolved = await resolvePublishedUnit(slug);
  if (resolved.redirectSlug || !resolved.unit) {
    throw new AppError('Unit website unavailable', 404, 'WEBSITE_UNAVAILABLE');
  }

  const fileMeta = await prisma.fileMetadata.findFirst({
    where: {
      id: fileId,
      unitId: resolved.unit.id,
      OR: [
        { isPublic: true },
        {
          cadetPhotos: {
            some: {
              deletedAt: null,
              publicProfile: {
                unitId: resolved.unit.id,
                isPublished: true,
                showPhoto: true,
                OR: [{ isMinor: false }, { guardianConsentVerified: true }],
              },
            },
          },
        },
      ],
    },
  });

  if (!fileMeta) {
    throw new AppError('Public file not found', 404, 'FILE_NOT_FOUND');
  }

  const buffer = await readUnitFile(fileMeta.objectKey, fileMeta.storageProvider);
  return {
    buffer,
    mimeType: fileMeta.mimeType,
    originalName: fileMeta.originalName,
  };
}

export async function buildUnitSitemapXml(slug: string, baseUrl: string): Promise<string> {
  const resolved = await resolvePublishedUnit(slug);
  if (resolved.redirectSlug || !resolved.unit) {
    throw new AppError('Unit website unavailable', 404, 'WEBSITE_UNAVAILABLE');
  }
  const unit = resolved.unit;

  const [cadets, events, albums] = await Promise.all([
    unit.website?.cadetDirectoryEnabled
      ? prisma.cadetPublicProfile.findMany({
          where: { unitId: unit.id, isPublished: true },
          select: { slug: true, updatedAt: true },
        })
      : Promise.resolve([]),
    prisma.event.findMany({
      where: { unitId: unit.id, isPublic: true, status: EventStatus.PUBLISHED, deletedAt: null },
      select: { slug: true, id: true, updatedAt: true },
    }),
    prisma.galleryAlbum.findMany({
      where: { unitId: unit.id, isPublic: true, deletedAt: null },
      select: { slug: true, id: true, updatedAt: true },
    }),
  ]);

  const root = `${baseUrl.replace(/\/$/, '')}/u/${unit.slug}`;
  const staticPaths = [
    '',
    '/about',
    '/cadets',
    '/gallery',
    '/study-materials',
    '/events',
    '/notices',
    '/achievements',
    '/contact',
  ];

  const urls: string[] = [];
  for (const p of staticPaths) {
    urls.push(`<url><loc>${root}${p}</loc></url>`);
  }
  for (const c of cadets) {
    urls.push(`<url><loc>${root}/cadets/${c.slug}</loc><lastmod>${c.updatedAt.toISOString()}</lastmod></url>`);
  }
  for (const e of events) {
    urls.push(`<url><loc>${root}/events/${e.slug || e.id}</loc><lastmod>${e.updatedAt.toISOString()}</lastmod></url>`);
  }
  for (const a of albums) {
    urls.push(`<url><loc>${root}/gallery/${a.slug || a.id}</loc><lastmod>${a.updatedAt.toISOString()}</lastmod></url>`);
  }

  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join('\n')}\n</urlset>`;
}

export async function buildUnitRobotsTxt(slug: string, baseUrl: string): Promise<string> {
  const resolved = await resolvePublishedUnit(slug);
  if (resolved.redirectSlug || !resolved.unit || !resolved.unit.website?.allowIndexing) {
    return 'User-agent: *\nDisallow: /\n';
  }
  const root = `${baseUrl.replace(/\/$/, '')}/api/v1/public/units/${resolved.unit.slug}`;
  return `User-agent: *\nAllow: /\nSitemap: ${root}/sitemap.xml\n`;
}
