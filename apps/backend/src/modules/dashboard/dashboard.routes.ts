import { Router, Request, Response, NextFunction } from 'express';
import { RoleName } from '@prisma/client';
import { z } from 'zod';
import { requireAuth, requireRole, requireUnitContext } from '../../middleware/auth';
import {
  getOperatorDashboardData,
  getSuperAdminDashboardData,
  getUnitDashboardData,
} from './dashboard.service';

const router = Router();

const dateFilterQuerySchema = z.object({
  from: z.coerce.date().optional(),
  to: z.coerce.date().optional(),
});

router.get(
  '/unit',
  requireAuth,
  requireRole(RoleName.ADMIN),
  requireUnitContext,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const parsed = dateFilterQuerySchema.parse(req.query);
      const data = await getUnitDashboardData(req.unitId!, parsed);
      res.status(200).json({ success: true, data });
    } catch (err) {
      next(err);
    }
  },
);

router.get(
  '/operator',
  requireAuth,
  requireRole(RoleName.OPERATOR),
  requireUnitContext,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const data = await getOperatorDashboardData(req.auth!);
      res.status(200).json({ success: true, data });
    } catch (err) {
      next(err);
    }
  },
);

router.get(
  '/super-admin',
  requireAuth,
  requireRole(RoleName.SUPER_ADMIN),
  async (_req: Request, res: Response, next: NextFunction) => {
    try {
      const data = await getSuperAdminDashboardData();
      res.status(200).json({ success: true, data });
    } catch (err) {
      next(err);
    }
  },
);

export const dashboardRouter = router;
