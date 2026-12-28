import {
  AttendanceStatus,
  CadetStatus,
  EnrollmentStatus,
  NccWing,
  Prisma,
  SubscriptionStatus,
} from '@prisma/client';
import { prisma } from '../../config/prisma';
import { AppError } from '../../middleware/errorHandler';
import { AuthContext } from '../../types/express';
import { getAssignedBatchIds, verifyUnitBatchAccess } from '../../utils/tenantScope';
import {
  decodeBase64Payload,
  deleteUnitStoredFile,
  IMAGE_MIME_TYPES,
  readUnitFile,
  saveUnitFile,
} from '../../utils/storage';

interface PassportPhotoInput {
  fileName: string;
  mimeType: string;
  contentBase64: string;
}

function buildUnitEnrollmentFilter(
  unitId: string,
  assignedBatchIds: string[] | null,
  batchId?: string,
): Prisma.CadetEnrollmentWhereInput {
  if (batchId && assignedBatchIds && !assignedBatchIds.includes(batchId)) {
    throw new AppError('You are not assigned to access this batch', 403, 'FORBIDDEN_BATCH_SCOPE');
  }

  return {
    unitId,
    ...(batchId
      ? { batchId }
      : assignedBatchIds
        ? { batchId: { in: assignedBatchIds } }
        : {}),
  };
}

async function findUnitCadetOrThrow(unitId: string, cadetId: string, auth: AuthContext) {
  const assignedBatchIds = getAssignedBatchIds(auth);

  const cadet = await prisma.cadet.findFirst({
    where: {
      id: cadetId,
      deletedAt: null,
      enrollments: {
        some: {
          unitId,
        },
      },
    },
    include: {
      enrollments: {
        where: { unitId },
        include: {
          batch: { select: { id: true, name: true, academicYear: true, division: true } },
        },
        orderBy: [{ status: 'asc' }, { createdAt: 'desc' }],
      },
    },
  });

  if (!cadet) {
    throw new AppError('Cadet not found in your unit', 404, 'CADET_NOT_FOUND');
  }

  if (assignedBatchIds) {
    const hasScopedEnrollment = cadet.enrollments.some(
      (e) => e.batchId && assignedBatchIds.includes(e.batchId),
    );
    if (!hasScopedEnrollment) {
      throw new AppError(
        'You are not assigned to access this cadet’s batch',
        403,
        'FORBIDDEN_BATCH_SCOPE',
      );
    }
  }

  return cadet;
}

