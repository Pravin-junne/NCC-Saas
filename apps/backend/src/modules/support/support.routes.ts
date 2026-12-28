import { Router } from 'express';
import { RoleName } from '@prisma/client';
import { requireAuth, requireRole, requireUnitContext } from '../../middleware/auth';
import {
  getAllTicketsAdmin,
  getAuditLogsAdmin,
  getUnitTickets,
  patchTicketStatusAdmin,
  postUnitTicket,
} from './support.controller';

export const supportRouter = Router();
supportRouter.use(requireAuth, requireRole(RoleName.ADMIN), requireUnitContext);
supportRouter.get('/tickets', getUnitTickets);
supportRouter.post('/tickets', postUnitTicket);

export const superAdminSupportRouter = Router();
superAdminSupportRouter.use(requireAuth, requireRole(RoleName.SUPER_ADMIN));
superAdminSupportRouter.get('/tickets', getAllTicketsAdmin);
superAdminSupportRouter.patch('/tickets/:id', patchTicketStatusAdmin);
superAdminSupportRouter.get('/audit-logs', getAuditLogsAdmin);
