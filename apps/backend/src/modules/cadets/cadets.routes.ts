import { Router } from 'express';
import { RoleName } from '@prisma/client';
import {
  requireAuth,
  requirePermission,
  requireRole,
  requireUnitContext,
} from '../../middleware/auth';
import {
  createCadet,
  deleteCadet,
  getCadetById,
  getCadetPhoto,
  getCadets,
  updateCadet,
} from './cadets.controller';

const router = Router();

router.use(requireAuth, requireUnitContext);

/**
 * @openapi
 * /cadets:
 *   get:
 *     summary: List cadets enrolled in the authenticated unit
 *     tags: [Cadets]
 *     responses:
 *       200:
 *         description: Unit cadets retrieved successfully
 */
router.get('/', requirePermission('cadets.view'), getCadets);
router.get('/:id/photo', requirePermission('cadets.view'), getCadetPhoto);
router.get('/:id', requirePermission('cadets.view'), getCadetById);

/**
 * @openapi
 * /cadets:
 *   post:
 *     summary: Create and enroll a new cadet in the authenticated unit
 *     tags: [Cadets]
 *     responses:
 *       201:
 *         description: Cadet created successfully
 */
router.post('/', requirePermission('cadets.create'), createCadet);
router.patch('/:id', requirePermission('cadets.update'), updateCadet);
router.delete('/:id', requireRole(RoleName.ADMIN), deleteCadet);

export const cadetsRouter = router;
