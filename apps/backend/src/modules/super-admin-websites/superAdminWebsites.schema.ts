import { SlugRequestStatus, WebsiteStatus } from '@prisma/client';
import { z } from 'zod';

export const updateUnitWebsiteStatusSchema = z.object({
  status: z.nativeEnum(WebsiteStatus),
});

export const reviewSlugRequestSchema = z.object({
  decision: z.enum([SlugRequestStatus.APPROVED, SlugRequestStatus.REJECTED]),
  remarks: z.string().trim().max(400).optional(),
});

export const updatePlatformWebsiteSettingsSchema = z.object({
  defaultTemplate: z
    .enum([
      'classic-navy',
      'modern-slate',
      'heritage-crest',
      'army-crimson',
      'naval-cobalt',
      'air-azure',
    ])
    .optional(),
  customDomainsEnabled: z.boolean().optional(),
  allowPublicIndexingByDefault: z.boolean().optional(),
  moderationPolicyNote: z.string().trim().max(1000).nullable().optional(),
});
