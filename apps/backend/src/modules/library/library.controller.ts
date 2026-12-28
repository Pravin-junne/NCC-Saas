import { NextFunction, Request, Response } from 'express';
import { recordAuditLog } from '../../utils/audit';
import {
  createLibraryItemSchema,
  listLibraryQuerySchema,
  updateLibraryItemSchema,
} from './library.schema';
import {
  createUnitStudyMaterial,
  deleteUnitStudyMaterial,
  downloadUnitStudyMaterial,
  listUnitStudyMaterials,
  updateUnitStudyMaterial,
} from './library.service';

export async function getStudyMaterials(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const query = listLibraryQuerySchema.parse(req.query);
    const items = await listUnitStudyMaterials(req.unitId!, query);
    res.status(200).json({ success: true, data: items });
  } catch (err) {
    next(err);
  }
}

export async function createStudyMaterial(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const parsed = createLibraryItemSchema.parse(req.body);
    const item = await createUnitStudyMaterial(req.unitId!, req.auth!.userId, parsed);

    await recordAuditLog({
      unitId: req.unitId!,
      actorUserId: req.auth!.userId,
      action: 'STUDY_MATERIAL_UPLOADED',
      entityType: 'StudyMaterial',
      entityId: item.id,
      metadata: { title: item.title, category: item.category },
      req,
    });

    res.status(201).json({ success: true, data: item });
  } catch (err) {
    next(err);
  }
}

export async function updateStudyMaterial(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const parsed = updateLibraryItemSchema.parse(req.body);
    const item = await updateUnitStudyMaterial(req.unitId!, req.params.id, parsed);

    await recordAuditLog({
      unitId: req.unitId!,
      actorUserId: req.auth!.userId,
      action: 'STUDY_MATERIAL_UPDATED',
      entityType: 'StudyMaterial',
      entityId: item.id,
      req,
    });

    res.status(200).json({ success: true, data: item });
  } catch (err) {
    next(err);
  }
}

export async function deleteStudyMaterial(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    await deleteUnitStudyMaterial(req.unitId!, req.params.id);

    await recordAuditLog({
      unitId: req.unitId!,
      actorUserId: req.auth!.userId,
      action: 'STUDY_MATERIAL_DELETED',
      entityType: 'StudyMaterial',
      entityId: req.params.id,
      req,
    });

    res.status(200).json({ success: true, data: { deleted: true } });
  } catch (err) {
    next(err);
  }
}

export async function downloadStudyMaterial(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const file = await downloadUnitStudyMaterial(req.unitId!, req.params.id);
    res.setHeader('Content-Type', file.mimeType);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Content-Disposition', `attachment; filename="${file.originalName}"`);
    res.status(200).send(file.buffer);
  } catch (err) {
    next(err);
  }
}
