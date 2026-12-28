import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { StorageProvider } from '@prisma/client';
import { env } from '../config/env';
import { prisma } from '../config/prisma';
import {
  buildS3Url,
  deleteS3Object,
  getS3Config,
  getS3Object,
  putS3Object,
} from '../utils/s3Client';

async function resolveExistingLocalFile(objectKey: string): Promise<string | null> {
  const candidates = [
    path.resolve(process.cwd(), env.LOCAL_UPLOAD_DIR, objectKey),
    path.resolve(process.cwd(), 'apps/backend', env.LOCAL_UPLOAD_DIR, objectKey),
  ];

  for (const candidate of candidates) {
    try {
      await fs.access(candidate);
      return candidate;
    } catch {
      // Try next base path
    }
  }
  return null;
}

async function verifyS3Connection(): Promise<void> {
  const config = getS3Config();
  const key = `_healthcheck/s3-verify-${Date.now()}-${crypto.randomUUID().slice(0, 8)}.txt`;
  const payload = Buffer.from(`ncc-saas-s3-verify:${new Date().toISOString()}`, 'utf8');
  const sampleUrl = buildS3Url(config, key);

  console.log('S3 Configuration:');
  console.log(`  Bucket:          ${config.bucket}`);
  console.log(`  Region:          ${config.region}`);
  console.log(`  Custom Endpoint: ${config.endpoint ?? '(AWS default)'}`);
  console.log(`  Path Style:      ${config.forcePathStyle}`);
  console.log(`  Target URL:      ${sampleUrl.origin}/...`);

  await putS3Object({
    objectKey: key,
    body: payload,
    contentType: 'text/plain',
    config,
  });
  console.log('  [OK] PUT object succeeded');

  const downloaded = await getS3Object(key, config);
  if (!downloaded.equals(payload)) {
    throw new Error('Downloaded S3 verification payload did not match uploaded bytes.');
  }
  console.log('  [OK] GET object succeeded and content matched');

  await deleteS3Object(key, config);
  console.log('  [OK] DELETE object succeeded');
  console.log('S3 verification passed!');
}

async function migrateLocalFilesToS3(): Promise<void> {
  const config = getS3Config();
  const localRecords = await prisma.fileMetadata.findMany({
    where: { storageProvider: StorageProvider.LOCAL },
    orderBy: { createdAt: 'asc' },
  });

  console.log(`Found ${localRecords.length} LOCAL file record(s) in database.`);
  if (localRecords.length === 0) {
    return;
  }

  let migrated = 0;
  let missingOnDisk = 0;
  let failed = 0;

  for (const record of localRecords) {
    const filePath = await resolveExistingLocalFile(record.objectKey);
    if (!filePath) {
      missingOnDisk += 1;
      console.warn(`  [MISSING] ${record.objectKey} (id=${record.id})`);
      continue;
    }

    try {
      const buffer = await fs.readFile(filePath);
      await putS3Object({
        objectKey: record.objectKey,
        body: buffer,
        contentType: record.mimeType || 'application/octet-stream',
        config,
      });

      await prisma.fileMetadata.update({
        where: { id: record.id },
        data: { storageProvider: StorageProvider.S3 },
      });

      migrated += 1;
    } catch (error) {
      failed += 1;
      const message = error instanceof Error ? error.message : String(error);
      console.error(`  [FAILED] ${record.objectKey}: ${message}`);
    }
  }

  console.log(
    `S3 migration finished: migrated=${migrated}, missingOnDisk=${missingOnDisk}, failed=${failed}`,
  );
  if (failed > 0) {
    process.exitCode = 1;
  }
}

async function main(): Promise<void> {
  const command = process.argv[2] ?? 'verify';
  if (command === 'verify') {
    await verifyS3Connection();
    return;
  }
  if (command === 'migrate') {
    await migrateLocalFilesToS3();
    return;
  }

  console.error(`Unknown subcommand "${command}". Use "verify" or "migrate".`);
  process.exitCode = 1;
}

main()
  .catch((error) => {
    const message = error instanceof Error ? error.message : String(error);
    console.error(`Error: ${message}`);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
