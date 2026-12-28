import { CertificateCategory, CertificateResult, Prisma } from '@prisma/client';
import { prisma } from '../../config/prisma';
import { AppError } from '../../middleware/errorHandler';
import { AuthContext } from '../../types/express';
import { getAssignedBatchIds, verifyUnitCadetAccess } from '../../utils/tenantScope';

export async function listUnitCertificates(
  unitId: string,
  auth: AuthContext,
  query: {
    category?: CertificateCategory;
    customCategory?: string;
    result?: CertificateResult;
    cadetId?: string;
    search?: string;
  },
) {
  const assignedBatchIds = getAssignedBatchIds(auth);

  const where: Prisma.CertificateWhereInput = {
    unitId,
    ...(query.category ? { category: query.category } : {}),
    ...(query.customCategory
      ? { customCategory: { equals: query.customCategory, mode: 'insensitive' } }
      : {}),
    ...(query.result ? { result: query.result } : {}),
    ...(query.cadetId ? { cadetId: query.cadetId } : {}),
    cadet: {
      deletedAt: null,
      ...(assignedBatchIds
        ? {
            enrollments: {
              some: {
                unitId,
                batchId: { in: assignedBatchIds },
              },
            },
          }
        : {}),
    },
    ...(query.search
      ? {
          OR: [
            { examName: { contains: query.search, mode: 'insensitive' } },
            { certificateNumber: { contains: query.search, mode: 'insensitive' } },
            { cadet: { fullName: { contains: query.search, mode: 'insensitive' } } },
            { cadet: { registrationNumber: { contains: query.search, mode: 'insensitive' } } },
          ],
        }
      : {}),
  };

  const certificates = await prisma.certificate.findMany({
    where,
    include: {
      cadet: {
        select: {
          id: true,
          registrationNumber: true,
          fullName: true,
          rank: true,
          wing: true,
        },
      },
    },
    orderBy: [{ examDate: 'desc' }, { createdAt: 'desc' }],
  });

  return certificates;
}

export async function createUnitCertificate(
  unitId: string,
  auth: AuthContext,
  input: {
    cadetId: string;
    category: CertificateCategory;
    customCategory?: string;
    examName: string;
    examDate?: Date | null;
    certificateNumber?: string;
    result: CertificateResult;
    issueDate?: Date | null;
    remarks?: string;
  },
) {
  await verifyUnitCadetAccess(unitId, input.cadetId, auth);

  return prisma.certificate.create({
    data: {
      unitId,
      cadetId: input.cadetId,
      category: input.category,
      customCategory: input.customCategory ?? null,
      examName: input.examName,
      examDate: input.examDate ?? null,
      certificateNumber: input.certificateNumber ?? null,
      result: input.result,
      issueDate: input.issueDate ?? null,
      remarks: input.remarks ?? null,
    },
    include: {
      cadet: {
        select: {
          id: true,
          registrationNumber: true,
          fullName: true,
          rank: true,
          wing: true,
        },
      },
    },
  });
}

export async function updateUnitCertificate(
  unitId: string,
  certificateId: string,
  input: {
    category?: CertificateCategory;
    customCategory?: string | null;
    examName?: string;
    examDate?: Date | null;
    certificateNumber?: string | null;
    result?: CertificateResult;
    issueDate?: Date | null;
    remarks?: string | null;
  },
) {
  const existing = await prisma.certificate.findFirst({
    where: { id: certificateId, unitId },
  });

  if (!existing) {
    throw new AppError('Certificate record not found in your unit', 404, 'CERTIFICATE_NOT_FOUND');
  }

  return prisma.certificate.update({
    where: { id: existing.id },
    data: {
      ...(input.category !== undefined ? { category: input.category } : {}),
      ...(input.customCategory !== undefined ? { customCategory: input.customCategory } : {}),
      ...(input.examName !== undefined ? { examName: input.examName } : {}),
      ...(input.examDate !== undefined ? { examDate: input.examDate } : {}),
      ...(input.certificateNumber !== undefined
        ? { certificateNumber: input.certificateNumber }
        : {}),
      ...(input.result !== undefined ? { result: input.result } : {}),
      ...(input.issueDate !== undefined ? { issueDate: input.issueDate } : {}),
      ...(input.remarks !== undefined ? { remarks: input.remarks } : {}),
    },
    include: {
      cadet: {
        select: {
          id: true,
          registrationNumber: true,
          fullName: true,
          rank: true,
          wing: true,
        },
      },
    },
  });
}

export async function deleteUnitCertificate(unitId: string, certificateId: string) {
  const existing = await prisma.certificate.findFirst({
    where: { id: certificateId, unitId },
  });

  if (!existing) {
    throw new AppError('Certificate record not found in your unit', 404, 'CERTIFICATE_NOT_FOUND');
  }

  await prisma.certificate.delete({ where: { id: existing.id } });
}

const RESERVED_CATEGORY_NAMES = new Set([
  'a certificate',
  'b certificate',
  'c certificate',
  'other',
]);

export async function listUnitCertificateCategories(unitId: string): Promise<string[]> {
  const unit = await prisma.unit.findUnique({
    where: { id: unitId },
    select: { certificateCategories: true },
  });
  return unit?.certificateCategories ?? [];
}

export async function addUnitCertificateCategory(unitId: string, rawName: string): Promise<string[]> {
  const name = rawName.trim();
  if (RESERVED_CATEGORY_NAMES.has(name.toLowerCase())) {
    throw new AppError(
      'Built-in certificate categories cannot be added as custom options',
      400,
      'RESERVED_CATEGORY_NAME',
    );
  }

  const unit = await prisma.unit.findUnique({
    where: { id: unitId },
    select: { certificateCategories: true },
  });
  const current = unit?.certificateCategories ?? [];
  const exists = current.some((c) => c.toLowerCase() === name.toLowerCase());
  if (exists) {
    return current;
  }

  const next = [...current, name];
  await prisma.unit.update({
    where: { id: unitId },
    data: { certificateCategories: next },
  });
  return next;
}

export async function removeUnitCertificateCategory(
  unitId: string,
  rawName: string,
): Promise<string[]> {
  const name = rawName.trim();
  const unit = await prisma.unit.findUnique({
    where: { id: unitId },
    select: { certificateCategories: true },
  });
  const current = unit?.certificateCategories ?? [];
  const next = current.filter((c) => c.toLowerCase() !== name.toLowerCase());
  await prisma.unit.update({
    where: { id: unitId },
    data: { certificateCategories: next },
  });
  return next;
}
