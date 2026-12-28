import { z } from 'zod';

export const reportsQuerySchema = z.object({
  batchId: z.string().trim().min(1).optional(),
  from: z.coerce.date().optional(),
  to: z.coerce.date().optional(),
});

export const exportReportQuerySchema = reportsQuerySchema.extend({
  type: z.enum(['attendance', 'cadets', 'certificates']).default('attendance'),
});
