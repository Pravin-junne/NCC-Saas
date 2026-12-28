import { TicketPriority, TicketStatus } from '@prisma/client';
import { z } from 'zod';

export const createSupportTicketSchema = z.object({
  subject: z.string().trim().min(3, 'Subject is required').max(160),
  description: z.string().trim().min(10, 'Description must be at least 10 characters').max(3000),
  category: z.string().trim().min(2, 'Category is required').max(80),
  priority: z.nativeEnum(TicketPriority).default(TicketPriority.MEDIUM),
});

export const listSupportTicketsQuerySchema = z.object({
  status: z.nativeEnum(TicketStatus).optional(),
  priority: z.nativeEnum(TicketPriority).optional(),
});

export const updateSupportTicketStatusSchema = z.object({
  status: z.nativeEnum(TicketStatus),
});

export const listAuditLogsQuerySchema = z.object({
  unitId: z.string().trim().min(1).optional(),
  action: z.string().trim().max(100).optional(),
  search: z.string().trim().max(100).optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(25),
});
