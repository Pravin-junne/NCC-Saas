import { Router } from 'express';
import { RoleName } from '@prisma/client';
import { requireAuth, requireRole } from '../../middleware/auth';
import {
  getSuperAdminUnits,
  getVerificationDoc,
  patchUnitStatus,
  patchVerifyUnit,
} from './superAdminUnits.controller';

const router = Router();

router.use(requireAuth, requireRole(RoleName.SUPER_ADMIN));

router.get('/', getSuperAdminUnits);
router.get('/:unitId/verification-doc', getVerificationDoc);
router.patch('/:unitId/verify', patchVerifyUnit);
router.patch('/:unitId/status', patchUnitStatus);

export const superAdminUnitsRouter = router;
