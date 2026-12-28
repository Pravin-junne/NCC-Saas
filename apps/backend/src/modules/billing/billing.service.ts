import crypto from 'node:crypto';
import {
  EnrollmentStatus,
  InvoiceStatus,
  PaymentStatus,
  RoleName,
  SubscriptionStatus,
} from '@prisma/client';
import { env } from '../../config/env';
import { prisma } from '../../config/prisma';
import { AppError } from '../../middleware/errorHandler';
import { generateInvoicePdf } from '../../utils/invoicePdf';

function buildInvoiceNumber(): string {
  const stamp = new Date().toISOString().slice(0, 10).replace(/-/g, '');
  const rand = crypto.randomBytes(2).toString('hex').toUpperCase();
  return `NCC-INV-${stamp}-${rand}`;
}

export async function getUnitBillingOverview(unitId: string) {
  const [subscription, plans, activeCadets, activeOperators, storageAgg, invoices, payments] =
    await Promise.all([
      prisma.subscription.findFirst({
        where: { unitId },
        include: { plan: true },
        orderBy: { createdAt: 'desc' },
      }),
      prisma.subscriptionPlan.findMany({
        where: { isActive: true },
        orderBy: { sortOrder: 'asc' },
      }),
      prisma.cadetEnrollment.count({
        where: { unitId, status: EnrollmentStatus.ACTIVE, cadet: { deletedAt: null } },
      }),
      prisma.user.count({
        where: { unitId, deletedAt: null, isActive: true, role: { name: RoleName.OPERATOR } },
      }),
      prisma.fileMetadata.aggregate({
        where: { unitId },
        _sum: { sizeBytes: true },
      }),
      prisma.invoice.findMany({
        where: { unitId },
        orderBy: { issuedAt: 'desc' },
        take: 25,
      }),
      prisma.payment.findMany({
        where: { unitId },
        orderBy: { createdAt: 'desc' },
        take: 25,
      }),
    ]);

  const storageUsedBytes = storageAgg._sum.sizeBytes ?? 0;

  return {
    subscription: subscription
      ? {
          id: subscription.id,
          status: subscription.status,
          trialEndsAt: subscription.trialEndsAt,
          currentPeriodStart: subscription.currentPeriodStart,
          currentPeriodEnd: subscription.currentPeriodEnd,
          plan: subscription.plan,
        }
      : null,
    usage: {
      activeCadets,
      activeOperators,
      storageUsedBytes,
      storageUsedMb: Number((storageUsedBytes / (1024 * 1024)).toFixed(2)),
    },
    plans,
    invoices,
    payments,
    gatewayMode: env.RAZORPAY_KEY_ID && env.RAZORPAY_KEY_SECRET ? 'razorpay' : 'sandbox',
  };
}

