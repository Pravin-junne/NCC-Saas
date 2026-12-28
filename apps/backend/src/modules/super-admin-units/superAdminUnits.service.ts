import {
  EnrollmentStatus,
  NccWing,
  Prisma,
  SubscriptionStatus,
  UnitStatus,
  VerificationStatus,
  WebsiteStatus,
} from '@prisma/client';
import { prisma } from '../../config/prisma';
import { AppError } from '../../middleware/errorHandler';
import { readUnitFile } from '../../utils/storage';

export async function listSuperAdminUnits(query: {
  status?: UnitStatus;
  wing?: NccWing;
  search?: string;
}) {
  const where: Prisma.UnitWhereInput = {
    deletedAt: null,
    ...(query.status ? { status: query.status } : {}),
    ...(query.wing ? { wing: query.wing } : {}),
    ...(query.search
      ? {
          OR: [
            { name: { contains: query.search, mode: 'insensitive' } },
            { institutionName: { contains: query.search, mode: 'insensitive' } },
            { slug: { contains: query.search, mode: 'insensitive' } },
            { city: { contains: query.search, mode: 'insensitive' } },
            { anoName: { contains: query.search, mode: 'insensitive' } },
          ],
        }
      : {}),
  };

  const units = await prisma.unit.findMany({
    where,
    include: {
      verifications: {
        orderBy: { createdAt: 'desc' },
        take: 1,
        include: {
          documentFile: {
            select: { id: true, originalName: true, mimeType: true, sizeBytes: true },
          },
          reviewedBy: { select: { fullName: true } },
        },
      },
      subscriptions: {
        orderBy: { createdAt: 'desc' },
        take: 1,
        include: { plan: { select: { code: true, name: true } } },
      },
      website: {
        select: { status: true },
      },
      _count: {
        select: {
          users: { where: { deletedAt: null } },
          cadetEnrollments: { where: { status: EnrollmentStatus.ACTIVE } },
        },
      },
    },
    orderBy: [{ createdAt: 'desc' }],
  });

  return units.map((u) => {
    const latestVer = u.verifications[0] ?? null;
    const latestSub = u.subscriptions[0] ?? null;
    return {
      id: u.id,
      name: u.name,
      slug: u.slug,
      institutionName: u.institutionName,
      wing: u.wing,
      unitType: u.unitType,
      address: u.address,
      city: u.city,
      state: u.state,
      pinCode: u.pinCode,
      officialEmail: u.officialEmail,
      contactNumber: u.contactNumber,
      anoName: u.anoName,
      status: u.status,
      publicPortalEnabled: u.publicPortalEnabled,
      websiteStatus: u.website?.status ?? WebsiteStatus.DRAFT,
      createdAt: u.createdAt,
      verification: latestVer
        ? {
            id: latestVer.id,
            status: latestVer.status,
            submittedByName: latestVer.submittedByName,
            submittedByEmail: latestVer.submittedByEmail,
            remarks: latestVer.remarks,
            reviewedAt: latestVer.reviewedAt,
            reviewedByName: latestVer.reviewedBy?.fullName ?? null,
            documentFile: latestVer.documentFile,
          }
        : null,
      subscription: latestSub
        ? {
            status: latestSub.status,
            planCode: latestSub.plan.code,
            planName: latestSub.plan.name,
          }
        : null,
      counts: {
        users: u._count.users,
        activeCadets: u._count.cadetEnrollments,
      },
    };
  });
}

export async function verifySuperAdminUnit(
  unitId: string,
  reviewerUserId: string,
  decision: 'APPROVED' | 'REJECTED',
  remarks?: string,
) {
  const unit = await prisma.unit.findFirst({
    where: { id: unitId, deletedAt: null },
    include: {
      verifications: { orderBy: { createdAt: 'desc' }, take: 1 },
      subscriptions: { orderBy: { createdAt: 'desc' }, take: 1 },
    },
  });

  if (!unit) {
    throw new AppError('Unit not found', 404, 'UNIT_NOT_FOUND');
  }

  const nextUnitStatus =
    decision === 'APPROVED' ? UnitStatus.APPROVED : UnitStatus.REJECTED;
  const nextVerificationStatus =
    decision === 'APPROVED' ? VerificationStatus.APPROVED : VerificationStatus.REJECTED;

  return prisma.$transaction(async (tx) => {
    const updatedUnit = await tx.unit.update({
      where: { id: unit.id },
      data: { status: nextUnitStatus },
    });

    if (unit.verifications[0]) {
      await tx.unitVerification.update({
        where: { id: unit.verifications[0].id },
        data: {
          status: nextVerificationStatus,
          reviewedByUserId: reviewerUserId,
          reviewedAt: new Date(),
          remarks: remarks ?? null,
        },
      });
    } else {
      await tx.unitVerification.create({
        data: {
          unitId: unit.id,
          submittedByName: unit.anoName,
          submittedByEmail: unit.officialEmail,
          status: nextVerificationStatus,
          reviewedByUserId: reviewerUserId,
          reviewedAt: new Date(),
          remarks: remarks ?? null,
        },
      });
    }

    if (decision === 'APPROVED' && unit.subscriptions[0]?.status === SubscriptionStatus.TRIAL) {
      await tx.subscription.update({
        where: { id: unit.subscriptions[0].id },
        data: { status: SubscriptionStatus.ACTIVE },
      });
    }

    return updatedUnit;
  });
}

export async function updateSuperAdminUnitStatus(
  unitId: string,
  status: UnitStatus,
  reviewerUserId: string,
  remarks?: string,
) {
  const unit = await prisma.unit.findFirst({
    where: { id: unitId, deletedAt: null },
    include: { website: true },
  });
  if (!unit) {
    throw new AppError('Unit not found', 404, 'UNIT_NOT_FOUND');
  }

  return prisma.$transaction(async (tx) => {
    const shouldSuspendPortal = status !== UnitStatus.APPROVED;

    const updatedUnit = await tx.unit.update({
      where: { id: unit.id },
      data: {
        status,
        ...(shouldSuspendPortal ? { publicPortalEnabled: false } : {}),
      },
    });

    if (unit.website && shouldSuspendPortal) {
      await tx.unitWebsite.update({
        where: { unitId: unit.id },
        data: { status: WebsiteStatus.SUSPENDED },
      });
    }

    if (remarks) {
      const latestVer = await tx.unitVerification.findFirst({
        where: { unitId: unit.id },
        orderBy: { createdAt: 'desc' },
      });
      if (latestVer) {
        await tx.unitVerification.update({
          where: { id: latestVer.id },
          data: {
            remarks,
            reviewedByUserId: reviewerUserId,
            reviewedAt: new Date(),
          },
        });
      }
    }

    return updatedUnit;
  });
}

export async function readSuperAdminVerificationDoc(unitId: string) {
  const latestVer = await prisma.unitVerification.findFirst({
    where: { unitId },
    orderBy: { createdAt: 'desc' },
    include: { documentFile: true },
  });

  if (!latestVer?.documentFile) {
    throw new AppError('Verification document not found', 404, 'DOCUMENT_NOT_FOUND');
  }

  const buffer = await readUnitFile(
    latestVer.documentFile.objectKey,
    latestVer.documentFile.storageProvider,
  );
  return {
    buffer,
    mimeType: latestVer.documentFile.mimeType,
    originalName: latestVer.documentFile.originalName,
  };
}
