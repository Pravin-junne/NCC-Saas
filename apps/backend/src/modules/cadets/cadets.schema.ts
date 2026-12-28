import { CadetStatus, NccWing } from '@prisma/client';
import { z } from 'zod';

const optionalTrimmedString = (max: number) =>
  z.preprocess(
    (val) => (val === null || (typeof val === 'string' && val.trim() === '') ? undefined : val),
    z.string().trim().max(max).optional(),
  );

const nullableTrimmedString = (max: number) =>
  z.preprocess(
    (val) => (typeof val === 'string' && val.trim() === '' ? null : val),
    z.string().trim().max(max).nullable().optional(),
  );

const optionalNullableDate = z.preprocess(
  (val) => (val === '' || val === null || val === undefined ? null : val),
  z.coerce.date().nullable().optional(),
);

export const passportPhotoSchema = z.object({
  fileName: z.string().trim().min(1, 'File name is required').max(160),
  mimeType: z.string().trim().min(3, 'MIME type is required').max(100),
  contentBase64: z.string().min(10, 'Passport image payload is required'),
});

export const listCadetsQuerySchema = z.object({
  search: z.string().trim().max(100).optional(),
  status: z.nativeEnum(CadetStatus).optional(),
  wing: z.nativeEnum(NccWing).optional(),
  batchId: z.string().trim().min(1).optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
});

export const createCadetSchema = z.object({
  registrationNumber: z
    .string()
    .trim()
    .min(3, 'Registration number must be at least 3 characters')
    .max(40)
    .transform((v) => v.toUpperCase()),
  fullName: z.string().trim().min(2, 'Full name is required').max(120),
  wing: z.nativeEnum(NccWing),
  division: optionalTrimmedString(60),
  rank: z.string().trim().min(1).max(60).default('Cadet'),
  batchId: nullableTrimmedString(64),
  dateOfBirth: optionalNullableDate,
  gender: optionalTrimmedString(30),
  email: z.preprocess(
    (val) => (val === null || (typeof val === 'string' && val.trim() === '') ? undefined : val),
    z.string().trim().email('Enter a valid email address').toLowerCase().optional(),
  ),
  contactNumber: optionalTrimmedString(25),
  address: optionalTrimmedString(400),
  collegeName: optionalTrimmedString(160),
  guardianName: optionalTrimmedString(120),
  guardianContact: optionalTrimmedString(25),
  educationDetails: optionalTrimmedString(250),
  bloodGroup: optionalTrimmedString(12),
  remarks: optionalTrimmedString(500),
  passportPhoto: passportPhotoSchema.optional().nullable(),
});

export const updateCadetSchema = z.object({
  fullName: z.string().trim().min(2).max(120).optional(),
  wing: z.nativeEnum(NccWing).optional(),
  division: nullableTrimmedString(60),
  rank: z.string().trim().min(1).max(60).optional(),
  status: z.nativeEnum(CadetStatus).optional(),
  batchId: nullableTrimmedString(64),
  dateOfBirth: optionalNullableDate,
  gender: nullableTrimmedString(30),
  email: z.preprocess(
    (val) => (typeof val === 'string' && val.trim() === '' ? null : val),
    z.string().trim().email('Enter a valid email address').toLowerCase().nullable().optional(),
  ),
  contactNumber: nullableTrimmedString(25),
  address: nullableTrimmedString(400),
  collegeName: nullableTrimmedString(160),
  guardianName: nullableTrimmedString(120),
  guardianContact: nullableTrimmedString(25),
  educationDetails: nullableTrimmedString(250),
  bloodGroup: nullableTrimmedString(12),
  remarks: nullableTrimmedString(500),
  passportPhoto: passportPhotoSchema.optional().nullable(),
  removePhoto: z.boolean().optional(),
});
