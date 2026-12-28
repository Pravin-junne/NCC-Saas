import { EventStatus, Prisma } from '@prisma/client';
import { prisma } from '../../config/prisma';
import { AppError } from '../../middleware/errorHandler';
import { AuthContext } from '../../types/express';
import { slugify } from '../../utils/slug';
import { verifyUnitCadetAccess } from '../../utils/tenantScope';

async function findUnitEventOrThrow(unitId: string, eventId: string) {
  const event = await prisma.event.findFirst({
    where: {
      id: eventId,
      unitId,
      deletedAt: null,
    },
  });

  if (!event) {
    throw new AppError('Event not found in your unit', 404, 'EVENT_NOT_FOUND');
  }

  return event;
}

export async function listUnitEvents(
  unitId: string,
  query: {
    category?: string;
    isPublic?: boolean;
    search?: string;
  },
) {
  const where: Prisma.EventWhereInput = {
    unitId,
    deletedAt: null,
    ...(query.category ? { category: { equals: query.category, mode: 'insensitive' } } : {}),
    ...(query.isPublic !== undefined ? { isPublic: query.isPublic } : {}),
    ...(query.search
      ? {
          OR: [
            { title: { contains: query.search, mode: 'insensitive' } },
            { venue: { contains: query.search, mode: 'insensitive' } },
            { category: { contains: query.search, mode: 'insensitive' } },
          ],
        }
      : {}),
  };

  const events = await prisma.event.findMany({
    where,
    include: {
      createdBy: { select: { fullName: true } },
      participants: {
        select: { attended: true },
      },
    },
    orderBy: [{ eventDate: 'desc' }, { createdAt: 'desc' }],
  });

  return events.map((ev) => ({
    id: ev.id,
    slug: ev.slug,
    title: ev.title,
    description: ev.description,
    category: ev.category,
    eventDate: ev.eventDate,
    venue: ev.venue,
    reportSummary: ev.reportSummary,
    outcomes: ev.outcomes,
    status: ev.status,
    isPublic: ev.isPublic,
    isFeatured: ev.isFeatured,
    createdByName: ev.createdBy?.fullName ?? null,
    participantCount: ev.participants.length,
    attendedCount: ev.participants.filter((p) => p.attended).length,
    createdAt: ev.createdAt,
  }));
}

export async function getUnitEventDetail(unitId: string, eventId: string) {
  const event = await findUnitEventOrThrow(unitId, eventId);

  const participants = await prisma.eventParticipant.findMany({
    where: {
      unitId,
      eventId: event.id,
      cadet: { deletedAt: null },
    },
    include: {
      cadet: {
        select: {
          id: true,
          registrationNumber: true,
          fullName: true,
          rank: true,
          wing: true,
        },
      },
    },
    orderBy: { createdAt: 'desc' },
  });

  return {
    event,
    participants,
  };
}

export async function createUnitEvent(
  unitId: string,
  actorUserId: string,
  input: {
    title: string;
    description?: string;
    category: string;
    eventDate: Date;
    venue?: string;
    reportSummary?: string;
    outcomes?: string;
    status: EventStatus;
    isPublic: boolean;
    isFeatured: boolean;
  },
) {
  const baseSlug = slugify(input.title, 'event');
  const existingSlug = await prisma.event.findFirst({
    where: { unitId, slug: baseSlug },
    select: { id: true },
  });
  const slug = existingSlug ? `${baseSlug}-${Date.now().toString(36)}` : baseSlug;

  return prisma.event.create({
    data: {
      unitId,
      slug,
      title: input.title,
      description: input.description ?? null,
      category: input.category,
      eventDate: input.eventDate,
      venue: input.venue ?? null,
      reportSummary: input.reportSummary ?? null,
      outcomes: input.outcomes ?? null,
      status: input.status,
      isPublic: input.isPublic,
      isFeatured: input.isFeatured,
      createdByUserId: actorUserId,
    },
  });
}

