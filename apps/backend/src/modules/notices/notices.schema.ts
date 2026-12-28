import { NoticeStatus } from '@prisma/client';
import { z } from 'zod';

const nullableTrimmed = (max: number) =>
  z.preprocess(
    (val) => (typeof val === 'string' && val.trim() === '' ? null : val),
    z.string().trim().max(max).nullable().optional(),
  );

export const listNoticesQuerySchema = z.object({
  status: z.nativeEnum(NoticeStatus).optional(),
  category: z.string().trim().max(60).optional(),
  search: z.string().trim().max(100).optional(),
});

export const createNoticeSchema = z.object({
  title: z.string().trim().min(2, 'Notice title is required').max(160),
  content: z.string().trim().min(5, 'Notice content is required').max(4000),
  category: z.string().trim().min(2, 'Category is required').max(60),
  targetBatchId: nullableTrimmed(64),
  status: z.nativeEnum(NoticeStatus).default(NoticeStatus.PUBLISHED),
  isPinned: z.boolean().default(false),
  isPublic: z.boolean().default(false),
  expiresAt: z.coerce.date().optional().nullable(),
});

export const updateNoticeSchema = z.object({
  title: z.string().trim().min(2).max(160).optional(),
  content: z.string().trim().min(5).max(4000).optional(),
  category: z.string().trim().min(2).max(60).optional(),
  targetBatchId: nullableTrimmed(64),
  status: z.nativeEnum(NoticeStatus).optional(),
  isPinned: z.boolean().optional(),
  isPublic: z.boolean().optional(),
  expiresAt: z.coerce.date().optional().nullable(),
});
