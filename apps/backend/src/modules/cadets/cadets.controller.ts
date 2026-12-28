import { NextFunction, Request, Response } from 'express';
import { recordAuditLog } from '../../utils/audit';
import {
  createCadetSchema,
  listCadetsQuerySchema,
  updateCadetSchema,
} from './cadets.schema';
import {
  createUnitCadet,
  deleteUnitCadet,
  getUnitCadetDetail,
  getUnitCadetPhoto,
  listUnitCadets,
  updateUnitCadet,
} from './cadets.service';

export async function getCadets(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const query = listCadetsQuerySchema.parse(req.query);
    const result = await listUnitCadets(req.unitId!, req.auth!, query);
    res.status(200).json({ success: true, data: result });
  } catch (err) {
    next(err);
  }
}

export async function getCadetById(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const cadet = await getUnitCadetDetail(req.unitId!, req.params.id, req.auth!);
    res.status(200).json({ success: true, data: cadet });
  } catch (err) {
    next(err);
  }
}

export async function getCadetPhoto(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const file = await getUnitCadetPhoto(req.unitId!, req.params.id, req.auth!);
    res.setHeader('Content-Type', file.mimeType);
    res.setHeader('Cache-Control', 'private, max-age=300');
    res.setHeader(
      'Content-Disposition',
      `inline; filename="${file.originalName.replace(/"/g, '')}"`,
    );
    res.status(200).send(file.buffer);
  } catch (err) {
    next(err);
  }
}

export async function createCadet(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const parsed = createCadetSchema.parse(req.body);
    const cadet = await createUnitCadet(req.unitId!, req.auth!, parsed);

    await recordAuditLog({
      unitId: req.unitId!,
      actorUserId: req.auth!.userId,
      action: 'CADET_CREATED',
      entityType: 'Cadet',
      entityId: cadet.id,
      metadata: { registrationNumber: cadet.registrationNumber, wing: cadet.wing },
      req,
    });

    res.status(201).json({ success: true, data: cadet });
  } catch (err) {
    next(err);
  }
}

export async function updateCadet(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const parsed = updateCadetSchema.parse(req.body);
    const cadet = await updateUnitCadet(req.unitId!, req.params.id, req.auth!, parsed);

    await recordAuditLog({
      unitId: req.unitId!,
      actorUserId: req.auth!.userId,
      action: 'CADET_UPDATED',
      entityType: 'Cadet',
      entityId: cadet.id,
      req,
    });

    res.status(200).json({ success: true, data: cadet });
  } catch (err) {
    next(err);
  }
}

export async function deleteCadet(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    await deleteUnitCadet(req.unitId!, req.params.id, req.auth!);

    await recordAuditLog({
      unitId: req.unitId!,
      actorUserId: req.auth!.userId,
      action: 'CADET_DELETED',
      entityType: 'Cadet',
      entityId: req.params.id,
      req,
    });

    res.status(200).json({ success: true, data: { deleted: true } });
  } catch (err) {
    next(err);
  }
}
