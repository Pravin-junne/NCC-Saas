import { NextFunction, Request, Response } from 'express';
import { recordAuditLog } from '../../utils/audit';
import {
  createAchievementSchema,
  createAlbumSchema,
  registerDomainSchema,
  requestSlugChangeSchema,
  updateAchievementSchema,
  updateAlbumSchema,
  updateContactStatusSchema,
  updateGalleryImageSchema,
  updateWebsiteSettingsSchema,
  uploadBrandingSchema,
  uploadGalleryImageSchema,
  upsertCadetPublicProfileSchema,
} from './websiteAdmin.schema';
import {
  createGalleryAlbumAdmin,
  createUnitAchievementAdmin,
  createUnitSlugRequest,
  deleteGalleryAlbumAdmin,
  deleteGalleryImageAdmin,
  deleteUnitAchievementAdmin,
  getUnitWebsiteSettings,
  listCadetPublicProfiles,
  listContactSubmissionsAdmin,
  listUnitAchievementsAdmin,
  listUnitDomains,
  listUnitGalleryAdmin,
  listUnitSlugRequests,
  registerUnitDomain,
  updateContactSubmissionStatusAdmin,
  updateGalleryAlbumAdmin,
  updateGalleryImageAdmin,
  updateUnitAchievementAdmin,
  updateUnitWebsiteSettings,
  uploadGalleryImageAdmin,
  uploadWebsiteBrandingAsset,
  upsertCadetPublicProfile,
} from './websiteAdmin.service';

export async function getWebsiteSettings(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const data = await getUnitWebsiteSettings(req.unitId!);
    res.status(200).json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

export async function patchWebsiteSettings(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const parsed = updateWebsiteSettingsSchema.parse(req.body);
    const data = await updateUnitWebsiteSettings(req.unitId!, parsed);

    await recordAuditLog({
      unitId: req.unitId!,
      actorUserId: req.auth!.userId,
      action: 'WEBSITE_SETTINGS_UPDATED',
      entityType: 'UnitWebsite',
      entityId: data.id,
      metadata: { status: data.status },
      req,
    });

    res.status(200).json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

export async function postBrandingUpload(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const parsed = uploadBrandingSchema.parse(req.body);
    const data = await uploadWebsiteBrandingAsset(req.unitId!, req.auth!.userId, parsed);

    await recordAuditLog({
      unitId: req.unitId!,
      actorUserId: req.auth!.userId,
      action: 'WEBSITE_BRANDING_UPLOADED',
      entityType: 'UnitWebsite',
      metadata: { slot: parsed.slot, fileId: data.fileId },
      req,
    });

    res.status(201).json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

export async function getSlugRequests(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const data = await listUnitSlugRequests(req.unitId!);
    res.status(200).json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

export async function postSlugRequest(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const parsed = requestSlugChangeSchema.parse(req.body);
    const data = await createUnitSlugRequest(req.unitId!, req.auth!.userId, parsed);

    await recordAuditLog({
      unitId: req.unitId!,
      actorUserId: req.auth!.userId,
      action: 'SLUG_CHANGE_REQUESTED',
      entityType: 'SlugChangeRequest',
      entityId: data.id,
      metadata: { requestedSlug: data.requestedSlug },
      req,
    });

    res.status(201).json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

export async function getDomains(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const data = await listUnitDomains(req.unitId!);
    res.status(200).json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

export async function postDomain(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const parsed = registerDomainSchema.parse(req.body);
    const data = await registerUnitDomain(req.unitId!, parsed.domain);
    res.status(201).json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

export async function getCadetPublicProfiles(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const data = await listCadetPublicProfiles(req.unitId!);
    res.status(200).json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

export async function putCadetPublicProfile(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const parsed = upsertCadetPublicProfileSchema.parse(req.body);
    const data = await upsertCadetPublicProfile(req.unitId!, req.params.cadetId, req.auth!, parsed);

    await recordAuditLog({
      unitId: req.unitId!,
      actorUserId: req.auth!.userId,
      action: 'CADET_PUBLIC_PROFILE_UPDATED',
      entityType: 'CadetPublicProfile',
      entityId: data.id,
      metadata: { cadetId: req.params.cadetId, isPublished: data.isPublished },
      req,
    });

    res.status(200).json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

export async function getGalleryAdmin(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const data = await listUnitGalleryAdmin(req.unitId!);
    res.status(200).json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

export async function postGalleryAlbum(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const parsed = createAlbumSchema.parse(req.body);
    const data = await createGalleryAlbumAdmin(req.unitId!, req.auth!.userId, parsed);
    res.status(201).json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

export async function patchGalleryAlbum(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const parsed = updateAlbumSchema.parse(req.body);
    const data = await updateGalleryAlbumAdmin(req.unitId!, req.params.albumId, parsed);
    res.status(200).json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

export async function deleteGalleryAlbum(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    await deleteGalleryAlbumAdmin(req.unitId!, req.params.albumId);
    res.status(200).json({ success: true, data: { deleted: true } });
  } catch (err) {
    next(err);
  }
}

export async function postGalleryImage(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const parsed = uploadGalleryImageSchema.parse(req.body);
    const data = await uploadGalleryImageAdmin(
      req.unitId!,
      req.params.albumId,
      req.auth!.userId,
      parsed,
    );
    res.status(201).json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

export async function patchGalleryImage(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const parsed = updateGalleryImageSchema.parse(req.body);
    const data = await updateGalleryImageAdmin(req.unitId!, req.params.imageId, parsed);
    res.status(200).json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

export async function deleteGalleryImage(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    await deleteGalleryImageAdmin(req.unitId!, req.params.imageId);
    res.status(200).json({ success: true, data: { deleted: true } });
  } catch (err) {
    next(err);
  }
}

export async function getAchievementsAdmin(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const data = await listUnitAchievementsAdmin(req.unitId!);
    res.status(200).json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

export async function postAchievementAdmin(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const parsed = createAchievementSchema.parse(req.body);
    const data = await createUnitAchievementAdmin(req.unitId!, req.auth!, parsed);
    res.status(201).json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

export async function patchAchievementAdmin(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const parsed = updateAchievementSchema.parse(req.body);
    const data = await updateUnitAchievementAdmin(req.unitId!, req.params.id, parsed);
    res.status(200).json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

export async function deleteAchievementAdmin(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    await deleteUnitAchievementAdmin(req.unitId!, req.params.id);
    res.status(200).json({ success: true, data: { deleted: true } });
  } catch (err) {
    next(err);
  }
}

export async function getContactSubmissions(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const data = await listContactSubmissionsAdmin(req.unitId!);
    res.status(200).json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

export async function patchContactSubmission(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const parsed = updateContactStatusSchema.parse(req.body);
    const data = await updateContactSubmissionStatusAdmin(req.unitId!, req.params.id, parsed.status);
    res.status(200).json({ success: true, data });
  } catch (err) {
    next(err);
  }
}
