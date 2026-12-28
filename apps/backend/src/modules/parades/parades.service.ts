import { AttendanceStatus, EnrollmentStatus, Prisma } from '@prisma/client';
import { prisma } from '../../config/prisma';
import { AppError } from '../../middleware/errorHandler';
import { AuthContext } from '../../types/express';
import { getAssignedBatchIds, verifyUnitBatchAccess } from '../../utils/tenantScope';

async function findUnitParadeOrThrow(unitId: string, paradeId: string, auth: AuthContext) {
  const parade = await prisma.paradeSession.findFirst({
    where: {
      id: paradeId,
      unitId,
    },
    include: {
      batch: { select: { id: true, name: true, academicYear: true, division: true } },
      createdBy: { select: { id: true, fullName: true } },
    },
  });

  if (!parade) {
    throw new AppError('Parade session not found in your unit', 404, 'PARADE_NOT_FOUND');
  }

  const assignedBatchIds = getAssignedBatchIds(auth);
  if (assignedBatchIds) {
    if (!parade.batchId || !assignedBatchIds.includes(parade.batchId)) {
      throw new AppError(
        'You are not assigned to access this parade session',
        403,
        'FORBIDDEN_BATCH_SCOPE',
      );
    }
  }

  return parade;
}

export async function listUnitParades(
  unitId: string,
  auth: AuthContext,
  query: {
    batchId?: string;
    from?: Date;
    to?: Date;
    search?: string;
  },
) {
  const assignedBatchIds = getAssignedBatchIds(auth);
  if (query.batchId && assignedBatchIds && !assignedBatchIds.includes(query.batchId)) {
    throw new AppError('You are not assigned to access this batch', 403, 'FORBIDDEN_BATCH_SCOPE');
  }

  const dateFilter =
    query.from || query.to
      ? {
          ...(query.from ? { gte: query.from } : {}),
          ...(query.to ? { lte: query.to } : {}),
        }
      : undefined;

  const where: Prisma.ParadeSessionWhereInput = {
    unitId,
    ...(query.batchId
      ? { batchId: query.batchId }
      : assignedBatchIds
        ? { batchId: { in: assignedBatchIds } }
        : {}),
    ...(dateFilter ? { sessionDate: dateFilter } : {}),
    ...(query.search
      ? {
          OR: [
            { title: { contains: query.search, mode: 'insensitive' } },
            { venue: { contains: query.search, mode: 'insensitive' } },
          ],
        }
      : {}),
  };

  const sessions = await prisma.paradeSession.findMany({
    where,
    include: {
      batch: { select: { id: true, name: true, academicYear: true } },
      attendanceRecords: {
        select: { status: true },
      },
    },
    orderBy: [{ sessionDate: 'desc' }, { createdAt: 'desc' }],
  });

  return sessions.map((session) => {
    let presentCount = 0;
    let absentCount = 0;
    let excusedCount = 0;
    let onLeaveCount = 0;

    for (const r of session.attendanceRecords) {
      if (r.status === AttendanceStatus.PRESENT) presentCount += 1;
      else if (r.status === AttendanceStatus.ABSENT) absentCount += 1;
      else if (r.status === AttendanceStatus.EXCUSED) excusedCount += 1;
      else if (r.status === AttendanceStatus.ON_LEAVE) onLeaveCount += 1;
    }

    const totalMarked = session.attendanceRecords.length;
    const attendancePct = totalMarked > 0 ? Math.round((presentCount / totalMarked) * 100) : 0;

    return {
      id: session.id,
      title: session.title,
      sessionDate: session.sessionDate,
      startTime: session.startTime,
      endTime: session.endTime,
      venue: session.venue,
      remarks: session.remarks,
      batch: session.batch,
      summary: {
        presentCount,
        absentCount,
        excusedCount,
        onLeaveCount,
        totalMarked,
        attendancePct,
      },
    };
  });
}

export async function createUnitParade(
  unitId: string,
  auth: AuthContext,
  input: {
    title: string;
    sessionDate: Date;
    batchId?: string | null;
    startTime?: string;
    endTime?: string;
    venue?: string;
    remarks?: string;
  },
) {
  const assignedBatchIds = getAssignedBatchIds(auth);
  if (assignedBatchIds && !input.batchId) {
    throw new AppError(
      'Batch-scoped operators must create parades for an assigned batch',
      403,
      'FORBIDDEN_BATCH_SCOPE',
    );
  }

  if (input.batchId) {
    await verifyUnitBatchAccess(unitId, input.batchId, auth);
  }

  return prisma.paradeSession.create({
    data: {
      unitId,
      batchId: input.batchId ?? null,
      title: input.title,
      sessionDate: input.sessionDate,
      startTime: input.startTime || null,
      endTime: input.endTime || null,
      venue: input.venue || null,
      remarks: input.remarks || null,
      createdByUserId: auth.userId,
    },
    include: {
      batch: { select: { id: true, name: true, academicYear: true } },
    },
  });
}