export async function listUnitCadets(
  unitId: string,
  auth: AuthContext,
  query: {
    search?: string;
    status?: CadetStatus;
    wing?: NccWing;
    batchId?: string;
    page: number;
    pageSize: number;
  },
) {
  const assignedBatchIds = getAssignedBatchIds(auth);
  const enrollmentFilter = buildUnitEnrollmentFilter(unitId, assignedBatchIds, query.batchId);

  const where: Prisma.CadetWhereInput = {
    deletedAt: null,
    enrollments: {
      some: enrollmentFilter,
    },
    ...(query.status ? { status: query.status } : {}),
    ...(query.wing ? { wing: query.wing } : {}),
    ...(query.search
      ? {
          OR: [
            { fullName: { contains: query.search, mode: 'insensitive' } },
            { registrationNumber: { contains: query.search, mode: 'insensitive' } },
            { rank: { contains: query.search, mode: 'insensitive' } },
          ],
        }
      : {}),
  };

  const skip = (query.page - 1) * query.pageSize;

  const [total, cadets] = await Promise.all([
    prisma.cadet.count({ where }),
    prisma.cadet.findMany({
      where,
      include: {
        enrollments: {
          where: { unitId },
          include: {
            batch: { select: { id: true, name: true, academicYear: true } },
          },
          orderBy: [{ status: 'asc' }, { createdAt: 'desc' }],
          take: 1,
        },
      },
      orderBy: [{ status: 'asc' }, { fullName: 'asc' }],
      skip,
      take: query.pageSize,
    }),
  ]);

  const cadetIds = cadets.map((c) => c.id);
  const attendanceGroups =
    cadetIds.length > 0
      ? await prisma.attendanceRecord.groupBy({
          by: ['cadetId', 'status'],
          where: {
            unitId,
            cadetId: { in: cadetIds },
          },
          _count: { _all: true },
        })
      : [];

  const attendanceMap = new Map<string, { present: number; total: number }>();
  for (const row of attendanceGroups) {
    const entry = attendanceMap.get(row.cadetId) ?? { present: 0, total: 0 };
    entry.total += row._count._all;
    if (row.status === AttendanceStatus.PRESENT) {
      entry.present += row._count._all;
    }
    attendanceMap.set(row.cadetId, entry);
  }

  return {
    items: cadets.map((cadet) => {
      const latestEnrollment = cadet.enrollments[0] ?? null;
      const att = attendanceMap.get(cadet.id) ?? { present: 0, total: 0 };
      const attendancePct = att.total > 0 ? Math.round((att.present / att.total) * 100) : null;

      return {
        id: cadet.id,
        registrationNumber: cadet.registrationNumber,
        fullName: cadet.fullName,
        wing: cadet.wing,
        division: cadet.division,
        rank: cadet.rank,
        status: cadet.status,
        gender: cadet.gender,
        email: cadet.email,
        contactNumber: cadet.contactNumber,
        bloodGroup: cadet.bloodGroup,
        dateOfBirth: cadet.dateOfBirth,
        address: cadet.address,
        collegeName: cadet.collegeName,
        photoFileId: cadet.photoFileId,
        guardianName: cadet.guardianName,
        guardianContact: cadet.guardianContact,
        educationDetails: cadet.educationDetails,
        remarks: cadet.remarks,
        createdAt: cadet.createdAt,
        updatedAt: cadet.updatedAt,
        enrollment: latestEnrollment
          ? {
              id: latestEnrollment.id,
              status: latestEnrollment.status,
              enrollmentDate: latestEnrollment.enrollmentDate,
              batchId: latestEnrollment.batch?.id ?? null,
              batchName: latestEnrollment.batch?.name ?? null,
              academicYear: latestEnrollment.batch?.academicYear ?? null,
            }
          : null,
        attendanceSummary: {
          attendedCount: att.present,
          totalSessions: att.total,
          attendancePct,
        },
      };
    }),
    total,
    page: query.page,
    pageSize: query.pageSize,
    totalPages: Math.max(1, Math.ceil(total / query.pageSize)),
  };
}

export async function getUnitCadetDetail(unitId: string, cadetId: string, auth: AuthContext) {
  const cadet = await findUnitCadetOrThrow(unitId, cadetId, auth);

  const [recentAttendance, counts] = await Promise.all([
    prisma.attendanceRecord.findMany({
      where: { unitId, cadetId: cadet.id },
      include: {
        paradeSession: {
          select: { id: true, title: true, sessionDate: true, venue: true },
        },
      },
      orderBy: { paradeSession: { sessionDate: 'desc' } },
      take: 10,
    }),
    prisma.cadet.findUnique({
      where: { id: cadet.id },
      select: {
        _count: {
          select: {
            campParticipants: { where: { unitId } },
            certificates: { where: { unitId } },
            achievements: { where: { unitId } },
          },
        },
      },
    }),
  ]);

  return {
    id: cadet.id,
    registrationNumber: cadet.registrationNumber,
    fullName: cadet.fullName,
    dateOfBirth: cadet.dateOfBirth,
    gender: cadet.gender,
    email: cadet.email,
    contactNumber: cadet.contactNumber,
    address: cadet.address,
    collegeName: cadet.collegeName,
    photoFileId: cadet.photoFileId,
    guardianName: cadet.guardianName,
    guardianContact: cadet.guardianContact,
    educationDetails: cadet.educationDetails,
    bloodGroup: cadet.bloodGroup,
    wing: cadet.wing,
    division: cadet.division,
    rank: cadet.rank,
    status: cadet.status,
    remarks: cadet.remarks,
    createdAt: cadet.createdAt,
    updatedAt: cadet.updatedAt,
    enrollments: cadet.enrollments.map((e) => ({
      id: e.id,
      status: e.status,
      enrollmentDate: e.enrollmentDate,
      endDate: e.endDate,
      transferReason: e.transferReason,
      batch: e.batch,
    })),
    recentAttendance: recentAttendance.map((r) => ({
      id: r.id,
      status: r.status,
      remarks: r.remarks,
      paradeSession: r.paradeSession,
    })),
    counts: counts?._count ?? { campParticipants: 0, certificates: 0, achievements: 0 },
  };
}

