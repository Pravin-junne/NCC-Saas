import {
  CampCategory,
  CampStatus,
  ParticipantApprovalStatus,
  Prisma,
} from '@prisma/client';
import { prisma } from '../../config/prisma';
import { AppError } from '../../middleware/errorHandler';
import { AuthContext } from '../../types/express';
import { verifyUnitCadetAccess } from '../../utils/tenantScope';

async function findUnitCampOrThrow(unitId: string, campId: string) {
  const camp = await prisma.camp.findFirst({
    where: {
      id: campId,
      unitId,
      deletedAt: null,
    },
  });

  if (!camp) {
    throw new AppError('Camp not found in your unit', 404, 'CAMP_NOT_FOUND');
  }

  return camp;
}

export async function listUnitCamps(
  unitId: string,
  query: {
    status?: CampStatus;
    category?: CampCategory;
    search?: string;
  },
) {
  const where: Prisma.CampWhereInput = {
    unitId,
    deletedAt: null,
    ...(query.status ? { status: query.status } : {}),
    ...(query.category ? { category: query.category } : {}),
    ...(query.search
      ? {
          OR: [
            { name: { contains: query.search, mode: 'insensitive' } },
            { location: { contains: query.search, mode: 'insensitive' } },
          ],
        }
      : {}),
  };

  const camps = await prisma.camp.findMany({
    where,
    include: {
      participants: {
        select: {
          nominationStatus: true,
          attended: true,
          completed: true,
        },
      },
    },
    orderBy: [{ startDate: 'desc' }, { createdAt: 'desc' }],
  });

  return camps.map((camp) => ({
    id: camp.id,
    name: camp.name,
    category: camp.category,
    customType: camp.customType,
    location: camp.location,
    startDate: camp.startDate,
    endDate: camp.endDate,
    capacity: camp.capacity,
    description: camp.description,
    status: camp.status,
    createdAt: camp.createdAt,
    stats: {
      totalNominated: camp.participants.length,
      approvedCount: camp.participants.filter(
        (p) => p.nominationStatus === ParticipantApprovalStatus.APPROVED,
      ).length,
      attendedCount: camp.participants.filter((p) => p.attended).length,
      completedCount: camp.participants.filter((p) => p.completed).length,
    },
  }));
}

export async function getUnitCampDetail(unitId: string, campId: string) {
  const camp = await findUnitCampOrThrow(unitId, campId);

  const participants = await prisma.campParticipant.findMany({
    where: {
      unitId,
      campId: camp.id,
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
          division: true,
        },
      },
    },
    orderBy: { createdAt: 'desc' },
  });

  return {
    camp: {
      id: camp.id,
      name: camp.name,
      category: camp.category,
      customType: camp.customType,
      location: camp.location,
      startDate: camp.startDate,
      endDate: camp.endDate,
      capacity: camp.capacity,
      description: camp.description,
      status: camp.status,
    },
    participants: participants.map((p) => ({
      id: p.id,
      cadetId: p.cadetId,
      nominationStatus: p.nominationStatus,
      attended: p.attended,
      completed: p.completed,
      remarks: p.remarks,
      createdAt: p.createdAt,
      cadet: p.cadet,
    })),
  };
}

export async function createUnitCamp(
  unitId: string,
  input: {
    name: string;
    category: CampCategory;
    customType?: string;
    location: string;
    startDate: Date;
    endDate: Date;
    capacity?: number | null;
    description?: string;
    status?: CampStatus;
  },
) {
  if (input.endDate < input.startDate) {
    throw new AppError('End date cannot be earlier than start date', 400, 'INVALID_DATE_RANGE');
  }

  return prisma.camp.create({
    data: {
      unitId,
      name: input.name,
      category: input.category,
      customType: input.customType ?? null,
      location: input.location,
      startDate: input.startDate,
      endDate: input.endDate,
      capacity: input.capacity ?? null,
      description: input.description ?? null,
      status: input.status ?? CampStatus.UPCOMING,
    },
  });
}

