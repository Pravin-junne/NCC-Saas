import { NccWing } from '@prisma/client';
import { z } from 'zod';

export const unitRegisterSchema = z.object({
  unitName: z.string().trim().min(3, 'Unit name is required').max(140),
  institutionName: z.string().trim().min(3, 'Institution name is required').max(180),
  wing: z.nativeEnum(NccWing),
  unitType: z.string().trim().min(2, 'Unit type is required').max(80),
  address: z.string().trim().min(4, 'Address is required').max(300),
  city: z.string().trim().min(2, 'City is required').max(80),
  state: z.string().trim().min(2, 'State is required').max(80),
  pinCode: z
    .string()
    .trim()
    .regex(/^\d{6}$/, 'Enter a valid 6-digit PIN code'),
  officialEmail: z.string().trim().email('Enter a valid official unit email').toLowerCase(),
  contactNumber: z.string().trim().min(7, 'Enter a valid contact number').max(25),
  anoName: z.string().trim().min(2, 'ANO / CTO name is required').max(120),
  preferredSlug: z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'Use lowercase letters, numbers, and hyphens only')
    .min(3)
    .max(64)
    .optional()
    .or(z.literal('')),
  adminFullName: z.string().trim().min(2, 'Admin full name is required').max(120),
  adminEmail: z.string().trim().email('Enter a valid admin email').toLowerCase(),
  adminPhone: z.string().trim().max(25).optional(),
  adminPassword: z.string().min(10, 'Password must be at least 10 characters').max(128),
  planCode: z.string().trim().max(40).default('STARTER'),
  verificationDocument: z
    .object({
      fileName: z.string().trim().min(1).max(180),
      mimeType: z.string().trim().min(3).max(120),
      contentBase64: z.string().min(1),
    })
    .optional()
    .nullable(),
  website: z.string().max(100).optional(), // Honeypot spam trap
});

export type UnitRegisterInput = z.infer<typeof unitRegisterSchema>;
