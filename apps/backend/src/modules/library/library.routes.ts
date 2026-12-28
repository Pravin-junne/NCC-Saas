import { Router } from 'express';
import { RoleName } from '@prisma/client';
import { requireAuth, requireRole, requireUnitContext } from '../../middleware/auth';
import {
  createStudyMaterial,
  deleteStudyMaterial,
  downloadStudyMaterial,
  getStudyMaterials,
  updateStudyMaterial,
} from './library.controller';

const router = Router();

router.use(requireAuth, requireUnitContext);

/**
 * @openapi
 * /library:
 *   get:
 *     summary: List NCC study library materials for the authenticated unit
 *     tags: [Library]
 *     responses:
 *       200:
 *         description: Study materials retrieved successfully
 */
router.get('/', getStudyMaterials);
router.get('/:id/download', downloadStudyMaterial);
router.post('/', requireRole(RoleName.ADMIN), createStudyMaterial);
router.patch('/:id', requireRole(RoleName.ADMIN), updateStudyMaterial);
router.delete('/:id', requireRole(RoleName.ADMIN), deleteStudyMaterial);

export const libraryRouter = router;