export async function updateUnitCamp(
  unitId: string,
  campId: string,
  input: {
    name?: string;
    category?: CampCategory;
    customType?: string | null;
    location?: string;
    startDate?: Date;
    endDate?: Date;
    capacity?: number | null;
    description?: string | null;
    status?: CampStatus;
  },
) {
  const existing = await findUnitCampOrThrow(unitId, campId);
  const nextStart = input.startDate ?? existing.startDate;
  const nextEnd = input.endDate ?? existing.endDate;

  if (nextEnd < nextStart) {
    throw new AppError('End date cannot be earlier than start date', 400, 'INVALID_DATE_RANGE');
  }

  return prisma.camp.update({
    where: { id: campId },
    data: {
      ...(input.name !== undefined ? { name: input.name } : {}),
      ...(input.category !== undefined ? { category: input.category } : {}),
      ...(input.customType !== undefined ? { customType: input.customType } : {}),
      ...(input.location !== undefined ? { location: input.location } : {}),
      ...(input.startDate !== undefined ? { startDate: input.startDate } : {}),
      ...(input.endDate !== undefined ? { endDate: input.endDate } : {}),
      ...(input.capacity !== undefined ? { capacity: input.capacity } : {}),
      ...(input.description !== undefined ? { description: input.description } : {}),
      ...(input.status !== undefined ? { status: input.status } : {}),
    },
  });
}

export async function deleteUnitCamp(unitId: string, campId: string) {
  await findUnitCampOrThrow(unitId, campId);
  await prisma.camp.update({
    where: { id: campId },
    data: {
      status: CampStatus.CANCELLED,
      deletedAt: new Date(),
    },
  });
}

export async function nominateCampParticipant(
  unitId: string,
  campId: string,
  auth: AuthContext,
  input: { cadetId: string; remarks?: string },
) {
  const camp = await findUnitCampOrThrow(unitId, campId);
  await verifyUnitCadetAccess(unitId, input.cadetId, auth);

  const existing = await prisma.campParticipant.findUnique({
    where: {
      campId_cadetId: {
        campId: camp.id,
        cadetId: input.cadetId,
      },
    },
  });

  if (existing) {
    throw new AppError(
      'Cadet is already nominated for this camp',
      409,
      'PARTICIPANT_CONFLICT',
    );
  }

  if (camp.capacity !== null) {
    const activeCount = await prisma.campParticipant.count({
      where: {
        unitId,
        campId: camp.id,
        nominationStatus: { in: [ParticipantApprovalStatus.NOMINATED, ParticipantApprovalStatus.APPROVED] },
      },
    });
    if (activeCount >= camp.capacity) {
      throw new AppError('Camp participant capacity has been reached', 409, 'CAMP_CAPACITY_REACHED');
    }
  }

  return prisma.campParticipant.create({
    data: {
      unitId,
      campId: camp.id,
      cadetId: input.cadetId,
      nominationStatus: ParticipantApprovalStatus.NOMINATED,
      remarks: input.remarks ?? null,
    },
    include: {
      cadet: {
        select: {
          id: true,
          registrationNumber: true,
          fullName: true,
          rank: true,
          wing: true,
          division: true,
        },
      },
    },
  });
}

export async function updateCampParticipant(
  unitId: string,
  campId: string,
  participantId: string,
  auth: AuthContext,
  input: {
    nominationStatus?: ParticipantApprovalStatus;
    attended?: boolean;
    completed?: boolean;
    remarks?: string | null;
  },
) {
  await findUnitCampOrThrow(unitId, campId);

  const participant = await prisma.campParticipant.findFirst({
    where: {
      id: participantId,
      campId,
      unitId,
    },
  });

  if (!participant) {
    throw new AppError('Camp participant not found', 404, 'PARTICIPANT_NOT_FOUND');
  }

  await verifyUnitCadetAccess(unitId, participant.cadetId, auth);

  return prisma.campParticipant.update({
    where: { id: participant.id },
    data: {
      ...(input.nominationStatus !== undefined ? { nominationStatus: input.nominationStatus } : {}),
      ...(input.attended !== undefined ? { attended: input.attended } : {}),
      ...(input.completed !== undefined ? { completed: input.completed } : {}),
      ...(input.remarks !== undefined ? { remarks: input.remarks } : {}),
    },
    include: {
      cadet: {
        select: {
          id: true,
          registrationNumber: true,
          fullName: true,
          rank: true,
          wing: true,
          division: true,
        },
      },
    },
  });
}

export async function removeCampParticipant(
  unitId: string,
  campId: string,
  participantId: string,
  auth: AuthContext,
) {
  await findUnitCampOrThrow(unitId, campId);

  const participant = await prisma.campParticipant.findFirst({
    where: {
      id: participantId,
      campId,
      unitId,
    },
  });

  if (!participant) {
    throw new AppError('Camp participant not found', 404, 'PARTICIPANT_NOT_FOUND');
  }

  await verifyUnitCadetAccess(unitId, participant.cadetId, auth);

  await prisma.campParticipant.delete({
    where: { id: participant.id },
  });
}
