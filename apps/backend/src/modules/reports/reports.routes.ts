import { Router } from 'express';
import { requireAuth, requirePermission, requireUnitContext } from '../../middleware/auth';
import { exportReportsCsv, getReportsOverview } from './reports.controller';

const router = Router();

router.use(requireAuth, requireUnitContext, requirePermission('reports.view'));

/**
 * @openapi
 * /reports/overview:
 *   get:
 *     summary: Get unit attendance, batch, camp, and certificate reports
 *     tags: [Reports]
 *     responses:
 *       200:
 *         description: Reports overview retrieved successfully
 */
router.get('/overview', getReportsOverview);
router.get('/export', exportReportsCsv);

export const reportsRouter = router;
