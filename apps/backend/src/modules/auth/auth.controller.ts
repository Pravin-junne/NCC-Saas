import { NextFunction, Request, Response } from 'express';
import { env } from '../../config/env';
import { issueCsrfToken } from '../../middleware/csrf';
import { recordAuditLog } from '../../utils/audit';
import { changePasswordSchema, loginSchema } from './auth.schema';
import {
  authenticateCredentials,
  changeOwnPassword,
  toAuthenticatedUserView,
} from './auth.service';

export function getCsrfToken(req: Request, res: Response): void {
  const csrfToken = issueCsrfToken(req, res);
  res.status(200).json({
    success: true,
    data: { csrfToken },
  });
}

export async function login(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const parsed = loginSchema.parse(req.body);
    const userView = await authenticateCredentials(parsed.email, parsed.password);

    await new Promise<void>((resolve, reject) => {
      req.session.regenerate((err) => {
        if (err) {
          reject(err);
          return;
        }
        req.session.userId = userView.id;
        req.session.role = userView.role;
        req.session.unitId = userView.unitId;
        req.session.save((saveErr) => {
          if (saveErr) reject(saveErr);
          else resolve();
        });
      });
    });

    await recordAuditLog({
      unitId: userView.unitId,
      actorUserId: userView.id,
      action: 'AUTH_LOGIN_SUCCESS',
      entityType: 'User',
      entityId: userView.id,
      req,
    });

    const csrfToken = issueCsrfToken(req, res);
    res.status(200).json({
      success: true,
      data: {
        user: userView,
        csrfToken,
      },
    });
  } catch (err) {
    next(err);
  }
}

export async function logout(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const actorUserId = req.session?.userId ?? null;
    const unitId = req.session?.unitId ?? null;

    await new Promise<void>((resolve, reject) => {
      req.session.destroy((err) => {
        if (err) reject(err);
        else resolve();
      });
    });

    res.clearCookie(env.SESSION_COOKIE_NAME);

    if (actorUserId) {
      await recordAuditLog({
        unitId,
        actorUserId,
        action: 'AUTH_LOGOUT',
        entityType: 'User',
        entityId: actorUserId,
        req,
      });
    }

    res.status(200).json({
      success: true,
      data: { message: 'Logged out successfully' },
    });
  } catch (err) {
    next(err);
  }
}

export function getMe(req: Request, res: Response): void {
  res.status(200).json({
    success: true,
    data: {
      user: toAuthenticatedUserView(req.auth!),
    },
  });
}

export async function updateOwnPassword(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const parsed = changePasswordSchema.parse(req.body);
    await changeOwnPassword(req.auth!.userId, parsed.currentPassword, parsed.newPassword);

    await recordAuditLog({
      unitId: req.auth!.unitId,
      actorUserId: req.auth!.userId,
      action: 'AUTH_PASSWORD_CHANGED',
      entityType: 'User',
      entityId: req.auth!.userId,
      req,
    });

    res.status(200).json({
      success: true,
      data: { message: 'Password updated successfully' },
    });
  } catch (err) {
    next(err);
  }
}