export async function updateUnitEvent(
  unitId: string,
  eventId: string,
  input: {
    title?: string;
    description?: string | null;
    category?: string;
    eventDate?: Date;
    venue?: string | null;
    reportSummary?: string | null;
    outcomes?: string | null;
    status?: EventStatus;
    isPublic?: boolean;
    isFeatured?: boolean;
  },
) {
  await findUnitEventOrThrow(unitId, eventId);

  return prisma.event.update({
    where: { id: eventId },
    data: {
      ...(input.title !== undefined ? { title: input.title } : {}),
      ...(input.description !== undefined ? { description: input.description } : {}),
      ...(input.category !== undefined ? { category: input.category } : {}),
      ...(input.eventDate !== undefined ? { eventDate: input.eventDate } : {}),
      ...(input.venue !== undefined ? { venue: input.venue } : {}),
      ...(input.reportSummary !== undefined ? { reportSummary: input.reportSummary } : {}),
      ...(input.outcomes !== undefined ? { outcomes: input.outcomes } : {}),
      ...(input.status !== undefined ? { status: input.status } : {}),
      ...(input.isPublic !== undefined ? { isPublic: input.isPublic } : {}),
      ...(input.isFeatured !== undefined ? { isFeatured: input.isFeatured } : {}),
    },
  });
}

export async function deleteUnitEvent(unitId: string, eventId: string) {
  await findUnitEventOrThrow(unitId, eventId);
  await prisma.event.update({
    where: { id: eventId },
    data: { deletedAt: new Date() },
  });
}

export async function addUnitEventParticipant(
  unitId: string,
  eventId: string,
  auth: AuthContext,
  input: {
    cadetId: string;
    role?: string;
    attended: boolean;
    achievementNote?: string;
  },
) {
  await findUnitEventOrThrow(unitId, eventId);
  await verifyUnitCadetAccess(unitId, input.cadetId, auth);

  const existing = await prisma.eventParticipant.findUnique({
    where: {
      eventId_cadetId: {
        eventId,
        cadetId: input.cadetId,
      },
    },
  });

  if (existing) {
    throw new AppError(
      'Cadet is already registered for this event',
      409,
      'EVENT_PARTICIPANT_CONFLICT',
    );
  }

  return prisma.eventParticipant.create({
    data: {
      unitId,
      eventId,
      cadetId: input.cadetId,
      role: input.role ?? null,
      attended: input.attended,
      achievementNote: input.achievementNote ?? null,
    },
    include: {
      cadet: {
        select: {
          id: true,
          registrationNumber: true,
          fullName: true,
          rank: true,
          wing: true,
        },
      },
    },
  });
}

export async function updateUnitEventParticipant(
  unitId: string,
  eventId: string,
  participantId: string,
  auth: AuthContext,
  input: {
    role?: string | null;
    attended?: boolean;
    achievementNote?: string | null;
  },
) {
  await findUnitEventOrThrow(unitId, eventId);

  const participant = await prisma.eventParticipant.findFirst({
    where: { id: participantId, eventId, unitId },
  });

  if (!participant) {
    throw new AppError('Event participant not found', 404, 'PARTICIPANT_NOT_FOUND');
  }

  await verifyUnitCadetAccess(unitId, participant.cadetId, auth);

  return prisma.eventParticipant.update({
    where: { id: participant.id },
    data: {
      ...(input.role !== undefined ? { role: input.role } : {}),
      ...(input.attended !== undefined ? { attended: input.attended } : {}),
      ...(input.achievementNote !== undefined ? { achievementNote: input.achievementNote } : {}),
    },
    include: {
      cadet: {
        select: {
          id: true,
          registrationNumber: true,
          fullName: true,
          rank: true,
          wing: true,
        },
      },
    },
  });
}

export async function removeUnitEventParticipant(
  unitId: string,
  eventId: string,
  participantId: string,
  auth: AuthContext,
) {
  await findUnitEventOrThrow(unitId, eventId);

  const participant = await prisma.eventParticipant.findFirst({
    where: { id: participantId, eventId, unitId },
  });

  if (!participant) {
    throw new AppError('Event participant not found', 404, 'PARTICIPANT_NOT_FOUND');
  }

  await verifyUnitCadetAccess(unitId, participant.cadetId, auth);

  await prisma.eventParticipant.delete({ where: { id: participant.id } });
}
