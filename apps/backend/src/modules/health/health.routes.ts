import { Router, Request, Response } from 'express';
import { prisma } from '../../config/prisma';
import { env } from '../../config/env';

const router = Router();

/**
 * @openapi
 * /health:
 *   get:
 *     summary: Health check endpoint
 *     description: Verifies API server and PostgreSQL database connectivity.
 *     responses:
 *       200:
 *         description: Service is healthy
 *       503:
 *         description: Database connectivity failed
 */
router.get('/', async (_req: Request, res: Response) => {
  const checkedAt = new Date().toISOString();
  try {
    await prisma.$queryRaw`SELECT 1`;
    res.status(200).json({
      success: true,
      data: {
        status: 'healthy',
        service: env.APP_NAME,
        environment: env.NODE_ENV,
        uptimeSeconds: Math.round(process.uptime()),
        database: 'connected',
        timestamp: checkedAt,
      },
    });
  } catch {
    res.status(503).json({
      success: false,
      data: {
        status: 'degraded',
        service: env.APP_NAME,
        environment: env.NODE_ENV,
        uptimeSeconds: Math.round(process.uptime()),
        database: 'disconnected',
        timestamp: checkedAt,
      },
    });
  }
});

export const healthRouter = router;
