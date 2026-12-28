import { Router } from 'express';
import { RoleName } from '@prisma/client';
import { requireAuth, requireRole, requireUnitContext } from '../../middleware/auth';
import {
  createOperator,
  getOperators,
  resetOperatorPassword,
  updateOperator,
} from './users.controller';

const router = Router();

router.use(requireAuth, requireRole(RoleName.ADMIN), requireUnitContext);

router.get('/operators', getOperators);
router.post('/operators', createOperator);
router.patch('/operators/:id', updateOperator);
router.post('/operators/:id/reset-password', resetOperatorPassword);

export const usersRouter = router;
