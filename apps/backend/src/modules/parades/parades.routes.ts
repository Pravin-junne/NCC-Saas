import { Router } from 'express';
import { RoleName } from '@prisma/client';
import {
  requireAuth,
  requirePermission,
  requireRole,
  requireUnitContext,
} from '../../middleware/auth';
import {
  createParade,
  deleteParade,
  getParadeById,
  getParades,
  saveParadeAttendance,
} from './parades.controller';

const router = Router();

router.use(requireAuth, requireUnitContext);

/**
 * @openapi
 * /parades:
 *   get:
 *     summary: List parade sessions and attendance summaries for the authenticated unit
 *     tags: [Parades]
 *     responses:
 *       200:
 *         description: Parade sessions retrieved successfully
 */
router.get('/', requirePermission('attendance.view'), getParades);
router.post('/', requirePermission('attendance.mark'), createParade);
router.get('/:id', requirePermission('attendance.view'), getParadeById);
router.put('/:id/attendance', requirePermission('attendance.mark'), saveParadeAttendance);
router.delete('/:id', requireRole(RoleName.ADMIN), deleteParade);

export const paradesRouter = router;
