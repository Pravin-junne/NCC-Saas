import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import swaggerUi from 'swagger-ui-express';
import { env } from './config/env';
import { createSessionMiddleware } from './config/session';
import { swaggerSpec } from './config/swagger';
import { csrfProtection } from './middleware/csrf';
import { apiRateLimiter } from './middleware/rateLimit';
import { healthRouter } from './modules/health/health.routes';
import { publicRouter } from './modules/public/public.routes';
import { authRouter } from './modules/auth/auth.routes';
import { permissionsRouter } from './modules/permissions/permissions.routes';
import { usersRouter } from './modules/users/users.routes';
import { dashboardRouter } from './modules/dashboard/dashboard.routes';
import { batchesRouter } from './modules/batches/batches.routes';
import { cadetsRouter } from './modules/cadets/cadets.routes';
import { paradesRouter } from './modules/parades/parades.routes';
import { campsRouter } from './modules/camps/camps.routes';
import { certificatesRouter } from './modules/certificates/certificates.routes';
import { eventsRouter } from './modules/events/events.routes';
import { libraryRouter } from './modules/library/library.routes';
import { noticesRouter } from './modules/notices/notices.routes';
import { reportsRouter } from './modules/reports/reports.routes';
import { websiteAdminRouter } from './modules/website-admin/websiteAdmin.routes';
import { superAdminWebsitesRouter } from './modules/super-admin-websites/superAdminWebsites.routes';
import { superAdminUnitsRouter } from './modules/super-admin-units/superAdminUnits.routes';
import {
  billingRouter,
  paymentsRouter,
  superAdminBillingRouter,
} from './modules/billing/billing.routes';
import { superAdminSupportRouter, supportRouter } from './modules/support/support.routes';
import { notFoundHandler } from './middleware/notFound';
import { errorHandler } from './middleware/errorHandler';

export function createApp() {
  const app = express();

  app.set('trust proxy', 1);

  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: 'cross-origin' },
    }),
  );

  app.use(
    cors({
      origin: (origin, callback) => {
        if (!origin || env.corsOrigins.includes(origin)) {
          callback(null, true);
          return;
        }
        callback(new Error('Origin not allowed by CORS'));
      },
      credentials: true,
    }),
  );

  app.use('/api/v1/payments/webhook', express.text({ type: 'application/json', limit: '1mb' }));
  app.use('/api/v1/library', express.json({ limit: '10mb' }));
  app.use('/api/v1/website', express.json({ limit: '10mb' }));
  app.use('/api/v1/cadets', express.json({ limit: '10mb' }));
  app.use('/api/v1/public/units/register', express.json({ limit: '10mb' }));
  app.use(express.json({ limit: '2mb' }));
  app.use(express.urlencoded({ extended: true }));
  app.use(cookieParser());
  app.use(createSessionMiddleware());
  app.use('/api/v1', apiRateLimiter);
  app.use(csrfProtection);

  app.use('/api/docs', swaggerUi.serve, swaggerUi.setup(swaggerSpec));
  app.use('/api/v1/health', healthRouter);
  app.use('/api/v1/public', publicRouter);
  app.use('/api/v1/auth', authRouter);
  app.use('/api/v1/permissions', permissionsRouter);
  app.use('/api/v1/users', usersRouter);
  app.use('/api/v1/dashboard', dashboardRouter);
  app.use('/api/v1/batches', batchesRouter);
  app.use('/api/v1/cadets', cadetsRouter);
  app.use('/api/v1/parades', paradesRouter);
  app.use('/api/v1/camps', campsRouter);
  app.use('/api/v1/certificates', certificatesRouter);
  app.use('/api/v1/events', eventsRouter);
  app.use('/api/v1/library', libraryRouter);
  app.use('/api/v1/notices', noticesRouter);
  app.use('/api/v1/reports', reportsRouter);
  app.use('/api/v1/website', websiteAdminRouter);
  app.use('/api/v1/super-admin/websites', superAdminWebsitesRouter);
  app.use('/api/v1/super-admin/units', superAdminUnitsRouter);
  app.use('/api/v1/billing', billingRouter);
  app.use('/api/v1/payments', paymentsRouter);
  app.use('/api/v1/super-admin/billing', superAdminBillingRouter);
  app.use('/api/v1/support', supportRouter);
  app.use('/api/v1/super-admin/support', superAdminSupportRouter);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