export async function createUnitCadet(
  unitId: string,
  auth: AuthContext,
  input: {
    registrationNumber: string;
    fullName: string;
    wing: NccWing;
    division?: string;
    rank: string;
    batchId?: string | null;
    dateOfBirth?: Date | null;
    gender?: string;
    email?: string;
    contactNumber?: string;
    address?: string;
    collegeName?: string;
    guardianName?: string;
    guardianContact?: string;
    educationDetails?: string;
    bloodGroup?: string;
    remarks?: string;
    passportPhoto?: PassportPhotoInput | null;
  },
) {
  const assignedBatchIds = getAssignedBatchIds(auth);
  if (assignedBatchIds && !input.batchId) {
    throw new AppError(
      'Batch-scoped operators must assign the cadet to an authorized batch',
      403,
      'FORBIDDEN_BATCH_SCOPE',
    );
  }

  if (input.batchId) {
    await verifyUnitBatchAccess(unitId, input.batchId, auth);
  }

  const activeSub = await prisma.subscription.findFirst({
    where: {
      unitId,
      status: { in: [SubscriptionStatus.ACTIVE, SubscriptionStatus.TRIAL] },
    },
    include: { plan: true },
    orderBy: { createdAt: 'desc' },
  });

  if (activeSub) {
    const activeCadetCount = await prisma.cadetEnrollment.count({
      where: {
        unitId,
        status: EnrollmentStatus.ACTIVE,
        cadet: { deletedAt: null },
      },
    });
    if (activeCadetCount >= activeSub.plan.maxCadets) {
      throw new AppError(
        `Current plan allows a maximum of ${activeSub.plan.maxCadets} active cadets`,
        403,
        'PLAN_LIMIT_REACHED',
      );
    }
  }

  const existingReg = await prisma.cadet.findUnique({
    where: { registrationNumber: input.registrationNumber },
    select: { id: true },
  });

  if (existingReg) {
    throw new AppError(
      'A cadet with this registration number already exists',
      409,
      'REGISTRATION_CONFLICT',
    );
  }

  let storedPhoto: Awaited<ReturnType<typeof saveUnitFile>> | null = null;
  if (input.passportPhoto) {
    const buffer = decodeBase64Payload(input.passportPhoto.contentBase64);
    storedPhoto = await saveUnitFile({
      unitId,
      originalName: input.passportPhoto.fileName,
      mimeType: input.passportPhoto.mimeType,
      buffer,
      folder: 'cadets',
      allowedMimes: IMAGE_MIME_TYPES,
    });
  }

  try {
    return await prisma.$transaction(async (tx) => {
      let photoFileId: string | null = null;
      if (storedPhoto) {
        const createdFile = await tx.fileMetadata.create({
          data: {
            unitId,
            storageProvider: storedPhoto.storageProvider,
            objectKey: storedPhoto.objectKey,
            originalName: storedPhoto.originalName,
            mimeType: storedPhoto.mimeType,
            sizeBytes: storedPhoto.sizeBytes,
            uploadedByUserId: auth.userId,
            isPublic: false,
          },
        });
        photoFileId = createdFile.id;
      }

      const cadet = await tx.cadet.create({
        data: {
          registrationNumber: input.registrationNumber,
          fullName: input.fullName,
          wing: input.wing,
          division: input.division ?? null,
          rank: input.rank,
          status: CadetStatus.ACTIVE,
          dateOfBirth: input.dateOfBirth ?? null,
          gender: input.gender ?? null,
          email: input.email ?? null,
          contactNumber: input.contactNumber ?? null,
          address: input.address ?? null,
          collegeName: input.collegeName ?? null,
          photoFileId,
          guardianName: input.guardianName ?? null,
          guardianContact: input.guardianContact ?? null,
          educationDetails: input.educationDetails ?? null,
          bloodGroup: input.bloodGroup ?? null,
          remarks: input.remarks ?? null,
        },
      });

      const enrollment = await tx.cadetEnrollment.create({
        data: {
          unitId,
          cadetId: cadet.id,
          batchId: input.batchId ?? null,
          status: EnrollmentStatus.ACTIVE,
        },
        include: {
          batch: { select: { id: true, name: true, academicYear: true } },
        },
      });

      return {
        ...cadet,
        enrollment: {
          id: enrollment.id,
          status: enrollment.status,
          enrollmentDate: enrollment.enrollmentDate,
          batchId: enrollment.batch?.id ?? null,
          batchName: enrollment.batch?.name ?? null,
          academicYear: enrollment.batch?.academicYear ?? null,
        },
      };
    });
  } catch (err) {
    if (storedPhoto) {
      await deleteUnitStoredFile(storedPhoto.objectKey, storedPhoto.storageProvider);
    }
    throw err;
  }
}