async function createRazorpayOrder(amountInPaise: number, receipt: string) {
  if (!env.RAZORPAY_KEY_ID || !env.RAZORPAY_KEY_SECRET) {
    return {
      orderId: `order_dev_${crypto.randomBytes(6).toString('hex')}`,
      mode: 'sandbox' as const,
      keyId: 'rzp_test_sandbox',
    };
  }

  const authHeader = Buffer.from(`${env.RAZORPAY_KEY_ID}:${env.RAZORPAY_KEY_SECRET}`).toString(
    'base64',
  );
  const response = await fetch('https://api.razorpay.com/v1/orders', {
    method: 'POST',
    headers: {
      Authorization: `Basic ${authHeader}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      amount: amountInPaise,
      currency: 'INR',
      receipt,
    }),
  });

  if (!response.ok) {
    throw new AppError('Unable to create Razorpay payment order', 502, 'RAZORPAY_ORDER_FAILED');
  }

  const payload = (await response.json()) as { id: string };
  return {
    orderId: payload.id,
    mode: 'razorpay' as const,
    keyId: env.RAZORPAY_KEY_ID,
  };
}

export async function createUnitCheckout(unitId: string, planId: string) {
  const plan = await prisma.subscriptionPlan.findFirst({
    where: { id: planId, isActive: true },
  });
  if (!plan) {
    throw new AppError('Subscription plan not found', 404, 'PLAN_NOT_FOUND');
  }

  const now = new Date();
  const periodEnd = new Date(now);
  periodEnd.setDate(periodEnd.getDate() + plan.billingCycleDays);

  let subscription = await prisma.subscription.findFirst({
    where: { unitId },
    orderBy: { createdAt: 'desc' },
  });

  if (plan.priceInPaise === 0) {
    return prisma.$transaction(async (tx) => {
      if (subscription) {
        subscription = await tx.subscription.update({
          where: { id: subscription.id },
          data: {
            planId: plan.id,
            status: SubscriptionStatus.ACTIVE,
            currentPeriodStart: now,
            currentPeriodEnd: periodEnd,
          },
        });
      } else {
        subscription = await tx.subscription.create({
          data: {
            unitId,
            planId: plan.id,
            status: SubscriptionStatus.ACTIVE,
            currentPeriodStart: now,
            currentPeriodEnd: periodEnd,
          },
        });
      }

      const invoice = await tx.invoice.create({
        data: {
          unitId,
          subscriptionId: subscription.id,
          invoiceNumber: buildInvoiceNumber(),
          amountInPaise: 0,
          taxInPaise: 0,
          totalInPaise: 0,
          status: InvoiceStatus.PAID,
          paidAt: now,
        },
      });

      return {
        activatedImmediately: true,
        mode: 'free' as const,
        subscription,
        invoice,
        order: null,
      };
    });
  }

  if (!subscription) {
    subscription = await prisma.subscription.create({
      data: {
        unitId,
        planId: plan.id,
        status: SubscriptionStatus.TRIAL,
        currentPeriodStart: now,
        currentPeriodEnd: periodEnd,
      },
    });
  }

  const invoiceNumber = buildInvoiceNumber();
  const order = await createRazorpayOrder(plan.priceInPaise, invoiceNumber);

  return prisma.$transaction(async (tx) => {
    const invoice = await tx.invoice.create({
      data: {
        unitId,
        subscriptionId: subscription!.id,
        invoiceNumber,
        amountInPaise: plan.priceInPaise,
        taxInPaise: 0,
        totalInPaise: plan.priceInPaise,
        status: InvoiceStatus.ISSUED,
        dueAt: new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000),
      },
    });

    const payment = await tx.payment.create({
      data: {
        unitId,
        subscriptionId: subscription!.id,
        invoiceId: invoice.id,
        razorpayOrderId: order.orderId,
        amountInPaise: plan.priceInPaise,
        currency: 'INR',
        status: PaymentStatus.CREATED,
      },
    });

    return {
      activatedImmediately: false,
      mode: order.mode,
      subscription,
      invoice,
      paymentId: payment.id,
      order: {
        orderId: order.orderId,
        amountInPaise: plan.priceInPaise,
        currency: 'INR',
        keyId: order.keyId,
        targetPlanId: plan.id,
        planName: plan.name,
      },
    };
  });
}

function verifyRazorpayHmac(orderId: string, paymentId: string, signature: string): boolean {
  if (!env.RAZORPAY_KEY_SECRET) {
    // Allow sandbox verification only for dev-generated orders when keys are not configured
    return orderId.startsWith('order_dev_') && signature === 'sandbox_verified';
  }
  const expected = crypto
    .createHmac('sha256', env.RAZORPAY_KEY_SECRET)
    .update(`${orderId}|${paymentId}`)
    .digest('hex');
  const providedBuf = Buffer.from(signature, 'utf8');
  const expectedBuf = Buffer.from(expected, 'utf8');
  return providedBuf.length === expectedBuf.length && crypto.timingSafeEqual(providedBuf, expectedBuf);
}

export async function verifyUnitPayment(
  unitId: string,
  input: {
    razorpayOrderId: string;
    razorpayPaymentId: string;
    razorpaySignature: string;
  },
) {
  const payment = await prisma.payment.findFirst({
    where: {
      unitId,
      razorpayOrderId: input.razorpayOrderId,
    },
    include: {
      subscription: { include: { plan: true } },
    },
  });

  if (!payment) {
    throw new AppError('Payment order not found for your unit', 404, 'PAYMENT_NOT_FOUND');
  }

  if (payment.status === PaymentStatus.CAPTURED) {
    return { alreadyCaptured: true, payment };
  }

  const validSig = verifyRazorpayHmac(
    input.razorpayOrderId,
    input.razorpayPaymentId,
    input.razorpaySignature,
  );
  if (!validSig) {
    throw new AppError('Invalid payment signature', 400, 'INVALID_PAYMENT_SIGNATURE');
  }

  const now = new Date();
  const cycleDays = payment.subscription.plan.billingCycleDays || 30;
  const periodEnd = new Date(now);
  periodEnd.setDate(periodEnd.getDate() + cycleDays);

  const updatedPayment = await prisma.$transaction(async (tx) => {
    const cap = await tx.payment.update({
      where: { id: payment.id },
      data: {
        razorpayPaymentId: input.razorpayPaymentId,
        razorpaySignature: input.razorpaySignature,
        status: PaymentStatus.CAPTURED,
        paidAt: now,
      },
    });

    if (payment.invoiceId) {
      await tx.invoice.update({
        where: { id: payment.invoiceId },
        data: { status: InvoiceStatus.PAID, paidAt: now },
      });
    }

    await tx.subscription.update({
      where: { id: payment.subscriptionId },
      data: {
        status: SubscriptionStatus.ACTIVE,
        currentPeriodStart: now,
        currentPeriodEnd: periodEnd,
      },
    });

    return cap;
  });

  return { alreadyCaptured: false, payment: updatedPayment };
}

export async function processRazorpayWebhook(
  rawBody: string,
  signatureHeader: string | undefined,
  eventIdHeader: string | undefined,
) {
  if (env.RAZORPAY_WEBHOOK_SECRET) {
    if (!signatureHeader) {
      throw new AppError('Missing webhook signature', 400, 'INVALID_WEBHOOK_SIGNATURE');
    }
    const expected = crypto
      .createHmac('sha256', env.RAZORPAY_WEBHOOK_SECRET)
      .update(rawBody)
      .digest('hex');
    const a = Buffer.from(signatureHeader, 'utf8');
    const b = Buffer.from(expected, 'utf8');
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
      throw new AppError('Invalid webhook signature', 400, 'INVALID_WEBHOOK_SIGNATURE');
    }
  }

  const payload = JSON.parse(rawBody) as {
    event?: string;
    payload?: {
      payment?: {
        entity?: {
          id?: string;
          order_id?: string;
        };
      };
    };
  };

  if (eventIdHeader) {
    const duplicate = await prisma.payment.findUnique({
      where: { webhookEventId: eventIdHeader },
      select: { id: true },
    });
    if (duplicate) {
      return { processed: true, idempotentDuplicate: true };
    }
  }

  const orderId = payload.payload?.payment?.entity?.order_id;
  const paymentId = payload.payload?.payment?.entity?.id;

  if (payload.event === 'payment.captured' && orderId && paymentId) {
    const payment = await prisma.payment.findUnique({
      where: { razorpayOrderId: orderId },
      include: { subscription: { include: { plan: true } } },
    });
    if (payment && payment.status !== PaymentStatus.CAPTURED) {
      const now = new Date();
      const cycleDays = payment.subscription.plan.billingCycleDays || 30;
      const periodEnd = new Date(now);
      periodEnd.setDate(periodEnd.getDate() + cycleDays);

      await prisma.$transaction(async (tx) => {
        await tx.payment.update({
          where: { id: payment.id },
          data: {
            razorpayPaymentId: paymentId,
            webhookEventId: eventIdHeader ?? null,
            status: PaymentStatus.CAPTURED,
            paidAt: now,
          },
        });
        if (payment.invoiceId) {
          await tx.invoice.update({
            where: { id: payment.invoiceId },
            data: { status: InvoiceStatus.PAID, paidAt: now },
          });
        }
        await tx.subscription.update({
          where: { id: payment.subscriptionId },
          data: {
            status: SubscriptionStatus.ACTIVE,
            currentPeriodStart: now,
            currentPeriodEnd: periodEnd,
          },
        });
      });
    }
  }

  return { processed: true, idempotentDuplicate: false };
}

export async function downloadUnitInvoicePdf(unitId: string, invoiceId: string) {
  const invoice = await prisma.invoice.findFirst({
    where: { id: invoiceId, unitId },
    include: {
      unit: { select: { name: true, institutionName: true } },
      subscription: { include: { plan: { select: { name: true } } } },
    },
  });

  if (!invoice) {
    throw new AppError('Invoice not found in your unit', 404, 'INVOICE_NOT_FOUND');
  }

  const buffer = generateInvoicePdf({
    invoiceNumber: invoice.invoiceNumber,
    unitName: invoice.unit.name,
    institutionName: invoice.unit.institutionName,
    planName: invoice.subscription.plan.name,
    amountInPaise: invoice.amountInPaise,
    taxInPaise: invoice.taxInPaise,
    totalInPaise: invoice.totalInPaise,
    status: invoice.status,
    issuedAt: invoice.issuedAt,
    paidAt: invoice.paidAt,
  });

  return {
    fileName: `${invoice.invoiceNumber}.pdf`,
    buffer,
  };
}

export async function getSuperAdminBillingOverview() {
  const [plans, payments, invoices, revenueAgg] = await Promise.all([
    prisma.subscriptionPlan.findMany({
      orderBy: { sortOrder: 'asc' },
      include: {
        _count: {
          select: {
            subscriptions: {
              where: { status: { in: [SubscriptionStatus.ACTIVE, SubscriptionStatus.TRIAL] } },
            },
          },
        },
      },
    }),
    prisma.payment.findMany({
      orderBy: { createdAt: 'desc' },
      take: 30,
      include: { unit: { select: { name: true } } },
    }),
    prisma.invoice.findMany({
      orderBy: { issuedAt: 'desc' },
      take: 30,
      include: { unit: { select: { name: true } } },
    }),
    prisma.payment.aggregate({
      where: { status: PaymentStatus.CAPTURED },
      _sum: { amountInPaise: true },
    }),
  ]);

  return {
    totalRevenueInPaise: revenueAgg._sum.amountInPaise ?? 0,
    plans: plans.map((p) => ({
      ...p,
      activeSubscribers: p._count.subscriptions,
    })),
    payments,
    invoices,
  };
}

export async function updateSubscriptionPlanAdmin(
  planId: string,
  input: Record<string, unknown>,
) {
  const existing = await prisma.subscriptionPlan.findUnique({ where: { id: planId } });
  if (!existing) {
    throw new AppError('Subscription plan not found', 404, 'PLAN_NOT_FOUND');
  }
  return prisma.subscriptionPlan.update({
    where: { id: planId },
    data: input,
  });
}
