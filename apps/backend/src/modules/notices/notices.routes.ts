import { Router } from 'express';
import { RoleName } from '@prisma/client';
import {
  requireAuth,
  requirePermission,
  requireRole,
  requireUnitContext,
} from '../../middleware/auth';
import {
  createNotice,
  deleteNotice,
  getNotices,
  updateNotice,
} from './notices.controller';

const router = Router();

router.use(requireAuth, requireUnitContext);

/**
 * @openapi
 * /notices:
 *   get:
 *     summary: List unit notices and circulars
 *     tags: [Notices]
 *     responses:
 *       200:
 *         description: Notices retrieved successfully
 */
router.get('/', requirePermission('notices.view'), getNotices);
router.post('/', requireRole(RoleName.ADMIN), createNotice);
router.patch('/:id', requireRole(RoleName.ADMIN), updateNotice);
router.delete('/:id', requireRole(RoleName.ADMIN), deleteNotice);

export const noticesRouter = router;
