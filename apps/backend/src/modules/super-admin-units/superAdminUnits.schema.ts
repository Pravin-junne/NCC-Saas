import { NccWing, UnitStatus } from '@prisma/client';
import { z } from 'zod';

export const listSuperAdminUnitsQuerySchema = z.object({
  status: z.nativeEnum(UnitStatus).optional(),
  wing: z.nativeEnum(NccWing).optional(),
  search: z.string().trim().max(100).optional(),
});

export const verifyUnitSchema = z.object({
  decision: z.enum(['APPROVED', 'REJECTED']),
  remarks: z.string().trim().max(500).optional(),
});

export const updateUnitStatusSchema = z.object({
  status: z.enum([UnitStatus.APPROVED, UnitStatus.SUSPENDED, UnitStatus.INACTIVE]),
  remarks: z.string().trim().max(500).optional(),
});
