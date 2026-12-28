import { NextFunction, Request, Response } from 'express';
import { recordAuditLog } from '../../utils/audit';
import {
  createSupportTicketSchema,
  listAuditLogsQuerySchema,
  listSupportTicketsQuerySchema,
  updateSupportTicketStatusSchema,
} from './support.schema';
import {
  createUnitSupportTicket,
  listAllSupportTickets,
  listPlatformAuditLogs,
  listUnitSupportTickets,
  updateSupportTicketStatusAdmin,
} from './support.service';

export async function getUnitTickets(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const tickets = await listUnitSupportTickets(req.unitId!);
    res.status(200).json({ success: true, data: tickets });
  } catch (err) {
    next(err);
  }
}

export async function postUnitTicket(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const parsed = createSupportTicketSchema.parse(req.body);
    const ticket = await createUnitSupportTicket(req.unitId!, req.auth!.userId, parsed);

    await recordAuditLog({
      unitId: req.unitId!,
      actorUserId: req.auth!.userId,
      action: 'SUPPORT_TICKET_CREATED',
      entityType: 'SupportTicket',
      entityId: ticket.id,
      metadata: { category: ticket.category, priority: ticket.priority },
      req,
    });

    res.status(201).json({ success: true, data: ticket });
  } catch (err) {
    next(err);
  }
}

export async function getAllTicketsAdmin(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const query = listSupportTicketsQuerySchema.parse(req.query);
    const tickets = await listAllSupportTickets(query);
    res.status(200).json({ success: true, data: tickets });
  } catch (err) {
    next(err);
  }
}

export async function patchTicketStatusAdmin(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const parsed = updateSupportTicketStatusSchema.parse(req.body);
    const ticket = await updateSupportTicketStatusAdmin(
      req.params.id,
      req.auth!.userId,
      parsed.status,
    );

    await recordAuditLog({
      unitId: ticket.unitId,
      actorUserId: req.auth!.userId,
      action: 'SUPPORT_TICKET_UPDATED',
      entityType: 'SupportTicket',
      entityId: ticket.id,
      metadata: { status: parsed.status },
      req,
    });

    res.status(200).json({ success: true, data: ticket });
  } catch (err) {
    next(err);
  }
}

export async function getAuditLogsAdmin(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const query = listAuditLogsQuerySchema.parse(req.query);
    const data = await listPlatformAuditLogs(query);
    res.status(200).json({ success: true, data });
  } catch (err) {
    next(err);
  }
}
