import { CertificateCategory, NccWing } from '@prisma/client';
import { z } from 'zod';

const optionalTrimmed = (max: number) =>
  z.preprocess(
    (val) => (typeof val === 'string' && val.trim() === '' ? undefined : val),
    z.string().trim().max(max).optional(),
  );

const nullableTrimmed = (max: number) =>
  z.preprocess(
    (val) => (typeof val === 'string' && val.trim() === '' ? null : val),
    z.string().trim().max(max).nullable().optional(),
  );

export const listLibraryQuerySchema = z.object({
  category: z.string().trim().max(80).optional(),
  wing: z.nativeEnum(NccWing).optional(),
  certificateLevel: z.nativeEnum(CertificateCategory).optional(),
  search: z.string().trim().max(100).optional(),
});

export const createLibraryItemSchema = z.object({
  title: z.string().trim().min(2, 'Title is required').max(140),
  description: optionalTrimmed(600),
  category: z.string().trim().min(2, 'Category is required').max(80),
  wing: z.nativeEnum(NccWing).optional().nullable(),
  certificateLevel: z.nativeEnum(CertificateCategory).optional().nullable(),
  isPublic: z.boolean().default(false),
  fileName: z.string().trim().min(1, 'File name is required').max(180),
  mimeType: z.string().trim().min(3, 'MIME type is required').max(120),
  contentBase64: z.string().min(1, 'File content is required'),
});

export const updateLibraryItemSchema = z.object({
  title: z.string().trim().min(2).max(140).optional(),
  description: nullableTrimmed(600),
  category: z.string().trim().min(2).max(80).optional(),
  wing: z.nativeEnum(NccWing).optional().nullable(),
  certificateLevel: z.nativeEnum(CertificateCategory).optional().nullable(),
  isPublic: z.boolean().optional(),
});
