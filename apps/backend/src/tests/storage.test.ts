import { afterEach, describe, expect, it, vi } from 'vitest';
import { StorageProvider } from '@prisma/client';
import { env, parseBooleanEnv } from '../config/env';
import {
  buildS3Url,
  deleteS3Object,
  getS3Object,
  putS3Object,
  signS3Request,
  type S3Config,
} from '../utils/s3Client';
import { deleteUnitStoredFile, readUnitFile } from '../utils/storage';

const testS3Config: S3Config = {
  bucket: 'ncc-unit-assets',
  region: 'ap-south-1',
  accessKeyId: 'AKIAIOSFODNN7EXAMPLE',
  secretAccessKey: 'wJalrXUtnFEMI/K7MDENG/bPxRfiCYEXAMPLEKEY',
  forcePathStyle: false,
};

describe('S3 SigV4 client and storage provider routing', () => {
  const originalFetch = globalThis.fetch;
  const origDriver = env.STORAGE_DRIVER;
  const origBucket = env.AWS_S3_BUCKET;
  const origKey = env.AWS_ACCESS_KEY_ID;
  const origSecret = env.AWS_SECRET_ACCESS_KEY;

  afterEach(() => {
    globalThis.fetch = originalFetch;
    env.STORAGE_DRIVER = origDriver;
    env.AWS_S3_BUCKET = origBucket;
    env.AWS_ACCESS_KEY_ID = origKey;
    env.AWS_SECRET_ACCESS_KEY = origSecret;
    vi.restoreAllMocks();
  });

  it('builds virtual-hosted AWS URLs and custom path-style endpoint URLs cleanly', () => {
    const awsUrl = buildS3Url(testS3Config, 'units/unit-1/gallery/photo (1).png');
    expect(awsUrl.toString()).toBe(
      'https://ncc-unit-assets.s3.ap-south-1.amazonaws.com/units/unit-1/gallery/photo%20%281%29.png',
    );

    const minioUrl = buildS3Url(
      {
        ...testS3Config,
        endpoint: 'http://localhost:9000',
        forcePathStyle: true,
      },
      'units/unit-1/library/handbook.pdf',
    );
    expect(minioUrl.toString()).toBe(
      'http://localhost:9000/ncc-unit-assets/units/unit-1/library/handbook.pdf',
    );
  });

  it('produces deterministic AWS4-HMAC-SHA256 Authorization headers', () => {
    const fixedNow = new Date('2026-12-26T10:00:00.000Z');
    const signed = signS3Request({
      method: 'PUT',
      objectKey: 'units/u1/library/notes.pdf',
      body: Buffer.from('%PDF-1.4\n'),
      contentType: 'application/pdf',
      config: testS3Config,
      now: fixedNow,
    });

    expect(signed.headers['x-amz-date']).toBe('20261226T100000Z');
    expect(signed.headers['content-type']).toBe('application/pdf');
    expect(signed.headers.authorization).toMatch(
      /^AWS4-HMAC-SHA256 Credential=AKIAIOSFODNN7EXAMPLE\/20261226\/ap-south-1\/s3\/aws4_request, SignedHeaders=content-type;host;x-amz-content-sha256;x-amz-date, Signature=[a-f0-9]{64}$/,
    );
  });

  it('executes PUT, GET, and DELETE requests against S3 via fetch', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(new Response(null, { status: 200 }))
      .mockResolvedValueOnce(new Response(Buffer.from('hello-s3-binary'), { status: 200 }))
      .mockResolvedValueOnce(new Response(null, { status: 204 }));
    globalThis.fetch = fetchMock as typeof fetch;

    await putS3Object({
      objectKey: 'units/u1/gallery/a.png',
      body: Buffer.from('hello-s3-binary'),
      contentType: 'image/png',
      config: testS3Config,
    });
    const downloaded = await getS3Object('units/u1/gallery/a.png', testS3Config);
    expect(downloaded.toString('utf8')).toBe('hello-s3-binary');

    await deleteS3Object('units/u1/gallery/a.png', testS3Config);
    expect(fetchMock).toHaveBeenCalledTimes(3);
  });

  it('routes readUnitFile and deleteUnitStoredFile to S3 when provider is S3', async () => {
    env.STORAGE_DRIVER = 's3';
    env.AWS_S3_BUCKET = testS3Config.bucket;
    env.AWS_ACCESS_KEY_ID = testS3Config.accessKeyId;
    env.AWS_SECRET_ACCESS_KEY = testS3Config.secretAccessKey;

    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(new Response(Buffer.from('s3-content'), { status: 200 }))
      .mockResolvedValueOnce(new Response(null, { status: 204 }));
    globalThis.fetch = fetchMock as typeof fetch;

    const data = await readUnitFile('units/u1/notices/n.pdf', StorageProvider.S3);
    expect(data.toString('utf8')).toBe('s3-content');

    await deleteUnitStoredFile('units/u1/notices/n.pdf', StorageProvider.S3);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('parses boolean environment variables safely without coercing "false" to true', () => {
    expect(parseBooleanEnv('false')).toBe(false);
    expect(parseBooleanEnv('0')).toBe(false);
    expect(parseBooleanEnv('')).toBe(false);
    expect(parseBooleanEnv(undefined)).toBe(false);
    expect(parseBooleanEnv('true')).toBe(true);
    expect(parseBooleanEnv('1')).toBe(true);
    expect(parseBooleanEnv(true)).toBe(true);
  });
});
