import crypto from 'node:crypto';
import { NextFunction, Request, Response } from 'express';
import { env } from '../config/env';
import { AppError } from './errorHandler';

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);
const CSRF_EXEMPT_PATHS = new Set([
  '/api/v1/health',
  '/api/v1/payments/webhook',
]);

function signToken(rawToken: string): string {
  const hmac = crypto.createHmac('sha256', env.CSRF_SECRET).update(rawToken).digest('hex');
  return `${rawToken}.${hmac}`;
}

function verifySignedToken(signedToken: string): boolean {
  const parts = signedToken.split('.');
  if (parts.length !== 2) return false;
  const [rawToken, providedSig] = parts;
  if (!rawToken || !providedSig) return false;
  const expectedSig = crypto.createHmac('sha256', env.CSRF_SECRET).update(rawToken).digest('hex');
  const providedBuf = Buffer.from(providedSig, 'utf8');
  const expectedBuf = Buffer.from(expectedSig, 'utf8');
  if (providedBuf.length !== expectedBuf.length) return false;
  return crypto.timingSafeEqual(providedBuf, expectedBuf);
}

export function issueCsrfToken(req: Request, res: Response): string {
  const existingCookie = req.cookies?.['ncc.csrf'];
  if (typeof existingCookie === 'string' && verifySignedToken(existingCookie)) {
    return existingCookie;
  }

  const rawToken = crypto.randomBytes(24).toString('hex');
  const signedToken = signToken(rawToken);

  res.cookie('ncc.csrf', signedToken, {
    httpOnly: false,
    secure: env.COOKIE_SECURE ?? env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    maxAge: env.SESSION_TTL_HOURS * 60 * 60 * 1000,
  });

  return signedToken;
}

export function csrfProtection(req: Request, _res: Response, next: NextFunction): void {
  if (SAFE_METHODS.has(req.method) || CSRF_EXEMPT_PATHS.has(req.path)) {
    next();
    return;
  }

  const cookieToken = req.cookies?.['ncc.csrf'];
  const headerToken = req.get('x-csrf-token');

  if (
    typeof cookieToken !== 'string' ||
    typeof headerToken !== 'string' ||
    !verifySignedToken(cookieToken)
  ) {
    next(new AppError('Invalid or missing CSRF token', 403, 'CSRF_INVALID'));
    return;
  }

  const cookieBuf = Buffer.from(cookieToken, 'utf8');
  const headerBuf = Buffer.from(headerToken, 'utf8');
  if (cookieBuf.length !== headerBuf.length || !crypto.timingSafeEqual(cookieBuf, headerBuf)) {
    next(new AppError('CSRF token mismatch', 403, 'CSRF_MISMATCH'));
    return;
  }

  next();
}
