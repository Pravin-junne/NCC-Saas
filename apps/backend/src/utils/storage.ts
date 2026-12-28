import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { StorageProvider, SubscriptionStatus } from '@prisma/client';
import { env } from '../config/env';
import { prisma } from '../config/prisma';
import { AppError } from '../middleware/errorHandler';
import { deleteS3Object, getS3Object, putS3Object } from './s3Client';

export const MAX_UPLOAD_BYTES = 5 * 1024 * 1024; // 5 MB

export const IMAGE_MIME_TYPES = new Set([
  'image/png',
  'image/jpeg',
  'image/webp',
  'image/x-icon',
  'image/vnd.microsoft.icon',
]);

export const DOCUMENT_MIME_TYPES = new Set([
  'application/pdf',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.ms-powerpoint',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  'text/plain',
]);

export const ALLOWED_MIME_TYPES = new Set([
  ...IMAGE_MIME_TYPES,
  ...DOCUMENT_MIME_TYPES,
]);

export type StorageFolder =
  | 'library'
  | 'gallery'
  | 'branding'
  | 'cadets'
  | 'events'
  | 'notices'
  | 'achievements'
  | 'verification';

function sanitizeFilename(name: string): string {
  const base = path.basename(name).replace(/[^a-zA-Z0-9._-]/g, '_');
  return base.slice(0, 120) || 'document';
}

function resolveLocalPath(objectKey: string): string {
  const rootDir = path.resolve(process.cwd(), env.LOCAL_UPLOAD_DIR);
  const target = path.resolve(rootDir, objectKey);
  if (!target.startsWith(rootDir + path.sep)) {
    throw new AppError('Invalid storage object path', 400, 'INVALID_STORAGE_PATH');
  }
  return target;
}

export async function enforceUnitStorageQuota(unitId: string, incomingBytes: number): Promise<void> {
  if (incomingBytes <= 0 || incomingBytes > MAX_UPLOAD_BYTES) {
    throw new AppError(
      'File size must be between 1 byte and 5 MB',
      400,
      'INVALID_FILE_SIZE',
    );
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
    const usage = await prisma.fileMetadata.aggregate({
      where: { unitId },
      _sum: { sizeBytes: true },
    });
    const usedBytes = usage._sum.sizeBytes ?? 0;
    const quotaBytes = activeSub.plan.storageQuotaMb * 1024 * 1024;
    if (usedBytes + incomingBytes > quotaBytes) {
      throw new AppError(
        `Unit storage quota (${activeSub.plan.storageQuotaMb} MB) exceeded`,
        403,
        'STORAGE_QUOTA_EXCEEDED',
      );
    }
  }
}

export async function saveUnitFile(input: {
  unitId: string;
  originalName: string;
  mimeType: string;
  buffer: Buffer;
  folder?: StorageFolder;
  allowedMimes?: Set<string>;
}): Promise<{
  storageProvider: StorageProvider;
  objectKey: string;
  originalName: string;
  mimeType: string;
  sizeBytes: number;
}> {
  const allowed = input.allowedMimes ?? ALLOWED_MIME_TYPES;
  if (!allowed.has(input.mimeType)) {
    throw new AppError(
      'Unsupported file type for this upload.',
      400,
      'UNSUPPORTED_FILE_TYPE',
    );
  }

  await enforceUnitStorageQuota(input.unitId, input.buffer.byteLength);

  const safeName = sanitizeFilename(input.originalName);
  const folder = input.folder ?? 'library';
  const uniqueId = crypto.randomUUID();
  const objectKey = `units/${input.unitId}/${folder}/${uniqueId}-${safeName}`;

  if (env.STORAGE_DRIVER === 's3') {
    await putS3Object({
      objectKey,
      body: input.buffer,
      contentType: input.mimeType,
    });
  } else {
    const diskPath = resolveLocalPath(objectKey);
    await fs.mkdir(path.dirname(diskPath), { recursive: true });
    await fs.writeFile(diskPath, input.buffer);
  }

  return {
    storageProvider: env.STORAGE_DRIVER === 's3' ? StorageProvider.S3 : StorageProvider.LOCAL,
    objectKey,
    originalName: safeName,
    mimeType: input.mimeType,
    sizeBytes: input.buffer.byteLength,
  };
}

export async function readUnitFile(
  objectKey: string,
  storageProvider?: StorageProvider,
): Promise<Buffer> {
  const provider =
    storageProvider ?? (env.STORAGE_DRIVER === 's3' ? StorageProvider.S3 : StorageProvider.LOCAL);

  if (provider === StorageProvider.S3) {
    return getS3Object(objectKey);
  }

  const diskPath = resolveLocalPath(objectKey);
  try {
    return await fs.readFile(diskPath);
  } catch {
    throw new AppError('Stored file could not be found', 404, 'FILE_NOT_FOUND');
  }
}

export async function deleteUnitStoredFile(
  objectKey: string,
  storageProvider?: StorageProvider,
): Promise<void> {
  const provider =
    storageProvider ?? (env.STORAGE_DRIVER === 's3' ? StorageProvider.S3 : StorageProvider.LOCAL);

  if (provider === StorageProvider.S3) {
    await deleteS3Object(objectKey);
    return;
  }

  const diskPath = resolveLocalPath(objectKey);
  try {
    await fs.unlink(diskPath);
  } catch {
    // Ignore missing file on disk
  }
}

export function decodeBase64Payload(contentBase64: string): Buffer {
  const cleanBase64 = contentBase64.includes(',')
    ? contentBase64.split(',').pop() ?? ''
    : contentBase64;
  return Buffer.from(cleanBase64, 'base64');
}
