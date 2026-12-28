import { NextFunction, Request, Response } from 'express';
import { recordAuditLog } from '../../utils/audit';
import { checkoutSchema, updatePlanSchema, verifyPaymentSchema } from './billing.schema';
import {
  createUnitCheckout,
  downloadUnitInvoicePdf,
  getSuperAdminBillingOverview,
  getUnitBillingOverview,
  processRazorpayWebhook,
  updateSubscriptionPlanAdmin,
  verifyUnitPayment,
} from './billing.service';

export async function getBillingOverview(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const data = await getUnitBillingOverview(req.unitId!);
    res.status(200).json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

export async function postCheckout(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const parsed = checkoutSchema.parse(req.body);
    const data = await createUnitCheckout(req.unitId!, parsed.planId);

    await recordAuditLog({
      unitId: req.unitId!,
      actorUserId: req.auth!.userId,
      action: 'BILLING_CHECKOUT_INITIATED',
      entityType: 'Invoice',
      entityId: data.invoice.id,
      metadata: { planId: parsed.planId, mode: data.mode },
      req,
    });

    res.status(201).json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

export async function postVerifyPayment(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const parsed = verifyPaymentSchema.parse(req.body);
    const data = await verifyUnitPayment(req.unitId!, parsed);

    await recordAuditLog({
      unitId: req.unitId!,
      actorUserId: req.auth!.userId,
      action: 'PAYMENT_CAPTURED',
      entityType: 'Payment',
      entityId: data.payment.id,
      metadata: { orderId: parsed.razorpayOrderId },
      req,
    });

    res.status(200).json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

export async function getInvoicePdf(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const pdf = await downloadUnitInvoicePdf(req.unitId!, req.params.invoiceId);
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Content-Disposition', `attachment; filename="${pdf.fileName}"`);
    res.status(200).send(pdf.buffer);
  } catch (err) {
    next(err);
  }
}

export async function postRazorpayWebhook(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const rawBody = typeof req.body === 'string' ? req.body : JSON.stringify(req.body ?? {});
    const sig = req.get('x-razorpay-signature');
    const eventId = req.get('x-razorpay-event-id');
    const result = await processRazorpayWebhook(rawBody, sig, eventId);
    res.status(200).json({ success: true, data: result });
  } catch (err) {
    next(err);
  }
}

export async function getSuperAdminBilling(
  _req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const data = await getSuperAdminBillingOverview();
    res.status(200).json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

export async function patchSuperAdminPlan(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const parsed = updatePlanSchema.parse(req.body);
    const data = await updateSubscriptionPlanAdmin(req.params.planId, parsed);

    await recordAuditLog({
      actorUserId: req.auth!.userId,
      action: 'SUBSCRIPTION_PLAN_UPDATED',
      entityType: 'SubscriptionPlan',
      entityId: data.id,
      req,
    });

    res.status(200).json({ success: true, data });
  } catch (err) {
    next(err);
  }
}
