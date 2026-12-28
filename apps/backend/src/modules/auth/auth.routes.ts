import { Router } from 'express';
import { requireAuth } from '../../middleware/auth';
import { loginRateLimiter } from '../../middleware/rateLimit';
import { getCsrfToken, getMe, login, logout, updateOwnPassword } from './auth.controller';

const router = Router();

router.get('/csrf-token', getCsrfToken);
router.post('/login', loginRateLimiter, login);
router.post('/logout', logout);
router.get('/me', requireAuth, getMe);
router.post('/change-password', requireAuth, updateOwnPassword);

export const authRouter = router;
