import { EventStatus } from '@prisma/client';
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

export const listEventsQuerySchema = z.object({
  category: z.string().trim().max(60).optional(),
  isPublic: z
    .enum(['true', 'false'])
    .transform((v) => v === 'true')
    .optional(),
  search: z.string().trim().max(100).optional(),
});

export const createEventSchema = z.object({
  title: z.string().trim().min(2, 'Event title is required').max(140),
  description: optionalTrimmed(800),
  category: z.string().trim().min(2, 'Event category is required').max(60),
  eventDate: z.coerce.date(),
  venue: optionalTrimmed(140),
  reportSummary: optionalTrimmed(2000),
  outcomes: optionalTrimmed(1000),
  status: z.nativeEnum(EventStatus).default(EventStatus.PUBLISHED),
  isPublic: z.boolean().default(false),
  isFeatured: z.boolean().default(false),
});

export const updateEventSchema = z.object({
  title: z.string().trim().min(2).max(140).optional(),
  description: nullableTrimmed(800),
  category: z.string().trim().min(2).max(60).optional(),
  eventDate: z.coerce.date().optional(),
  venue: nullableTrimmed(140),
  reportSummary: nullableTrimmed(2000),
  outcomes: nullableTrimmed(1000),
  status: z.nativeEnum(EventStatus).optional(),
  isPublic: z.boolean().optional(),
  isFeatured: z.boolean().optional(),
});

export const addEventParticipantSchema = z.object({
  cadetId: z.string().trim().min(1, 'Cadet is required'),
  role: optionalTrimmed(80),
  attended: z.boolean().default(false),
  achievementNote: optionalTrimmed(300),
});

export const updateEventParticipantSchema = z.object({
  role: nullableTrimmed(80),
  attended: z.boolean().optional(),
  achievementNote: nullableTrimmed(300),
});
