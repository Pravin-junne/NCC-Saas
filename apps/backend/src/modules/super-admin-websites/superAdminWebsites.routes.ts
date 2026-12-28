import { Router } from 'express';
import { RoleName } from '@prisma/client';
import { requireAuth, requireRole } from '../../middleware/auth';
import {
  getSuperAdminWebsites,
  patchGlobalWebsiteSettings,
  patchSlugRequestReview,
  patchUnitWebsiteStatus,
} from './superAdminWebsites.controller';

const router = Router();

router.use(requireAuth, requireRole(RoleName.SUPER_ADMIN));

router.get('/', getSuperAdminWebsites);
router.patch('/:unitId/status', patchUnitWebsiteStatus);
router.patch('/slug-requests/:requestId', patchSlugRequestReview);
router.patch('/global-settings', patchGlobalWebsiteSettings);

export const superAdminWebsitesRouter = router;
