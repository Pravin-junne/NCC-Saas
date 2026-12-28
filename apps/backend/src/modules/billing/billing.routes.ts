import { Router } from 'express';
import { RoleName } from '@prisma/client';
import { requireAuth, requireRole, requireUnitContext } from '../../middleware/auth';
import {
  getBillingOverview,
  getInvoicePdf,
  getSuperAdminBilling,
  patchSuperAdminPlan,
  postCheckout,
  postRazorpayWebhook,
  postVerifyPayment,
} from './billing.controller';

export const billingRouter = Router();
billingRouter.use(requireAuth, requireRole(RoleName.ADMIN), requireUnitContext);
billingRouter.get('/overview', getBillingOverview);
billingRouter.post('/checkout', postCheckout);
billingRouter.post('/verify-payment', postVerifyPayment);
billingRouter.get('/invoices/:invoiceId/download', getInvoicePdf);

export const paymentsRouter = Router();
paymentsRouter.post('/webhook', postRazorpayWebhook);

export const superAdminBillingRouter = Router();
superAdminBillingRouter.use(requireAuth, requireRole(RoleName.SUPER_ADMIN));
superAdminBillingRouter.get('/', getSuperAdminBilling);
superAdminBillingRouter.patch('/plans/:planId', patchSuperAdminPlan);
