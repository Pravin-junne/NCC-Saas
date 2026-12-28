import { BatchStatus } from '@prisma/client';
import { z } from 'zod';

export const listBatchesQuerySchema = z.object({
  status: z.nativeEnum(BatchStatus).optional(),
  search: z.string().trim().max(100).optional(),
});

export const createBatchSchema = z.object({
  name: z.string().trim().min(2, 'Batch name is required').max(120),
  academicYear: z.string().trim().min(4, 'Academic year is required').max(20),
  division: z.string().trim().min(2, 'Division is required').max(80),
  startDate: z.coerce.date().optional().nullable(),
  endDate: z.coerce.date().optional().nullable(),
});

export const updateBatchSchema = z.object({
  name: z.string().trim().min(2).max(120).optional(),
  academicYear: z.string().trim().min(4).max(20).optional(),
  division: z.string().trim().min(2).max(80).optional(),
  status: z.nativeEnum(BatchStatus).optional(),
  startDate: z.coerce.date().optional().nullable(),
  endDate: z.coerce.date().optional().nullable(),
});
