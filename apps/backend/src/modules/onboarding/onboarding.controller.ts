import { NextFunction, Request, Response } from 'express';
import { recordAuditLog } from '../../utils/audit';
import { unitRegisterSchema } from './onboarding.schema';
import { registerPublicUnit } from './onboarding.service';

export async function postRegisterUnit(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const parsed = unitRegisterSchema.parse(req.body);
    const result = await registerPublicUnit(parsed);

    await recordAuditLog({
      unitId: result.unitId,
      action: 'UNIT_REGISTRATION_SUBMITTED',
      entityType: 'Unit',
      entityId: result.unitId,
      metadata: {
        slug: result.slug,
        adminEmail: result.adminEmail,
      },
      req,
    });

    res.status(201).json({
      success: true,
      data: {
        ...result,
        message: 'Unit registration submitted. You can sign in once verified by Platform Super Admin.',
      },
    });
  } catch (err) {
    next(err);
  }
}
