import { NextFunction, Request, Response } from 'express';
import { recordAuditLog } from '../../utils/audit';
import {
  addCampParticipantSchema,
  createCampSchema,
  listCampsQuerySchema,
  updateCampParticipantSchema,
  updateCampSchema,
} from './camps.schema';
import {
  createUnitCamp,
  deleteUnitCamp,
  getUnitCampDetail,
  listUnitCamps,
  nominateCampParticipant,
  removeCampParticipant,
  updateCampParticipant,
  updateUnitCamp,
} from './camps.service';

export async function getCamps(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const query = listCampsQuerySchema.parse(req.query);
    const camps = await listUnitCamps(req.unitId!, query);
    res.status(200).json({ success: true, data: camps });
  } catch (err) {
    next(err);
  }
}

export async function getCampById(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const detail = await getUnitCampDetail(req.unitId!, req.params.id);
    res.status(200).json({ success: true, data: detail });
  } catch (err) {
    next(err);
  }
}

export async function createCamp(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const parsed = createCampSchema.parse(req.body);
    const camp = await createUnitCamp(req.unitId!, parsed);

    await recordAuditLog({
      unitId: req.unitId!,
      actorUserId: req.auth!.userId,
      action: 'CAMP_CREATED',
      entityType: 'Camp',
      entityId: camp.id,
      metadata: { name: camp.name, category: camp.category },
      req,
    });

    res.status(201).json({ success: true, data: camp });
  } catch (err) {
    next(err);
  }
}

export async function updateCamp(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const parsed = updateCampSchema.parse(req.body);
    const camp = await updateUnitCamp(req.unitId!, req.params.id, parsed);

    await recordAuditLog({
      unitId: req.unitId!,
      actorUserId: req.auth!.userId,
      action: 'CAMP_UPDATED',
      entityType: 'Camp',
      entityId: camp.id,
      req,
    });

    res.status(200).json({ success: true, data: camp });
  } catch (err) {
    next(err);
  }
}

export async function deleteCamp(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    await deleteUnitCamp(req.unitId!, req.params.id);

    await recordAuditLog({
      unitId: req.unitId!,
      actorUserId: req.auth!.userId,
      action: 'CAMP_DELETED',
      entityType: 'Camp',
      entityId: req.params.id,
      req,
    });

    res.status(200).json({ success: true, data: { deleted: true } });
  } catch (err) {
    next(err);
  }
}

export async function addCampParticipant(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const parsed = addCampParticipantSchema.parse(req.body);
    const participant = await nominateCampParticipant(
      req.unitId!,
      req.params.id,
      req.auth!,
      parsed,
    );

    await recordAuditLog({
      unitId: req.unitId!,
      actorUserId: req.auth!.userId,
      action: 'CAMP_PARTICIPANT_NOMINATED',
      entityType: 'CampParticipant',
      entityId: participant.id,
      metadata: { campId: req.params.id, cadetId: parsed.cadetId },
      req,
    });

    res.status(201).json({ success: true, data: participant });
  } catch (err) {
    next(err);
  }
}

export async function patchCampParticipant(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const parsed = updateCampParticipantSchema.parse(req.body);
    const participant = await updateCampParticipant(
      req.unitId!,
      req.params.id,
      req.params.participantId,
      req.auth!,
      parsed,
    );

    await recordAuditLog({
      unitId: req.unitId!,
      actorUserId: req.auth!.userId,
      action: 'CAMP_PARTICIPANT_UPDATED',
      entityType: 'CampParticipant',
      entityId: participant.id,
      req,
    });

    res.status(200).json({ success: true, data: participant });
  } catch (err) {
    next(err);
  }
}

export async function deleteCampParticipant(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    await removeCampParticipant(
      req.unitId!,
      req.params.id,
      req.params.participantId,
      req.auth!,
    );

    await recordAuditLog({
      unitId: req.unitId!,
      actorUserId: req.auth!.userId,
      action: 'CAMP_PARTICIPANT_REMOVED',
      entityType: 'CampParticipant',
      entityId: req.params.participantId,
      req,
    });

    res.status(200).json({ success: true, data: { deleted: true } });
  } catch (err) {
    next(err);
  }
}
