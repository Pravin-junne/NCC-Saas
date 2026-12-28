import { AttendanceStatus } from '@prisma/client';
import { z } from 'zod';

export const listParadesQuerySchema = z.object({
  batchId: z.string().trim().min(1).optional(),
  from: z.coerce.date().optional(),
  to: z.coerce.date().optional(),
  search: z.string().trim().max(100).optional(),
});

export const createParadeSchema = z.object({
  title: z.string().trim().min(2, 'Parade title is required').max(140),
  sessionDate: z.coerce.date(),
  batchId: z.preprocess(
    (val) => (typeof val === 'string' && val.trim() === '' ? null : val),
    z.string().trim().min(1).nullable().optional(),
  ),
  startTime: z.string().trim().max(20).optional(),
  endTime: z.string().trim().max(20).optional(),
  venue: z.string().trim().max(140).optional(),
  remarks: z.string().trim().max(500).optional(),
});

export const markAttendanceSchema = z.object({
  records: z
    .array(
      z.object({
        cadetId: z.string().trim().min(1),
        status: z.nativeEnum(AttendanceStatus),
        remarks: z.string().trim().max(250).nullable().optional(),
        correctionReason: z.string().trim().max(250).nullable().optional(),
      }),
    )
    .min(1, 'Provide at least one cadet attendance record')
    .max(500),
});
