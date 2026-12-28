import { NextFunction, Request, Response } from 'express';
import { recordAuditLog } from '../../utils/audit';
import {
  listSuperAdminUnitsQuerySchema,
  updateUnitStatusSchema,
  verifyUnitSchema,
} from './superAdminUnits.schema';
import {
  listSuperAdminUnits,
  readSuperAdminVerificationDoc,
  updateSuperAdminUnitStatus,
  verifySuperAdminUnit,
} from './superAdminUnits.service';

export async function getSuperAdminUnits(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const query = listSuperAdminUnitsQuerySchema.parse(req.query);
    const data = await listSuperAdminUnits(query);
    res.status(200).json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

export async function patchVerifyUnit(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const parsed = verifyUnitSchema.parse(req.body);
    const unit = await verifySuperAdminUnit(
      req.params.unitId,
      req.auth!.userId,
      parsed.decision,
      parsed.remarks,
    );

    await recordAuditLog({
      unitId: unit.id,
      actorUserId: req.auth!.userId,
      action: `UNIT_VERIFICATION_${parsed.decision}`,
      entityType: 'Unit',
      entityId: unit.id,
      metadata: { remarks: parsed.remarks ?? null },
      req,
    });

    res.status(200).json({ success: true, data: unit });
  } catch (err) {
    next(err);
  }
}

export async function patchUnitStatus(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const parsed = updateUnitStatusSchema.parse(req.body);
    const unit = await updateSuperAdminUnitStatus(
      req.params.unitId,
      parsed.status,
      req.auth!.userId,
      parsed.remarks,
    );

    await recordAuditLog({
      unitId: unit.id,
      actorUserId: req.auth!.userId,
      action: 'UNIT_STATUS_UPDATED',
      entityType: 'Unit',
      entityId: unit.id,
      metadata: { status: parsed.status, remarks: parsed.remarks ?? null },
      req,
    });

    res.status(200).json({ success: true, data: unit });
  } catch (err) {
    next(err);
  }
}

export async function getVerificationDoc(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const doc = await readSuperAdminVerificationDoc(req.params.unitId);
    res.setHeader('Content-Type', doc.mimeType);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Content-Disposition', `attachment; filename="${doc.originalName}"`);
    res.status(200).send(doc.buffer);
  } catch (err) {
    next(err);
  }
}
