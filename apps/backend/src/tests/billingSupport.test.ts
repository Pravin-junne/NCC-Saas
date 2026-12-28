import { beforeEach, describe, expect, it, vi } from 'vitest';
import request from 'supertest';
import argon2 from 'argon2';
import {
  InvoiceStatus,
  PaymentStatus,
  RoleName,
  SubscriptionStatus,
  TicketPriority,
  TicketStatus,
  UnitStatus,
} from '@prisma/client';
import { createApp } from '../app';
import { prisma } from '../config/prisma';

vi.mock('../config/prisma', () => ({
  prisma: {
    $queryRaw: vi.fn(),
    $disconnect: vi.fn(),
    $transaction: vi.fn(),
    user: {
      findUnique: vi.fn(),
      update: vi.fn(),
      count: vi.fn(),
    },
    auditLog: {
      create: vi.fn(),
      count: vi.fn(),
      findMany: vi.fn(),
    },
    subscriptionPlan: {
      findMany: vi.fn(),
      findFirst: vi.fn(),
      findUnique: vi.fn(),
      update: vi.fn(),
    },
    subscription: {
      findFirst: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
    },
    cadetEnrollment: {
      count: vi.fn(),
    },
    fileMetadata: {
      aggregate: vi.fn(),
    },
    invoice: {
      findMany: vi.fn(),
      findFirst: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
    },
    payment: {
      findMany: vi.fn(),
      findFirst: vi.fn(),
      findUnique: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
      aggregate: vi.fn(),
    },
    supportTicket: {
      findMany: vi.fn(),
      findUnique: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
    },
  },
}));

async function loginAs(
  app: ReturnType<typeof createApp>,
  opts: { id: string; email: string; role: RoleName; unitId: string | null },
) {
  const password = 'BillingTestPassword!2026';
  const passwordHash = await argon2.hash(password);
  const record = {
    id: opts.id,
    email: opts.email,
    passwordHash,
    fullName: 'Billing Tester',
    isActive: true,
    deletedAt: null,
    unitId: opts.unitId,
    role: { id: `role-${opts.role}`, name: opts.role },
    unit: opts.unitId
      ? {
          id: opts.unitId,
          name: 'Demo Unit',
          slug: 'demo-unit',
          status: UnitStatus.APPROVED,
          deletedAt: null,
        }
      : null,
    permissions: [],
    operatorAssignments: [],
  };

  vi.mocked(prisma.user.findUnique).mockResolvedValue(record as never);
  vi.mocked(prisma.user.update).mockResolvedValue(record as never);
  vi.mocked(prisma.auditLog.create).mockResolvedValue({} as never);

  const agent = request.agent(app);
  const csrfRes = await agent.get('/api/v1/auth/csrf-token');
  const csrfToken = csrfRes.body.data.csrfToken as string;

  const loginRes = await agent
    .post('/api/v1/auth/login')
    .set('X-CSRF-Token', csrfToken)
    .send({ email: opts.email, password });

  expect(loginRes.status).toBe(200);
  return { agent, csrfToken: loginRes.body.data.csrfToken as string };
}

