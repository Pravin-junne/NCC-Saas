import { z } from 'zod';

export const createOperatorSchema = z.object({
  email: z.string().trim().email('Valid email is required').toLowerCase(),
  fullName: z.string().trim().min(2, 'Full name is required').max(120),
  phone: z.string().trim().max(25).optional(),
  password: z.string().min(10, 'Password must be at least 10 characters').max(128),
  permissionCodes: z.array(z.string().trim().min(1)).default([]),
  batchIds: z.array(z.string().trim().min(1)).optional(),
});

export const updateOperatorSchema = z.object({
  fullName: z.string().trim().min(2).max(120).optional(),
  phone: z.string().trim().max(25).nullable().optional(),
  isActive: z.boolean().optional(),
  permissionCodes: z.array(z.string().trim().min(1)).optional(),
  batchIds: z.array(z.string().trim().min(1)).optional(),
});

export const resetOperatorPasswordSchema = z.object({
  newPassword: z.string().min(10, 'Password must be at least 10 characters').max(128),
});
