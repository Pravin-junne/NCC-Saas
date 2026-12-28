import { CertificateCategory, NccWing } from '@prisma/client';
import { z } from 'zod';

const paginationSchema = {
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(60).default(12),
};

export const publicCadetsQuerySchema = z.object({
  search: z.string().trim().max(100).optional(),
  batchId: z.string().trim().min(1).optional(),
  wing: z.nativeEnum(NccWing).optional(),
  rank: z.string().trim().max(60).optional(),
  ...paginationSchema,
});

export const publicGalleryQuerySchema = z.object({
  category: z.string().trim().max(80).optional(),
  ...paginationSchema,
});

export const publicStudyMaterialsQuerySchema = z.object({
  search: z.string().trim().max(100).optional(),
  category: z.string().trim().max(80).optional(),
  wing: z.nativeEnum(NccWing).optional(),
  certificateLevel: z.nativeEnum(CertificateCategory).optional(),
  ...paginationSchema,
});

export const publicEventsQuerySchema = z.object({
  category: z.string().trim().max(80).optional(),
  search: z.string().trim().max(100).optional(),
  ...paginationSchema,
});

export const publicNoticesQuerySchema = z.object({
  category: z.string().trim().max(80).optional(),
  search: z.string().trim().max(100).optional(),
  ...paginationSchema,
});

export const publicAchievementsQuerySchema = z.object({
  category: z.string().trim().max(80).optional(),
  ...paginationSchema,
});

export const publicContactSchema = z.object({
  visitorName: z.string().trim().min(2, 'Enter your name').max(120),
  visitorEmail: z.string().trim().email('Enter a valid email address').toLowerCase(),
  subject: z.string().trim().min(2, 'Enter a subject').max(160),
  message: z.string().trim().min(10, 'Message must be at least 10 characters').max(3000),
  website: z.string().max(100).optional(), // Honeypot field
});
