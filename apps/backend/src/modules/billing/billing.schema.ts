import { z } from 'zod';

export const checkoutSchema = z.object({
  planId: z.string().trim().min(1, 'Plan is required'),
});

export const verifyPaymentSchema = z.object({
  razorpayOrderId: z.string().trim().min(1),
  razorpayPaymentId: z.string().trim().min(1),
  razorpaySignature: z.string().trim().min(1),
});

export const updatePlanSchema = z.object({
  name: z.string().trim().min(2).max(100).optional(),
  description: z.string().trim().max(400).nullable().optional(),
  priceInPaise: z.number().int().min(0).max(50000000).optional(),
  billingCycleDays: z.number().int().min(1).max(3650).optional(),
  maxCadets: z.number().int().min(1).max(100000).optional(),
  maxOperators: z.number().int().min(1).max(500).optional(),
  storageQuotaMb: z.number().int().min(50).max(1048576).optional(),
  isActive: z.boolean().optional(),
});
