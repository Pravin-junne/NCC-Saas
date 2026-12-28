import { Prisma, TicketPriority, TicketStatus } from '@prisma/client';
import { prisma } from '../../config/prisma';
import { AppError } from '../../middleware/errorHandler';

export async function listUnitSupportTickets(unitId: string) {
  return prisma.supportTicket.findMany({
    where: { unitId },
    include: {
      createdBy: { select: { fullName: true, email: true } },
      resolvedBy: { select: { fullName: true } },
    },
    orderBy: [{ createdAt: 'desc' }],
  });
}

export async function createUnitSupportTicket(
  unitId: string,
  createdByUserId: string,
  input: {
    subject: string;
    description: string;
    category: string;
    priority: TicketPriority;
  },
) {
  return prisma.supportTicket.create({
    data: {
      unitId,
      createdByUserId,
      subject: input.subject,
      description: input.description,
      category: input.category,
      priority: input.priority,
      status: TicketStatus.OPEN,
    },
  });
}

export async function listAllSupportTickets(query: {
  status?: TicketStatus;
  priority?: TicketPriority;
}) {
  return prisma.supportTicket.findMany({
    where: {
      ...(query.status ? { status: query.status } : {}),
      ...(query.priority ? { priority: query.priority } : {}),
    },
    include: {
      unit: { select: { id: true, name: true, slug: true } },
      createdBy: { select: { fullName: true, email: true } },
      resolvedBy: { select: { fullName: true } },
    },
    orderBy: [{ status: 'asc' }, { createdAt: 'desc' }],
    take: 100,
  });
}

export async function updateSupportTicketStatusAdmin(
  ticketId: string,
  reviewerUserId: string,
  status: TicketStatus,
) {
  const existing = await prisma.supportTicket.findUnique({ where: { id: ticketId } });
  if (!existing) {
    throw new AppError('Support ticket not found', 404, 'TICKET_NOT_FOUND');
  }

  const isResolved = status === TicketStatus.RESOLVED || status === TicketStatus.CLOSED;

  return prisma.supportTicket.update({
    where: { id: ticketId },
    data: {
      status,
      resolvedByUserId: isResolved ? reviewerUserId : null,
      resolvedAt: isResolved ? new Date() : null,
    },
  });
}

export async function listPlatformAuditLogs(query: {
  unitId?: string;
  action?: string;
  search?: string;
  page: number;
  pageSize: number;
}) {
  const where: Prisma.AuditLogWhereInput = {
    ...(query.unitId ? { unitId: query.unitId } : {}),
    ...(query.action ? { action: { contains: query.action, mode: 'insensitive' } } : {}),
    ...(query.search
      ? {
          OR: [
            { action: { contains: query.search, mode: 'insensitive' } },
            { entityType: { contains: query.search, mode: 'insensitive' } },
            { actor: { fullName: { contains: query.search, mode: 'insensitive' } } },
            { unit: { name: { contains: query.search, mode: 'insensitive' } } },
          ],
        }
      : {}),
  };

  const skip = (query.page - 1) * query.pageSize;

  const [total, items] = await Promise.all([
    prisma.auditLog.count({ where }),
    prisma.auditLog.findMany({
      where,
      include: {
        unit: { select: { id: true, name: true, slug: true } },
        actor: { select: { id: true, fullName: true, email: true } },
      },
      orderBy: { createdAt: 'desc' },
      skip,
      take: query.pageSize,
    }),
  ]);

  return {
    items,
    total,
    page: query.page,
    pageSize: query.pageSize,
    totalPages: Math.max(1, Math.ceil(total / query.pageSize)),
  };
}
