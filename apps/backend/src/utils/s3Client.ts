import crypto from 'node:crypto';
import { env } from '../config/env';
import { AppError } from '../middleware/errorHandler';

export interface S3Config {
  bucket: string;
  region: string;
  accessKeyId: string;
  secretAccessKey: string;
  endpoint?: string;
  forcePathStyle: boolean;
}

export function getS3Config(): S3Config {
  if (!env.AWS_S3_BUCKET || !env.AWS_ACCESS_KEY_ID || !env.AWS_SECRET_ACCESS_KEY) {
    throw new AppError(
      'S3 storage driver selected, but AWS_S3_BUCKET, AWS_ACCESS_KEY_ID, or AWS_SECRET_ACCESS_KEY is missing',
      500,
      'S3_CONFIG_MISSING',
    );
  }

  return {
    bucket: env.AWS_S3_BUCKET,
    region: env.AWS_REGION,
    accessKeyId: env.AWS_ACCESS_KEY_ID,
    secretAccessKey: env.AWS_SECRET_ACCESS_KEY,
    endpoint: env.AWS_S3_ENDPOINT || undefined,
    forcePathStyle: env.AWS_S3_FORCE_PATH_STYLE,
  };
}

function encodeRfc3986Segment(segment: string): string {
  return encodeURIComponent(segment).replace(
    /[!'()*]/g,
    (ch) => `%${ch.charCodeAt(0).toString(16).toUpperCase()}`,
  );
}

function encodeS3ObjectKey(objectKey: string): string {
  return objectKey
    .replace(/^\/+/, '')
    .split('/')
    .map(encodeRfc3986Segment)
    .join('/');
}

function sha256Hex(payload: Buffer | string): string {
  return crypto.createHash('sha256').update(payload).digest('hex');
}

function hmacSha256(key: Buffer | string, data: string): Buffer {
  return crypto.createHmac('sha256', key).update(data, 'utf8').digest();
}

function deriveSigningKey(secretKey: string, dateStamp: string, region: string): Buffer {
  const kDate = hmacSha256(`AWS4${secretKey}`, dateStamp);
  const kRegion = hmacSha256(kDate, region);
  const kService = hmacSha256(kRegion, 's3');
  return hmacSha256(kService, 'aws4_request');
}

export function buildS3Url(config: S3Config, objectKey: string): URL {
  const encodedKey = encodeS3ObjectKey(objectKey);
  if (config.endpoint) {
    const base = config.endpoint.replace(/\/+$/, '');
    if (config.forcePathStyle) {
      return new URL(`${base}/${encodeRfc3986Segment(config.bucket)}/${encodedKey}`);
    }
    const parsed = new URL(base);
    parsed.hostname = `${config.bucket}.${parsed.hostname}`;
    parsed.pathname = `${parsed.pathname.replace(/\/+$/, '')}/${encodedKey}`;
    return parsed;
  }

  if (config.forcePathStyle) {
    return new URL(
      `https://s3.${config.region}.amazonaws.com/${encodeRfc3986Segment(config.bucket)}/${encodedKey}`,
    );
  }

  return new URL(`https://${config.bucket}.s3.${config.region}.amazonaws.com/${encodedKey}`);
}

export function signS3Request(input: {
  method: 'GET' | 'PUT' | 'DELETE';
  objectKey: string;
  body?: Buffer;
  contentType?: string;
  config: S3Config;
  now?: Date;
}): { url: string; headers: Record<string, string> } {
  const now = input.now ?? new Date();
  const amzDate = now.toISOString().replace(/[:-]|\.\d{3}/g, '');
  const dateStamp = amzDate.slice(0, 8);
  const url = buildS3Url(input.config, input.objectKey);
  const payloadHash = sha256Hex(input.body ?? Buffer.alloc(0));

  const headerEntries: Array<[string, string]> = [
    ['host', url.host],
    ['x-amz-content-sha256', payloadHash],
    ['x-amz-date', amzDate],
  ];

  if (input.contentType) {
    headerEntries.push(['content-type', input.contentType]);
  }

  headerEntries.sort(([a], [b]) => a.localeCompare(b));

  const canonicalHeaders = headerEntries.map(([k, v]) => `${k}:${v.trim()}\n`).join('');
  const signedHeaders = headerEntries.map(([k]) => k).join(';');
  const canonicalRequest = [
    input.method,
    url.pathname,
    '',
    canonicalHeaders,
    signedHeaders,
    payloadHash,
  ].join('\n');

  const credentialScope = `${dateStamp}/${input.config.region}/s3/aws4_request`;
  const stringToSign = [
    'AWS4-HMAC-SHA256',
    amzDate,
    credentialScope,
    sha256Hex(canonicalRequest),
  ].join('\n');

  const signingKey = deriveSigningKey(input.config.secretAccessKey, dateStamp, input.config.region);
  const signature = crypto.createHmac('sha256', signingKey).update(stringToSign, 'utf8').digest('hex');

  const headers: Record<string, string> = {};
  for (const [k, v] of headerEntries) {
    if (k !== 'host') {
      headers[k] = v;
    }
  }
  headers.authorization = `AWS4-HMAC-SHA256 Credential=${input.config.accessKeyId}/${credentialScope}, SignedHeaders=${signedHeaders}, Signature=${signature}`;

  return {
    url: url.toString(),
    headers,
  };
}

async function extractS3ErrorDetail(response: Response): Promise<string> {
  try {
    const text = await response.text();
    const code = text.match(/<Code>([^<]+)<\/Code>/)?.[1];
    const message = text.match(/<Message>([^<]+)<\/Message>/)?.[1];
    const region = text.match(/<Region>([^<]+)<\/Region>/)?.[1];
    const parts = [code, message, region ? `bucketRegion=${region}` : undefined].filter(Boolean);
    return parts.length > 0 ? `: ${parts.join(' - ')}` : '';
  } catch {
    return '';
  }
}

export async function putS3Object(input: {
  objectKey: string;
  body: Buffer;
  contentType: string;
  config?: S3Config;
}): Promise<void> {
  const config = input.config ?? getS3Config();
  const signed = signS3Request({
    method: 'PUT',
    objectKey: input.objectKey,
    body: input.body,
    contentType: input.contentType,
    config,
  });

  const response = await fetch(signed.url, {
    method: 'PUT',
    headers: signed.headers,
    body: input.body,
  });

  if (!response.ok) {
    const detail = await extractS3ErrorDetail(response);
    throw new AppError(`S3 upload failed with HTTP ${response.status}${detail}`, 502, 'S3_UPLOAD_FAILED');
  }
}

export async function getS3Object(objectKey: string, config?: S3Config): Promise<Buffer> {
  const resolved = config ?? getS3Config();
  const signed = signS3Request({
    method: 'GET',
    objectKey,
    config: resolved,
  });

  const response = await fetch(signed.url, {
    method: 'GET',
    headers: signed.headers,
  });

  if (response.status === 404) {
    throw new AppError('Stored file could not be found in S3', 404, 'FILE_NOT_FOUND');
  }
  if (!response.ok) {
    const detail = await extractS3ErrorDetail(response);
    throw new AppError(`S3 download failed with HTTP ${response.status}${detail}`, 502, 'S3_DOWNLOAD_FAILED');
  }

  return Buffer.from(await response.arrayBuffer());
}

export async function deleteS3Object(objectKey: string, config?: S3Config): Promise<void> {
  const resolved = config ?? getS3Config();
  const signed = signS3Request({
    method: 'DELETE',
    objectKey,
    config: resolved,
  });

  const response = await fetch(signed.url, {
    method: 'DELETE',
    headers: signed.headers,
  });

  if (!response.ok && response.status !== 404) {
    const detail = await extractS3ErrorDetail(response);
    throw new AppError(`S3 delete failed with HTTP ${response.status}${detail}`, 502, 'S3_DELETE_FAILED');
  }
}
