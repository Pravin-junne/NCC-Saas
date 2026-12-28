import { CampCategory, CampStatus, ParticipantApprovalStatus } from '@prisma/client';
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

export const listCampsQuerySchema = z.object({
  status: z.nativeEnum(CampStatus).optional(),
  category: z.nativeEnum(CampCategory).optional(),
  search: z.string().trim().max(100).optional(),
});

export const createCampSchema = z.object({
  name: z.string().trim().min(2, 'Camp name is required').max(140),
  category: z.nativeEnum(CampCategory),
  customType: optionalTrimmed(80),
  location: z.string().trim().min(2, 'Camp location is required').max(140),
  startDate: z.coerce.date(),
  endDate: z.coerce.date(),
  capacity: z.preprocess(
    (val) => (val === '' || val === null || val === undefined ? null : Number(val)),
    z.number().int().min(1).max(5000).nullable().optional(),
  ),
  description: optionalTrimmed(600),
  status: z.nativeEnum(CampStatus).optional(),
});

export const updateCampSchema = z.object({
  name: z.string().trim().min(2).max(140).optional(),
  category: z.nativeEnum(CampCategory).optional(),
  customType: nullableTrimmed(80),
  location: z.string().trim().min(2).max(140).optional(),
  startDate: z.coerce.date().optional(),
  endDate: z.coerce.date().optional(),
  capacity: z.preprocess(
    (val) => (val === '' || val === null ? null : val === undefined ? undefined : Number(val)),
    z.number().int().min(1).max(5000).nullable().optional(),
  ),
  description: nullableTrimmed(600),
  status: z.nativeEnum(CampStatus).optional(),
});

export const addCampParticipantSchema = z.object({
  cadetId: z.string().trim().min(1, 'Cadet is required'),
  remarks: optionalTrimmed(300),
});

export const updateCampParticipantSchema = z.object({
  nominationStatus: z.nativeEnum(ParticipantApprovalStatus).optional(),
  attended: z.boolean().optional(),
  completed: z.boolean().optional(),
  remarks: nullableTrimmed(300),
});