export async function getUnitParadeRoster(
  unitId: string,
  paradeId: string,
  auth: AuthContext,
) {
  const parade = await findUnitParadeOrThrow(unitId, paradeId, auth);

  const [enrollments, existingRecords] = await Promise.all([
    prisma.cadetEnrollment.findMany({
      where: {
        unitId,
        status: EnrollmentStatus.ACTIVE,
        ...(parade.batchId ? { batchId: parade.batchId } : {}),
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
        batch: { select: { id: true, name: true } },
      },
      orderBy: { cadet: { fullName: 'asc' } },
    }),
    prisma.attendanceRecord.findMany({
      where: {
        unitId,
        paradeSessionId: parade.id,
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
        markedBy: { select: { fullName: true } },
        correctedBy: { select: { fullName: true } },
      },
    }),
  ]);

  const recordByCadetId = new Map(existingRecords.map((r) => [r.cadetId, r]));
  const rosterIds = new Set<string>();

  const roster = enrollments.map((e) => {
    rosterIds.add(e.cadet.id);
    const rec = recordByCadetId.get(e.cadet.id);
    return {
      cadetId: e.cadet.id,
      registrationNumber: e.cadet.registrationNumber,
      fullName: e.cadet.fullName,
      rank: e.cadet.rank,
      wing: e.cadet.wing,
      division: e.cadet.division,
      batchName: e.batch?.name ?? null,
      status: rec?.status ?? null,
      remarks: rec?.remarks ?? null,
      correctionReason: rec?.correctionReason ?? null,
      markedByName: rec?.markedBy?.fullName ?? null,
      correctedByName: rec?.correctedBy?.fullName ?? null,
      updatedAt: rec?.updatedAt ?? null,
    };
  });

  // Include any previously marked cadets who later transferred or left the batch
  for (const rec of existingRecords) {
    if (!rosterIds.has(rec.cadetId)) {
      roster.push({
        cadetId: rec.cadet.id,
        registrationNumber: rec.cadet.registrationNumber,
        fullName: rec.cadet.fullName,
        rank: rec.cadet.rank,
        wing: rec.cadet.wing,
        division: rec.cadet.division,
        batchName: null,
        status: rec.status,
        remarks: rec.remarks,
        correctionReason: rec.correctionReason,
        markedByName: rec.markedBy?.fullName ?? null,
        correctedByName: rec.correctedBy?.fullName ?? null,
        updatedAt: rec.updatedAt,
      });
    }
  }

  return {
    parade: {
      id: parade.id,
      title: parade.title,
      sessionDate: parade.sessionDate,
      startTime: parade.startTime,
      endTime: parade.endTime,
      venue: parade.venue,
      remarks: parade.remarks,
      batch: parade.batch,
      createdBy: parade.createdBy,
    },
    roster,
  };
}

export async function markUnitParadeAttendance(
  unitId: string,
  paradeId: string,
  auth: AuthContext,
  records: Array<{
    cadetId: string;
    status: AttendanceStatus;
    remarks?: string | null;
    correctionReason?: string | null;
  }>,
) {
  const parade = await findUnitParadeOrThrow(unitId, paradeId, auth);

  const uniqueCadetIds = Array.from(new Set(records.map((r) => r.cadetId)));
  const validEnrollments = await prisma.cadetEnrollment.findMany({
    where: {
      unitId,
      cadetId: { in: uniqueCadetIds },
      ...(parade.batchId ? { batchId: parade.batchId } : {}),
      cadet: { deletedAt: null },
    },
    select: { cadetId: true },
  });

  const validCadetSet = new Set(validEnrollments.map((e) => e.cadetId));
  const invalidCadets = uniqueCadetIds.filter((id) => !validCadetSet.has(id));
  if (invalidCadets.length > 0) {
    throw new AppError(
      'One or more cadets do not belong to your unit or parade batch',
      400,
      'INVALID_CADET_SELECTION',
    );
  }

  const existingRecords = await prisma.attendanceRecord.findMany({
    where: {
      unitId,
      paradeSessionId: parade.id,
      cadetId: { in: uniqueCadetIds },
    },
  });
  const existingMap = new Map(existingRecords.map((r) => [r.cadetId, r]));

  const saved = await prisma.$transaction(async (tx) => {
    const results = [];
    for (const item of records) {
      const existing = existingMap.get(item.cadetId);
      if (existing) {
        const changed =
          existing.status !== item.status ||
          (item.remarks !== undefined && existing.remarks !== item.remarks);

        const updated = await tx.attendanceRecord.update({
          where: { id: existing.id },
          data: {
            status: item.status,
            ...(item.remarks !== undefined ? { remarks: item.remarks } : {}),
            ...(changed
              ? {
                  correctedByUserId: auth.userId,
                  correctionReason: item.correctionReason ?? existing.correctionReason ?? null,
                }
              : {}),
          },
        });
        results.push(updated);
      } else {
        const created = await tx.attendanceRecord.create({
          data: {
            unitId,
            paradeSessionId: parade.id,
            cadetId: item.cadetId,
            status: item.status,
            remarks: item.remarks ?? null,
            markedByUserId: auth.userId,
          },
        });
        results.push(created);
      }
    }
    return results;
  });

  return {
    paradeId: parade.id,
    updatedCount: saved.length,
  };
}

export async function deleteUnitParade(unitId: string, paradeId: string, auth: AuthContext) {
  await findUnitParadeOrThrow(unitId, paradeId, auth);
  await prisma.paradeSession.delete({
    where: { id: paradeId },
  });
}
