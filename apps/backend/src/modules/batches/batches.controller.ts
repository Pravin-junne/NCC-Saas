import { NextFunction, Request, Response } from 'express';
import { recordAuditLog } from '../../utils/audit';
import {
  createBatchSchema,
  listBatchesQuerySchema,
  updateBatchSchema,
} from './batches.schema';
import {
  createUnitBatch,
  deleteUnitBatch,
  listUnitBatches,
  updateUnitBatch,
} from './batches.service';

export async function getBatches(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const query = listBatchesQuerySchema.parse(req.query);
    const batches = await listUnitBatches(req.unitId!, req.auth!, query);
    res.status(200).json({ success: true, data: batches });
  } catch (err) {
    next(err);
  }
}

export async function createBatch(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const parsed = createBatchSchema.parse(req.body);
    const batch = await createUnitBatch(req.unitId!, parsed);

    await recordAuditLog({
      unitId: req.unitId!,
      actorUserId: req.auth!.userId,
      action: 'BATCH_CREATED',
      entityType: 'Batch',
      entityId: batch.id,
      metadata: { name: batch.name, academicYear: batch.academicYear },
      req,
    });

    res.status(201).json({ success: true, data: batch });
  } catch (err) {
    next(err);
  }
}

export async function updateBatch(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const parsed = updateBatchSchema.parse(req.body);
    const batch = await updateUnitBatch(req.unitId!, req.params.id, parsed);

    await recordAuditLog({
      unitId: req.unitId!,
      actorUserId: req.auth!.userId,
      action: 'BATCH_UPDATED',
      entityType: 'Batch',
      entityId: batch.id,
      req,
    });

    res.status(200).json({ success: true, data: batch });
  } catch (err) {
    next(err);
  }
}

export async function deleteBatch(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    await deleteUnitBatch(req.unitId!, req.params.id);

    await recordAuditLog({
      unitId: req.unitId!,
      actorUserId: req.auth!.userId,
      action: 'BATCH_DELETED',
      entityType: 'Batch',
      entityId: req.params.id,
      req,
    });

    res.status(200).json({ success: true, data: { deleted: true } });
  } catch (err) {
    next(err);
  }
}
