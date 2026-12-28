import { Router } from 'express';
import { RoleName } from '@prisma/client';
import {
  requireAuth,
  requirePermission,
  requireRole,
  requireUnitContext,
} from '../../middleware/auth';
import {
  addEventParticipant,
  createEvent,
  deleteEvent,
  deleteEventParticipant,
  getEventById,
  getEvents,
  patchEventParticipant,
  updateEvent,
} from './events.controller';

const router = Router();

router.use(requireAuth, requireUnitContext);

/**
 * @openapi
 * /events:
 *   get:
 *     summary: List NCC events and activities for the authenticated unit
 *     tags: [Events]
 *     responses:
 *       200:
 *         description: Unit events retrieved successfully
 */
router.get('/', requirePermission('events.view'), getEvents);
router.get('/:id', requirePermission('events.view'), getEventById);
router.post('/', requirePermission('events.manage'), createEvent);
router.patch('/:id', requirePermission('events.manage'), updateEvent);
router.delete('/:id', requireRole(RoleName.ADMIN), deleteEvent);

router.post('/:id/participants', requirePermission('events.manage'), addEventParticipant);
router.patch(
  '/:id/participants/:participantId',
  requirePermission('events.manage'),
  patchEventParticipant,
);
router.delete(
  '/:id/participants/:participantId',
  requirePermission('events.manage'),
  deleteEventParticipant,
);

export const eventsRouter = router;
