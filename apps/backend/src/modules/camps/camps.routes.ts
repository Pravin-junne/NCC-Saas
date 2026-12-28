import { Router } from 'express';
import { RoleName } from '@prisma/client';
import {
  requireAuth,
  requirePermission,
  requireRole,
  requireUnitContext,
} from '../../middleware/auth';
import {
  addCampParticipant,
  createCamp,
  deleteCamp,
  deleteCampParticipant,
  getCampById,
  getCamps,
  patchCampParticipant,
  updateCamp,
} from './camps.controller';

const router = Router();

router.use(requireAuth, requireUnitContext);

/**
 * @openapi
 * /camps:
 *   get:
 *     summary: List NCC camps for the authenticated unit
 *     tags: [Camps]
 *     responses:
 *       200:
 *         description: Unit camps retrieved successfully
 */
router.get('/', requirePermission('camps.view'), getCamps);
router.get('/:id', requirePermission('camps.view'), getCampById);
router.post('/', requireRole(RoleName.ADMIN), createCamp);
router.patch('/:id', requireRole(RoleName.ADMIN), updateCamp);
router.delete('/:id', requireRole(RoleName.ADMIN), deleteCamp);

router.post(
  '/:id/participants',
  requirePermission('camps.participants.manage'),
  addCampParticipant,
);
router.patch(
  '/:id/participants/:participantId',
  requirePermission('camps.participants.manage'),
  patchCampParticipant,
);
router.delete(
  '/:id/participants/:participantId',
  requirePermission('camps.participants.manage'),
  deleteCampParticipant,
);

export const campsRouter = router;