function mapCadetStatusToEnrollmentStatus(status: CadetStatus): EnrollmentStatus {
  if (status === CadetStatus.ALUMNI) return EnrollmentStatus.COMPLETED;
  if (status === CadetStatus.TRANSFERRED) return EnrollmentStatus.TRANSFERRED;
  if (status === CadetStatus.INACTIVE) return EnrollmentStatus.DROPPED;
  return EnrollmentStatus.ACTIVE;
}

export async function updateUnitCadet(
  unitId: string,
  cadetId: string,
  auth: AuthContext,
  input: {
    fullName?: string;
    wing?: NccWing;
    division?: string | null;
    rank?: string;
    status?: CadetStatus;
    batchId?: string | null;
    dateOfBirth?: Date | null;
    gender?: string | null;
    email?: string | null;
    contactNumber?: string | null;
    address?: string | null;
    collegeName?: string | null;
    guardianName?: string | null;
    guardianContact?: string | null;
    educationDetails?: string | null;
    bloodGroup?: string | null;
    remarks?: string | null;
    passportPhoto?: PassportPhotoInput | null;
    removePhoto?: boolean;
  },
) {
  const existing = await findUnitCadetOrThrow(unitId, cadetId, auth);

  if (input.batchId !== undefined && input.batchId !== null) {
    await verifyUnitBatchAccess(unitId, input.batchId, auth);
  }

  let storedPhoto: Awaited<ReturnType<typeof saveUnitFile>> | null = null;
  if (input.passportPhoto) {
    const buffer = decodeBase64Payload(input.passportPhoto.contentBase64);
    storedPhoto = await saveUnitFile({
      unitId,
      originalName: input.passportPhoto.fileName,
      mimeType: input.passportPhoto.mimeType,
      buffer,
      folder: 'cadets',
      allowedMimes: IMAGE_MIME_TYPES,
    });
  }

  let oldFileToDelete: { id: string; objectKey: string; storageProvider: 'LOCAL' | 'S3' } | null = null;
  if ((storedPhoto || input.removePhoto) && existing.photoFileId) {
    oldFileToDelete = await prisma.fileMetadata.findFirst({
      where: { id: existing.photoFileId, unitId },
      select: { id: true, objectKey: true, storageProvider: true },
    });
  }

  try {
    const updated = await prisma.$transaction(async (tx) => {
      let nextPhotoFileId: string | null | undefined;
      if (storedPhoto) {
        const createdFile = await tx.fileMetadata.create({
          data: {
            unitId,
            storageProvider: storedPhoto.storageProvider,
            objectKey: storedPhoto.objectKey,
            originalName: storedPhoto.originalName,
            mimeType: storedPhoto.mimeType,
            sizeBytes: storedPhoto.sizeBytes,
            uploadedByUserId: auth.userId,
            isPublic: false,
          },
        });
        nextPhotoFileId = createdFile.id;
      } else if (input.removePhoto) {
        nextPhotoFileId = null;
      }

      const updatedCadet = await tx.cadet.update({
        where: { id: cadetId },
        data: {
          ...(input.fullName !== undefined ? { fullName: input.fullName } : {}),
          ...(input.wing !== undefined ? { wing: input.wing } : {}),
          ...(input.division !== undefined ? { division: input.division } : {}),
          ...(input.rank !== undefined ? { rank: input.rank } : {}),
          ...(input.status !== undefined ? { status: input.status } : {}),
          ...(input.dateOfBirth !== undefined ? { dateOfBirth: input.dateOfBirth } : {}),
          ...(input.gender !== undefined ? { gender: input.gender } : {}),
          ...(input.email !== undefined ? { email: input.email } : {}),
          ...(input.contactNumber !== undefined ? { contactNumber: input.contactNumber } : {}),
          ...(input.address !== undefined ? { address: input.address } : {}),
          ...(input.collegeName !== undefined ? { collegeName: input.collegeName } : {}),
          ...(nextPhotoFileId !== undefined ? { photoFileId: nextPhotoFileId } : {}),
          ...(input.guardianName !== undefined ? { guardianName: input.guardianName } : {}),
          ...(input.guardianContact !== undefined ? { guardianContact: input.guardianContact } : {}),
          ...(input.educationDetails !== undefined ? { educationDetails: input.educationDetails } : {}),
          ...(input.bloodGroup !== undefined ? { bloodGroup: input.bloodGroup } : {}),
          ...(input.remarks !== undefined ? { remarks: input.remarks } : {}),
        },
      });

      if (oldFileToDelete) {
        await tx.fileMetadata.delete({ where: { id: oldFileToDelete.id } }).catch(() => undefined);
      }

      const activeEnrollment = existing.enrollments.find((e) => e.status === EnrollmentStatus.ACTIVE);
      const nextStatus = input.status ?? existing.status;

      if (input.status !== undefined && nextStatus !== CadetStatus.ACTIVE && activeEnrollment) {
        await tx.cadetEnrollment.update({
          where: { id: activeEnrollment.id },
          data: {
            status: mapCadetStatusToEnrollmentStatus(nextStatus),
            endDate: new Date(),
          },
        });
      } else if (input.batchId !== undefined) {
        const targetBatchId = input.batchId;
        if (activeEnrollment && activeEnrollment.batchId !== targetBatchId) {
          await tx.cadetEnrollment.update({
            where: { id: activeEnrollment.id },
            data: {
              status: EnrollmentStatus.TRANSFERRED,
              endDate: new Date(),
              transferReason: 'Batch transfer updated by unit staff',
            },
          });
          await tx.cadetEnrollment.create({
            data: {
              unitId,
              cadetId,
              batchId: targetBatchId,
              status: EnrollmentStatus.ACTIVE,
            },
          });
        } else if (!activeEnrollment && nextStatus === CadetStatus.ACTIVE) {
          await tx.cadetEnrollment.create({
            data: {
              unitId,
              cadetId,
              batchId: targetBatchId,
              status: EnrollmentStatus.ACTIVE,
            },
          });
        }
      }

      return updatedCadet;
    });

    if (oldFileToDelete) {
      await deleteUnitStoredFile(oldFileToDelete.objectKey, oldFileToDelete.storageProvider);
    }

    return updated;
  } catch (err) {
    if (storedPhoto) {
      await deleteUnitStoredFile(storedPhoto.objectKey, storedPhoto.storageProvider);
    }
    throw err;
  }
}

