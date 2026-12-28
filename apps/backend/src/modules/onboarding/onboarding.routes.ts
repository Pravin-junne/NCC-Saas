import { Router } from 'express';
import { contactRateLimiter } from '../../middleware/rateLimit';
import { postRegisterUnit } from './onboarding.controller';

const router = Router();

/**
 * @openapi
 * /public/units/register:
 *   post:
 *     summary: Register a new NCC unit for Super Admin verification
 *     tags: [Public Onboarding]
 *     responses:
 *       201:
 *         description: Unit registration submitted successfully
 */
router.post('/units/register', contactRateLimiter, postRegisterUnit);

export const onboardingRouter = router;