describe('Billing, Razorpay Checkout, Invoices, Support & Audit Logs', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('blocks OPERATOR from billing/support and handles paid plan checkout + verification for ADMIN', async () => {
    const app = createApp();
    const { agent: opAgent } = await loginAs(app, {
      id: 'op-1',
      email: 'op@unit1.in',
      role: RoleName.OPERATOR,
      unitId: 'unit-1',
    });

    const opBilling = await opAgent.get('/api/v1/billing/overview');
    expect(opBilling.status).toBe(403);
    expect(opBilling.body.error.code).toBe('FORBIDDEN_ROLE');

    const opSupport = await opAgent.get('/api/v1/support/tickets');
    expect(opSupport.status).toBe(403);

    const { agent: adminAgent, csrfToken: adminCsrf } = await loginAs(app, {
      id: 'admin-1',
      email: 'admin@unit1.in',
      role: RoleName.ADMIN,
      unitId: 'unit-1',
    });

    vi.mocked(prisma.subscriptionPlan.findFirst).mockResolvedValueOnce({
      id: 'plan-pro',
      code: 'PROFESSIONAL',
      name: 'Professional',
      priceInPaise: 99900,
      billingCycleDays: 30,
      isActive: true,
    } as never);
    vi.mocked(prisma.subscription.findFirst).mockResolvedValueOnce({
      id: 'sub-1',
      unitId: 'unit-1',
      planId: 'plan-starter',
      status: SubscriptionStatus.ACTIVE,
    } as never);

    vi.mocked(prisma.$transaction).mockImplementationOnce(async (cb) => {
      const tx = {
        invoice: {
          create: vi.fn().mockResolvedValue({
            id: 'inv-1',
            invoiceNumber: 'NCC-INV-20261226-ABCD',
            totalInPaise: 99900,
            status: InvoiceStatus.ISSUED,
          }),
        },
        payment: {
          create: vi.fn().mockResolvedValue({
            id: 'pay-1',
            status: PaymentStatus.CREATED,
          }),
        },
      };
      return (cb as (tx: unknown) => Promise<unknown>)(tx);
    });

    const checkoutRes = await adminAgent
      .post('/api/v1/billing/checkout')
      .set('X-CSRF-Token', adminCsrf)
      .send({ planId: 'plan-pro' });

    expect(checkoutRes.status).toBe(201);
    expect(checkoutRes.body.data.mode).toBe('sandbox');
    const orderId = checkoutRes.body.data.order.orderId as string;
    expect(orderId).toMatch(/^order_dev_/);

    vi.mocked(prisma.payment.findFirst).mockResolvedValueOnce({
      id: 'pay-1',
      unitId: 'unit-1',
      subscriptionId: 'sub-1',
      invoiceId: 'inv-1',
      razorpayOrderId: orderId,
      status: PaymentStatus.CREATED,
      subscription: { plan: { billingCycleDays: 30 } },
    } as never);

    vi.mocked(prisma.$transaction).mockImplementationOnce(async (cb) => {
      const tx = {
        payment: {
          update: vi.fn().mockResolvedValue({
            id: 'pay-1',
            status: PaymentStatus.CAPTURED,
          }),
        },
        invoice: { update: vi.fn().mockResolvedValue({}) },
        subscription: { update: vi.fn().mockResolvedValue({}) },
      };
      return (cb as (tx: unknown) => Promise<unknown>)(tx);
    });

    const verifyRes = await adminAgent
      .post('/api/v1/billing/verify-payment')
      .set('X-CSRF-Token', adminCsrf)
      .send({
        razorpayOrderId: orderId,
        razorpayPaymentId: 'pay_dev_12345',
        razorpaySignature: 'sandbox_verified',
      });

    expect(verifyRes.status).toBe(200);
    expect(verifyRes.body.data.payment.status).toBe(PaymentStatus.CAPTURED);
  });

  it('prevents cross-tenant invoice downloads and generates valid PDF for unit invoice', async () => {
    const app = createApp();
    const { agent } = await loginAs(app, {
      id: 'admin-1',
      email: 'admin@unit1.in',
      role: RoleName.ADMIN,
      unitId: 'unit-1',
    });

    vi.mocked(prisma.invoice.findFirst).mockResolvedValueOnce(null);
    const missingRes = await agent.get('/api/v1/billing/invoices/inv-other-unit/download');
    expect(missingRes.status).toBe(404);

    vi.mocked(prisma.invoice.findFirst).mockResolvedValueOnce({
      id: 'inv-1',
      invoiceNumber: 'NCC-INV-20261226-0001',
      amountInPaise: 99900,
      taxInPaise: 0,
      totalInPaise: 99900,
      status: InvoiceStatus.PAID,
      issuedAt: new Date('2026-12-26'),
      paidAt: new Date('2026-12-26'),
      unit: { name: 'Demo Unit', institutionName: 'Demo College' },
      subscription: { plan: { name: 'Professional' } },
    } as never);

    const pdfRes = await agent.get('/api/v1/billing/invoices/inv-1/download');
    expect(pdfRes.status).toBe(200);
    expect(pdfRes.headers['content-type']).toContain('application/pdf');
    expect(pdfRes.body.toString('utf8')).toContain('%PDF-1.4');
  });

  it('handles Razorpay webhook idempotently without CSRF token', async () => {
    const app = createApp();
    vi.mocked(prisma.payment.findUnique).mockResolvedValueOnce({ id: 'pay-existing' } as never);

    const res = await request(app)
      .post('/api/v1/payments/webhook')
      .set('Content-Type', 'application/json')
      .set('x-razorpay-event-id', 'evt_123')
      .send(JSON.stringify({ event: 'payment.captured' }));

    expect(res.status).toBe(200);
    expect(res.body.data.idempotentDuplicate).toBe(true);
  });

  it('supports Unit Admin ticket creation and Super Admin resolution + audit log explorer', async () => {
    const app = createApp();
    const { agent: adminAgent, csrfToken: adminCsrf } = await loginAs(app, {
      id: 'admin-1',
      email: 'admin@unit1.in',
      role: RoleName.ADMIN,
      unitId: 'unit-1',
    });

    vi.mocked(prisma.supportTicket.create).mockResolvedValueOnce({
      id: 'tkt-1',
      unitId: 'unit-1',
      subject: 'Need storage quota increase',
      category: 'Billing',
      priority: TicketPriority.HIGH,
      status: TicketStatus.OPEN,
    } as never);

    const createTkt = await adminAgent
      .post('/api/v1/support/tickets')
      .set('X-CSRF-Token', adminCsrf)
      .send({
        subject: 'Need storage quota increase',
        description: 'We are uploading RDC gallery photos and need more quota.',
        category: 'Billing',
        priority: TicketPriority.HIGH,
      });
    expect(createTkt.status).toBe(201);

    const deniedAudit = await adminAgent.get('/api/v1/super-admin/support/audit-logs');
    expect(deniedAudit.status).toBe(403);

    const { agent: superAgent, csrfToken: superCsrf } = await loginAs(app, {
      id: 'super-1',
      email: 'super@nccsaas.local',
      role: RoleName.SUPER_ADMIN,
      unitId: null,
    });

    vi.mocked(prisma.supportTicket.findUnique).mockResolvedValueOnce({
      id: 'tkt-1',
      unitId: 'unit-1',
      status: TicketStatus.OPEN,
    } as never);
    vi.mocked(prisma.supportTicket.update).mockResolvedValueOnce({
      id: 'tkt-1',
      unitId: 'unit-1',
      status: TicketStatus.RESOLVED,
    } as never);

    const resolveRes = await superAgent
      .patch('/api/v1/super-admin/support/tickets/tkt-1')
      .set('X-CSRF-Token', superCsrf)
      .send({ status: TicketStatus.RESOLVED });
    expect(resolveRes.status).toBe(200);
    expect(resolveRes.body.data.status).toBe(TicketStatus.RESOLVED);

    vi.mocked(prisma.auditLog.count).mockResolvedValueOnce(1);
    vi.mocked(prisma.auditLog.findMany).mockResolvedValueOnce([
      {
        id: 'log-1',
        action: 'SUPPORT_TICKET_UPDATED',
        entityType: 'SupportTicket',
        createdAt: new Date(),
        unit: { id: 'unit-1', name: 'Demo Unit', slug: 'demo-unit' },
        actor: { id: 'super-1', fullName: 'Super Admin', email: 'super@nccsaas.local' },
      },
    ] as never);

    const auditRes = await superAgent.get('/api/v1/super-admin/support/audit-logs');
    expect(auditRes.status).toBe(200);
    expect(auditRes.body.data.items).toHaveLength(1);
  });
});
