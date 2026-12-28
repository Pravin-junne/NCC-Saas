import { NextFunction, Request, Response } from 'express';
import { recordAuditLog } from '../../utils/audit';
import {
  createNoticeSchema,
  listNoticesQuerySchema,
  updateNoticeSchema,
} from './notices.schema';
import {
  createUnitNotice,
  deleteUnitNotice,
  listUnitNotices,
  updateUnitNotice,
} from './notices.service';

export async function getNotices(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const query = listNoticesQuerySchema.parse(req.query);
    const items = await listUnitNotices(req.unitId!, req.auth!, query);
    res.status(200).json({ success: true, data: items });
  } catch (err) {
    next(err);
  }
}

export async function createNotice(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const parsed = createNoticeSchema.parse(req.body);
    const notice = await createUnitNotice(req.unitId!, req.auth!, parsed);

    await recordAuditLog({
      unitId: req.unitId!,
      actorUserId: req.auth!.userId,
      action: 'NOTICE_CREATED',
      entityType: 'Notice',
      entityId: notice.id,
      metadata: { title: notice.title, status: notice.status },
      req,
    });

    res.status(201).json({ success: true, data: notice });
  } catch (err) {
    next(err);
  }
}

export async function updateNotice(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const parsed = updateNoticeSchema.parse(req.body);
    const notice = await updateUnitNotice(req.unitId!, req.params.id, req.auth!, parsed);

    await recordAuditLog({
      unitId: req.unitId!,
      actorUserId: req.auth!.userId,
      action: 'NOTICE_UPDATED',
      entityType: 'Notice',
      entityId: notice.id,
      req,
    });

    res.status(200).json({ success: true, data: notice });
  } catch (err) {
    next(err);
  }
}

export async function deleteNotice(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    await deleteUnitNotice(req.unitId!, req.params.id);

    await recordAuditLog({
      unitId: req.unitId!,
      actorUserId: req.auth!.userId,
      action: 'NOTICE_DELETED',
      entityType: 'Notice',
      entityId: req.params.id,
      req,
    });

    res.status(200).json({ success: true, data: { deleted: true } });
  } catch (err) {
    next(err);
  }
}
