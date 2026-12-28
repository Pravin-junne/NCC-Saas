import { NextFunction, Request, Response } from 'express';
import { recordAuditLog } from '../../utils/audit';
import {
  createParadeSchema,
  listParadesQuerySchema,
  markAttendanceSchema,
} from './parades.schema';
import {
  createUnitParade,
  deleteUnitParade,
  getUnitParadeRoster,
  listUnitParades,
  markUnitParadeAttendance,
} from './parades.service';

export async function getParades(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const query = listParadesQuerySchema.parse(req.query);
    const parades = await listUnitParades(req.unitId!, req.auth!, query);
    res.status(200).json({ success: true, data: parades });
  } catch (err) {
    next(err);
  }
}

export async function createParade(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const parsed = createParadeSchema.parse(req.body);
    const parade = await createUnitParade(req.unitId!, req.auth!, parsed);

    await recordAuditLog({
      unitId: req.unitId!,
      actorUserId: req.auth!.userId,
      action: 'PARADE_CREATED',
      entityType: 'ParadeSession',
      entityId: parade.id,
      metadata: { title: parade.title, sessionDate: parade.sessionDate },
      req,
    });

    res.status(201).json({ success: true, data: parade });
  } catch (err) {
    next(err);
  }
}

export async function getParadeById(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const roster = await getUnitParadeRoster(req.unitId!, req.params.id, req.auth!);
    res.status(200).json({ success: true, data: roster });
  } catch (err) {
    next(err);
  }
}

export async function saveParadeAttendance(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const parsed = markAttendanceSchema.parse(req.body);
    const result = await markUnitParadeAttendance(
      req.unitId!,
      req.params.id,
      req.auth!,
      parsed.records,
    );

    await recordAuditLog({
      unitId: req.unitId!,
      actorUserId: req.auth!.userId,
      action: 'ATTENDANCE_MARKED',
      entityType: 'ParadeSession',
      entityId: req.params.id,
      metadata: { count: result.updatedCount },
      req,
    });

    res.status(200).json({ success: true, data: result });
  } catch (err) {
    next(err);
  }
}

export async function deleteParade(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    await deleteUnitParade(req.unitId!, req.params.id, req.auth!);

    await recordAuditLog({
      unitId: req.unitId!,
      actorUserId: req.auth!.userId,
      action: 'PARADE_DELETED',
      entityType: 'ParadeSession',
      entityId: req.params.id,
      req,
    });

    res.status(200).json({ success: true, data: { deleted: true } });
  } catch (err) {
    next(err);
  }
}
