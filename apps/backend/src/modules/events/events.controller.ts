import { NextFunction, Request, Response } from 'express';
import { recordAuditLog } from '../../utils/audit';
import {
  addEventParticipantSchema,
  createEventSchema,
  listEventsQuerySchema,
  updateEventParticipantSchema,
  updateEventSchema,
} from './events.schema';
import {
  addUnitEventParticipant,
  createUnitEvent,
  deleteUnitEvent,
  getUnitEventDetail,
  listUnitEvents,
  removeUnitEventParticipant,
  updateUnitEvent,
  updateUnitEventParticipant,
} from './events.service';

export async function getEvents(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const query = listEventsQuerySchema.parse(req.query);
    const items = await listUnitEvents(req.unitId!, query);
    res.status(200).json({ success: true, data: items });
  } catch (err) {
    next(err);
  }
}

export async function getEventById(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const detail = await getUnitEventDetail(req.unitId!, req.params.id);
    res.status(200).json({ success: true, data: detail });
  } catch (err) {
    next(err);
  }
}

export async function createEvent(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const parsed = createEventSchema.parse(req.body);
    const event = await createUnitEvent(req.unitId!, req.auth!.userId, parsed);

    await recordAuditLog({
      unitId: req.unitId!,
      actorUserId: req.auth!.userId,
      action: 'EVENT_CREATED',
      entityType: 'Event',
      entityId: event.id,
      metadata: { title: event.title, category: event.category },
      req,
    });

    res.status(201).json({ success: true, data: event });
  } catch (err) {
    next(err);
  }
}

export async function updateEvent(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const parsed = updateEventSchema.parse(req.body);
    const event = await updateUnitEvent(req.unitId!, req.params.id, parsed);

    await recordAuditLog({
      unitId: req.unitId!,
      actorUserId: req.auth!.userId,
      action: 'EVENT_UPDATED',
      entityType: 'Event',
      entityId: event.id,
      req,
    });

    res.status(200).json({ success: true, data: event });
  } catch (err) {
    next(err);
  }
}

export async function deleteEvent(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    await deleteUnitEvent(req.unitId!, req.params.id);

    await recordAuditLog({
      unitId: req.unitId!,
      actorUserId: req.auth!.userId,
      action: 'EVENT_DELETED',
      entityType: 'Event',
      entityId: req.params.id,
      req,
    });

    res.status(200).json({ success: true, data: { deleted: true } });
  } catch (err) {
    next(err);
  }
}

export async function addEventParticipant(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const parsed = addEventParticipantSchema.parse(req.body);
    const participant = await addUnitEventParticipant(
      req.unitId!,
      req.params.id,
      req.auth!,
      parsed,
    );

    await recordAuditLog({
      unitId: req.unitId!,
      actorUserId: req.auth!.userId,
      action: 'EVENT_PARTICIPANT_ADDED',
      entityType: 'EventParticipant',
      entityId: participant.id,
      req,
    });

    res.status(201).json({ success: true, data: participant });
  } catch (err) {
    next(err);
  }
}

export async function patchEventParticipant(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const parsed = updateEventParticipantSchema.parse(req.body);
    const participant = await updateUnitEventParticipant(
      req.unitId!,
      req.params.id,
      req.params.participantId,
      req.auth!,
      parsed,
    );

    await recordAuditLog({
      unitId: req.unitId!,
      actorUserId: req.auth!.userId,
      action: 'EVENT_PARTICIPANT_UPDATED',
      entityType: 'EventParticipant',
      entityId: participant.id,
      req,
    });

    res.status(200).json({ success: true, data: participant });
  } catch (err) {
    next(err);
  }
}

export async function deleteEventParticipant(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    await removeUnitEventParticipant(
      req.unitId!,
      req.params.id,
      req.params.participantId,
      req.auth!,
    );

    await recordAuditLog({
      unitId: req.unitId!,
      actorUserId: req.auth!.userId,
      action: 'EVENT_PARTICIPANT_REMOVED',
      entityType: 'EventParticipant',
      entityId: req.params.participantId,
      req,
    });

    res.status(200).json({ success: true, data: { deleted: true } });
  } catch (err) {
    next(err);
  }
}
