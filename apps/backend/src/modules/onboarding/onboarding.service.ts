import argon2 from 'argon2';
import {
  RoleName,
  SubscriptionStatus,
  UnitStatus,
  VerificationStatus,
  WebsiteStatus,
} from '@prisma/client';
import { prisma } from '../../config/prisma';
import { AppError } from '../../middleware/errorHandler';
import { DEFAULT_WEBSITE_NAV, slugify } from '../../utils/slug';
import {
  ALLOWED_MIME_TYPES,
  decodeBase64Payload,
  MAX_UPLOAD_BYTES,
  saveUnitFile,
} from '../../utils/storage';
import { UnitRegisterInput } from './onboarding.schema';

export async function registerPublicUnit(input: UnitRegisterInput) {
  if (input.website && input.website.trim().length > 0) {
    throw new AppError('Spam submission rejected', 400, 'SPAM_DETECTED');
  }

  const existingEmail = await prisma.user.findUnique({
    where: { email: input.adminEmail },
    select: { id: true },
  });
  if (existingEmail) {
    throw new AppError('An account with this admin email already exists', 409, 'EMAIL_CONFLICT');
  }

  const adminRole = await prisma.role.findUnique({
    where: { name: RoleName.ADMIN },
  });
  if (!adminRole) {
    throw new AppError('System ADMIN role is not configured', 500, 'ROLE_NOT_CONFIGURED');
  }

  const selectedPlan =
    (await prisma.subscriptionPlan.findUnique({
      where: { code: input.planCode, isActive: true },
    })) ||
    (await prisma.subscriptionPlan.findFirst({
      where: { isActive: true },
      orderBy: { sortOrder: 'asc' },
    }));

  let targetSlug = input.preferredSlug ? input.preferredSlug : slugify(input.unitName, 'ncc-unit');

  const [unitSlugConflict, historySlugConflict] = await Promise.all([
    prisma.unit.findUnique({ where: { slug: targetSlug }, select: { id: true } }),
    prisma.unitSlugHistory.findUnique({ where: { oldSlug: targetSlug }, select: { id: true } }),
  ]);

  if (unitSlugConflict || historySlugConflict) {
    if (input.preferredSlug) {
      throw new AppError('Requested website URL slug is already in use', 409, 'SLUG_CONFLICT');
    }
    targetSlug = `${targetSlug}-${Date.now().toString(36)}`;
  }

  // Validate document payload size/type before starting DB transaction
  let docBuffer: Buffer | null = null;
  if (input.verificationDocument) {
    docBuffer = decodeBase64Payload(input.verificationDocument.contentBase64);
    if (docBuffer.byteLength <= 0 || docBuffer.byteLength > MAX_UPLOAD_BYTES) {
      throw new AppError(
        'Verification document must be between 1 byte and 5 MB',
        400,
        'INVALID_FILE_SIZE',
      );
    }
    if (!ALLOWED_MIME_TYPES.has(input.verificationDocument.mimeType)) {
      throw new AppError(
        'Unsupported verification document format',
        400,
        'UNSUPPORTED_FILE_TYPE',
      );
    }
  }

  const passwordHash = await argon2.hash(input.adminPassword);
  const now = new Date();
  const trialEnd = new Date(now);
  trialEnd.setDate(trialEnd.getDate() + 30);

  return prisma.$transaction(async (tx) => {
    const unit = await tx.unit.create({
      data: {
        name: input.unitName,
        slug: targetSlug,
        institutionName: input.institutionName,
        wing: input.wing,
        unitType: input.unitType,
        address: input.address,
        city: input.city,
        state: input.state,
        pinCode: input.pinCode,
        officialEmail: input.officialEmail,
        contactNumber: input.contactNumber,
        anoName: input.anoName,
        status: UnitStatus.PENDING,
        publicPortalEnabled: false,
      },
    });

    const adminUser = await tx.user.create({
      data: {
        unitId: unit.id,
        roleId: adminRole.id,
        email: input.adminEmail,
        passwordHash,
        fullName: input.adminFullName,
        phone: input.adminPhone ?? null,
        isActive: true,
      },
    });

    let documentFileId: string | null = null;
    if (input.verificationDocument && docBuffer) {
      const stored = await saveUnitFile({
        unitId: unit.id,
        originalName: input.verificationDocument.fileName,
        mimeType: input.verificationDocument.mimeType,
        buffer: docBuffer,
        folder: 'verification',
        allowedMimes: ALLOWED_MIME_TYPES,
      });

      const fileMeta = await tx.fileMetadata.create({
        data: {
          unitId: unit.id,
          storageProvider: stored.storageProvider,
          objectKey: stored.objectKey,
          originalName: stored.originalName,
          mimeType: stored.mimeType,
          sizeBytes: stored.sizeBytes,
          uploadedByUserId: adminUser.id,
          isPublic: false,
        },
      });
      documentFileId = fileMeta.id;
    }

    const verification = await tx.unitVerification.create({
      data: {
        unitId: unit.id,
        submittedByName: input.adminFullName,
        submittedByEmail: input.adminEmail,
        documentFileId,
        status: VerificationStatus.PENDING,
      },
    });

    if (selectedPlan) {
      await tx.subscription.create({
        data: {
          unitId: unit.id,
          planId: selectedPlan.id,
          status: SubscriptionStatus.TRIAL,
          trialEndsAt: trialEnd,
          currentPeriodStart: now,
          currentPeriodEnd: trialEnd,
        },
      });
    }

    await tx.unitWebsite.create({
      data: {
        unitId: unit.id,
        status: WebsiteStatus.DRAFT,
        siteTitle: unit.name,
        anoProfileName: unit.anoName,
        publicEmail: unit.officialEmail,
        publicPhone: unit.contactNumber,
        publicAddress: `${unit.address}, ${unit.city}, ${unit.state} - ${unit.pinCode}`,
        navigationConfig: DEFAULT_WEBSITE_NAV.map((n) => ({ ...n })),
      },
    });

    return {
      unitId: unit.id,
      unitName: unit.name,
      slug: unit.slug,
      status: unit.status,
      verificationId: verification.id,
      adminEmail: adminUser.email,
    };
  });
}