export async function getUnitCadetPhoto(unitId: string, cadetId: string, auth: AuthContext) {
  const cadet = await findUnitCadetOrThrow(unitId, cadetId, auth);
  if (!cadet.photoFileId) {
    throw new AppError('Cadet passport photo not found', 404, 'PHOTO_NOT_FOUND');
  }

  const fileMeta = await prisma.fileMetadata.findFirst({
    where: { id: cadet.photoFileId, unitId },
  });

  if (!fileMeta) {
    throw new AppError('Cadet passport photo not found', 404, 'PHOTO_NOT_FOUND');
  }

  const buffer = await readUnitFile(fileMeta.objectKey, fileMeta.storageProvider);
  return {
    buffer,
    mimeType: fileMeta.mimeType,
    originalName: fileMeta.originalName,
  };
}

export async function deleteUnitCadet(unitId: string, cadetId: string, auth: AuthContext) {
  await findUnitCadetOrThrow(unitId, cadetId, auth);

  await prisma.$transaction([
    prisma.cadet.update({
      where: { id: cadetId },
      data: {
        status: CadetStatus.INACTIVE,
        deletedAt: new Date(),
      },
    }),
    prisma.cadetEnrollment.updateMany({
      where: {
        unitId,
        cadetId,
        status: EnrollmentStatus.ACTIVE,
      },
      data: {
        status: EnrollmentStatus.DROPPED,
        endDate: new Date(),
      },
    }),
  ]);
}
