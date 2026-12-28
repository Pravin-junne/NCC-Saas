import { CertificateCategory, CertificateResult } from '@prisma/client';
import { z } from 'zod';

const optionalTrimmed = (max: number) =>
  z.preprocess(
    (val) => (val === null || (typeof val === 'string' && val.trim() === '') ? undefined : val),
    z.string().trim().max(max).optional(),
  );

const nullableTrimmed = (max: number) =>
  z.preprocess(
    (val) => (typeof val === 'string' && val.trim() === '' ? null : val),
    z.string().trim().max(max).nullable().optional(),
  );

const optionalNullableDate = z.preprocess(
  (val) => (val === '' || val === null || val === undefined ? null : val),
  z.coerce.date().nullable().optional(),
);

export const listCertificatesQuerySchema = z.object({
  category: z.nativeEnum(CertificateCategory).optional(),
  customCategory: z.string().trim().max(80).optional(),
  result: z.nativeEnum(CertificateResult).optional(),
  cadetId: z.string().trim().min(1).optional(),
  search: z.string().trim().max(100).optional(),
});

export const createCertificateSchema = z.object({
  cadetId: z.string().trim().min(1, 'Cadet is required'),
  category: z.nativeEnum(CertificateCategory),
  customCategory: optionalTrimmed(80),
  examName: z.string().trim().min(2, 'Exam name is required').max(140),
  examDate: optionalNullableDate,
  certificateNumber: optionalTrimmed(80),
  result: z.nativeEnum(CertificateResult).default(CertificateResult.PENDING),
  issueDate: optionalNullableDate,
  remarks: optionalTrimmed(500),
});

export const updateCertificateSchema = z.object({
  category: z.nativeEnum(CertificateCategory).optional(),
  customCategory: nullableTrimmed(80),
  examName: z.string().trim().min(2).max(140).optional(),
  examDate: optionalNullableDate,
  certificateNumber: nullableTrimmed(80),
  result: z.nativeEnum(CertificateResult).optional(),
  issueDate: optionalNullableDate,
  remarks: nullableTrimmed(500),
});

export const certificateCategoryOptionSchema = z.object({
  name: z.string().trim().min(2, 'Category name must be at least 2 characters').max(80),
});
