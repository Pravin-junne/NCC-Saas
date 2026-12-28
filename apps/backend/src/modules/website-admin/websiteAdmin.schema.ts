import { ContactSubmissionStatus, WebsiteStatus } from '@prisma/client';
import { z } from 'zod';

const nullableTrimmed = (max: number) =>
  z.preprocess(
    (val) => (typeof val === 'string' && val.trim() === '' ? null : val),
    z.string().trim().max(max).nullable().optional(),
  );

const optionalNullableDate = z.preprocess(
  (val) => (val === '' || val === null || val === undefined ? null : val),
  z.coerce.date().nullable().optional(),
);

export const navItemSchema = z.object({
  key: z.string().trim().min(1).max(40),
  label: z.string().trim().min(1).max(60),
  enabled: z.boolean(),
  order: z.number().int().min(1).max(20),
});

export const updateWebsiteSettingsSchema = z.object({
  status: z.enum([WebsiteStatus.DRAFT, WebsiteStatus.PUBLISHED]).optional(),
  templateKey: z
    .enum([
      'classic-navy',
      'modern-slate',
      'heritage-crest',
      'army-crimson',
      'naval-cobalt',
      'air-azure',
    ])
    .optional(),
  siteTitle: z.string().trim().min(2).max(160).optional(),
  tagline: nullableTrimmed(200),
  welcomeMessage: nullableTrimmed(2000),
  aboutIntro: nullableTrimmed(3000),
  aboutHistory: nullableTrimmed(4000),
  objectives: nullableTrimmed(2000),
  trainingHighlights: nullableTrimmed(2000),
  anoProfileName: nullableTrimmed(120),
  anoProfileRank: nullableTrimmed(80),
  anoProfileBio: nullableTrimmed(1200),
  showAnoProfile: z.boolean().optional(),
  showContactPhone: z.boolean().optional(),
  showContactEmail: z.boolean().optional(),
  publicEmail: z.preprocess(
    (val) => (typeof val === 'string' && val.trim() === '' ? null : val),
    z.string().trim().email().nullable().optional(),
  ),
  publicPhone: nullableTrimmed(30),
  publicAddress: nullableTrimmed(400),
  mapLocationUrl: nullableTrimmed(500),
  metaTitle: nullableTrimmed(160),
  metaDescription: nullableTrimmed(320),
  allowIndexing: z.boolean().optional(),
  cadetDirectoryEnabled: z.boolean().optional(),
  navigationConfig: z.array(navItemSchema).min(1).max(12).optional(),
});

export const uploadBrandingSchema = z.object({
  slot: z.enum(['logo', 'favicon', 'banner', 'ogImage']),
  fileName: z.string().trim().min(1).max(180),
  mimeType: z.string().trim().min(3).max(120),
  contentBase64: z.string().min(1),
});

export const requestSlugChangeSchema = z.object({
  requestedSlug: z
    .string()
    .trim()
    .toLowerCase()
    .min(3, 'Slug must be at least 3 characters')
    .max(64)
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'Use lowercase letters, numbers, and hyphens only'),
  reason: nullableTrimmed(400),
});

export const registerDomainSchema = z.object({
  domain: z
    .string()
    .trim()
    .toLowerCase()
    .min(4)
    .max(180)
    .regex(/^[a-z0-9.-]+\.[a-z]{2,}$/, 'Enter a valid domain name (e.g., ncc.college.ac.in)'),
});

export const upsertCadetPublicProfileSchema = z.object({
  slug: z
    .string()
    .trim()
    .toLowerCase()
    .min(2)
    .max(80)
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'Use lowercase letters, numbers, and hyphens only')
    .optional(),
  isPublished: z.boolean(),
  isMinor: z.boolean().default(false),
  guardianConsentVerified: z.boolean().default(false),
  showRegistrationNumber: z.boolean().default(false),
  showPhoto: z.boolean().default(true),
  showBatch: z.boolean().default(true),
  showAchievements: z.boolean().default(true),
  showParticipation: z.boolean().default(true),
  shortBio: nullableTrimmed(400),
});

export const createAlbumSchema = z.object({
  title: z.string().trim().min(2).max(140),
  description: nullableTrimmed(600),
  category: z.string().trim().min(2).max(80),
  eventDate: optionalNullableDate,
  isPublic: z.boolean().default(false),
  isFeatured: z.boolean().default(false),
});

export const updateAlbumSchema = createAlbumSchema.partial().extend({
  coverImageFileId: nullableTrimmed(64),
});

export const uploadGalleryImageSchema = z.object({
  fileName: z.string().trim().min(1).max(180),
  mimeType: z.string().trim().min(3).max(120),
  contentBase64: z.string().min(1),
  caption: nullableTrimmed(240),
  isPublic: z.boolean().default(true),
});

export const updateGalleryImageSchema = z.object({
  caption: nullableTrimmed(240),
  isPublic: z.boolean().optional(),
  sortOrder: z.number().int().min(0).max(1000).optional(),
});

export const createAchievementSchema = z.object({
  cadetId: nullableTrimmed(64),
  title: z.string().trim().min(2).max(160),
  category: z.string().trim().min(2).max(80),
  level: nullableTrimmed(80),
  awardingBody: nullableTrimmed(140),
  achievedAt: optionalNullableDate,
  description: nullableTrimmed(800),
  isPublic: z.boolean().default(true),
  isFeatured: z.boolean().default(false),
});

export const updateAchievementSchema = createAchievementSchema.partial();

export const updateContactStatusSchema = z.object({
  status: z.nativeEnum(ContactSubmissionStatus),
});
