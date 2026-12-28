import { CertificateCategory, NccWing, Prisma } from '@prisma/client';
import { prisma } from '../../config/prisma';
import { AppError } from '../../middleware/errorHandler';
import { readUnitFile, saveUnitFile } from '../../utils/storage';

export async function listUnitStudyMaterials(
  unitId: string,
  query: {
    category?: string;
    wing?: NccWing;
    certificateLevel?: CertificateCategory;
    search?: string;
  },
) {
  const where: Prisma.StudyMaterialWhereInput = {
    unitId,
    deletedAt: null,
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

  const materials = await prisma.studyMaterial.findMany({
    where,
    include: {
      fileMetadata: {
        select: {
          id: true,
          originalName: true,
          mimeType: true,
          sizeBytes: true,
        },
      },
      uploadedBy: {
        select: { fullName: true },
      },
    },
    orderBy: [{ createdAt: 'desc' }],
  });

  return materials.map((m) => ({
    id: m.id,
    title: m.title,
    description: m.description,
    category: m.category,
    wing: m.wing,
    certificateLevel: m.certificateLevel,
    isPublic: m.isPublic,
    uploadedByName: m.uploadedBy?.fullName ?? null,
    file: m.fileMetadata,
    createdAt: m.createdAt,
  }));
}

export async function createUnitStudyMaterial(
  unitId: string,
  actorUserId: string,
  input: {
    title: string;
    description?: string;
    category: string;
    wing?: NccWing | null;
    certificateLevel?: CertificateCategory | null;
    isPublic: boolean;
    fileName: string;
    mimeType: string;
    contentBase64: string;
  },
) {
  const cleanBase64 = input.contentBase64.includes(',')
    ? input.contentBase64.split(',').pop() ?? ''
    : input.contentBase64;
  const buffer = Buffer.from(cleanBase64, 'base64');

  const stored = await saveUnitFile({
    unitId,
    originalName: input.fileName,
    mimeType: input.mimeType,
    buffer,
  });

  return prisma.$transaction(async (tx) => {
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

    const material = await tx.studyMaterial.create({
      data: {
        unitId,
        title: input.title,
        description: input.description ?? null,
        category: input.category,
        wing: input.wing ?? null,
        certificateLevel: input.certificateLevel ?? null,
        fileMetadataId: fileMeta.id,
        isPublic: input.isPublic,
        uploadedByUserId: actorUserId,
      },
      include: {
        fileMetadata: {
          select: {
            id: true,
            originalName: true,
            mimeType: true,
            sizeBytes: true,
          },
        },
      },
    });

    return {
      id: material.id,
      title: material.title,
      description: material.description,
      category: material.category,
      wing: material.wing,
      certificateLevel: material.certificateLevel,
      isPublic: material.isPublic,
      file: material.fileMetadata,
      createdAt: material.createdAt,
    };
  });
}

export async function updateUnitStudyMaterial(
  unitId: string,
  materialId: string,
  input: {
    title?: string;
    description?: string | null;
    category?: string;
    wing?: NccWing | null;
    certificateLevel?: CertificateCategory | null;
    isPublic?: boolean;
  },
) {
  const existing = await prisma.studyMaterial.findFirst({
    where: { id: materialId, unitId, deletedAt: null },
  });

  if (!existing) {
    throw new AppError('Study material not found in your unit', 404, 'STUDY_MATERIAL_NOT_FOUND');
  }

  return prisma.studyMaterial.update({
    where: { id: existing.id },
    data: {
      ...(input.title !== undefined ? { title: input.title } : {}),
      ...(input.description !== undefined ? { description: input.description } : {}),
      ...(input.category !== undefined ? { category: input.category } : {}),
      ...(input.wing !== undefined ? { wing: input.wing } : {}),
      ...(input.certificateLevel !== undefined
        ? { certificateLevel: input.certificateLevel }
        : {}),
      ...(input.isPublic !== undefined ? { isPublic: input.isPublic } : {}),
    },
  });
}

export async function deleteUnitStudyMaterial(unitId: string, materialId: string) {
  const existing = await prisma.studyMaterial.findFirst({
    where: { id: materialId, unitId, deletedAt: null },
  });

  if (!existing) {
    throw new AppError('Study material not found in your unit', 404, 'STUDY_MATERIAL_NOT_FOUND');
  }

  await prisma.studyMaterial.update({
    where: { id: existing.id },
    data: { deletedAt: new Date() },
  });
}

export async function downloadUnitStudyMaterial(unitId: string, materialId: string) {
  const material = await prisma.studyMaterial.findFirst({
    where: { id: materialId, unitId, deletedAt: null },
    include: {
      fileMetadata: true,
    },
  });

  if (!material) {
    throw new AppError('Study material not found in your unit', 404, 'STUDY_MATERIAL_NOT_FOUND');
  }

  const buffer = await readUnitFile(
    material.fileMetadata.objectKey,
    material.fileMetadata.storageProvider,
  );
  return {
    buffer,
    originalName: material.fileMetadata.originalName,
    mimeType: material.fileMetadata.mimeType,
  };
}
