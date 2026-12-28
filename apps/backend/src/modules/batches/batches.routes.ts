import { Router } from 'express';
import { RoleName } from '@prisma/client';
import {
  requireAuth,
  requirePermission,
  requireRole,
  requireUnitContext,
} from '../../middleware/auth';
import {
  createBatch,
  deleteBatch,
  getBatches,
  updateBatch,
} from './batches.controller';

const router = Router();

router.use(requireAuth, requireUnitContext);

/**
 * @openapi
 * /batches:
 *   get:
 *     summary: List NCC batches for the authenticated unit
 *     tags: [Batches]
 *     responses:
 *       200:
 *         description: Unit batches retrieved successfully
 */
router.get('/', requirePermission('batches.view'), getBatches);

/**
 * @openapi
 * /batches:
 *   post:
 *     summary: Create a new NCC batch in the authenticated unit
 *     tags: [Batches]
 *     responses:
 *       201:
 *         description: Batch created successfully
 */
router.post('/', requireRole(RoleName.ADMIN), createBatch);
router.patch('/:id', requireRole(RoleName.ADMIN), updateBatch);
router.delete('/:id', requireRole(RoleName.ADMIN), deleteBatch);

export const batchesRouter = router;
