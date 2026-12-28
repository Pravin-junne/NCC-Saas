import { NextFunction, Request, Response } from 'express';
import { recordAuditLog } from '../../utils/audit';
import {
  reviewSlugRequestSchema,
  updatePlatformWebsiteSettingsSchema,
  updateUnitWebsiteStatusSchema,
} from './superAdminWebsites.schema';
import {
  listAllUnitWebsites,
  reviewSlugChangeRequest,
  setUnitWebsiteStatusBySuperAdmin,
  updatePlatformWebsiteSettings,
} from './superAdminWebsites.service';

export async function getSuperAdminWebsites(
  _req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const data = await listAllUnitWebsites();
    res.status(200).json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

export async function patchUnitWebsiteStatus(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const parsed = updateUnitWebsiteStatusSchema.parse(req.body);
    const data = await setUnitWebsiteStatusBySuperAdmin(req.params.unitId, parsed.status);

    await recordAuditLog({
      unitId: req.params.unitId,
      actorUserId: req.auth!.userId,
      action: 'SUPER_ADMIN_WEBSITE_STATUS_UPDATED',
      entityType: 'UnitWebsite',
      entityId: data.id,
      metadata: { status: parsed.status },
      req,
    });

    res.status(200).json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

export async function patchSlugRequestReview(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const parsed = reviewSlugRequestSchema.parse(req.body);
    const data = await reviewSlugChangeRequest(
      req.params.requestId,
      req.auth!.userId,
      parsed.decision,
      parsed.remarks,
    );

    await recordAuditLog({
      unitId: data.unitId,
      actorUserId: req.auth!.userId,
      action: 'SLUG_CHANGE_REVIEWED',
      entityType: 'SlugChangeRequest',
      entityId: data.id,
      metadata: { decision: parsed.decision, requestedSlug: data.requestedSlug },
      req,
    });

    res.status(200).json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

export async function patchGlobalWebsiteSettings(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const parsed = updatePlatformWebsiteSettingsSchema.parse(req.body);
    const data = await updatePlatformWebsiteSettings(parsed);
    res.status(200).json({ success: true, data });
  } catch (err) {
    next(err);
  }
}
