import {
  AttendanceStatus,
  CadetStatus,
  CertificateResult,
  EnrollmentStatus,
  ParticipantApprovalStatus,
} from '@prisma/client';
import { prisma } from '../../config/prisma';
import { AppError } from '../../middleware/errorHandler';
import { AuthContext } from '../../types/express';
import { getAssignedBatchIds } from '../../utils/tenantScope';

function buildDateFilter(from?: Date, to?: Date) {
  if (!from && !to) return undefined;
  return {
    ...(from ? { gte: from } : {}),
    ...(to ? { lte: to } : {}),
  };
}

function escapeCsvCell(value: string | number | null | undefined): string {
  const raw = value === null || value === undefined ? '' : String(value);
  // Neutralize spreadsheet formula injection
  const safe = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  if (/[",\n\r]/.test(safe)) {
    return `"${safe.replace(/"/g, '""')}"`;
  }
  return safe;
}

function toCsv(headers: string[], rows: Array<Array<string | number | null | undefined>>): string {
  const lines = [headers.map(escapeCsvCell).join(',')];
  for (const row of rows) {
    lines.push(row.map(escapeCsvCell).join(','));
  }
  return lines.join('\r\n');
}

export async function getUnitReportsOverview(
  unitId: string,
  auth: AuthContext,
  query: { batchId?: string; from?: Date; to?: Date },
) {
  const assignedBatchIds = getAssignedBatchIds(auth);
  if (query.batchId && assignedBatchIds && !assignedBatchIds.includes(query.batchId)) {
    throw new AppError('You are not assigned to access this batch', 403, 'FORBIDDEN_BATCH_SCOPE');
  }

  const batchFilter = query.batchId
    ? { id: query.batchId }
    : assignedBatchIds
      ? { id: { in: assignedBatchIds } }
      : {};

  const enrollmentBatchFilter = query.batchId
    ? { batchId: query.batchId }
    : assignedBatchIds
      ? { batchId: { in: assignedBatchIds } }
      : {};

  const sessionDateFilter = buildDateFilter(query.from, query.to);

  const [enrollments, batches, paradeSessions, attendanceRecords, camps, certificates] =
    await Promise.all([
      prisma.cadetEnrollment.findMany({
        where: {
          unitId,
          status: EnrollmentStatus.ACTIVE,
          ...enrollmentBatchFilter,
          cadet: { deletedAt: null, status: CadetStatus.ACTIVE },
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
          batch: {
            select: { id: true, name: true, academicYear: true },
          },
        },
        orderBy: { cadet: { fullName: 'asc' } },
      }),
      prisma.batch.findMany({
        where: {
          unitId,
          deletedAt: null,
          ...batchFilter,
        },
        include: {
          _count: {
            select: {
              enrollments: { where: { status: EnrollmentStatus.ACTIVE } },
            },
          },
        },
        orderBy: [{ academicYear: 'desc' }, { name: 'asc' }],
      }),
      prisma.paradeSession.findMany({
        where: {
          unitId,
          ...(query.batchId
            ? { batchId: query.batchId }
            : assignedBatchIds
              ? { batchId: { in: assignedBatchIds } }
              : {}),
          ...(sessionDateFilter ? { sessionDate: sessionDateFilter } : {}),
        },
        select: {
          id: true,
          batchId: true,
        },
      }),
      prisma.attendanceRecord.findMany({
        where: {
          unitId,
          paradeSession: {
            ...(query.batchId
              ? { batchId: query.batchId }
              : assignedBatchIds
                ? { batchId: { in: assignedBatchIds } }
                : {}),
            ...(sessionDateFilter ? { sessionDate: sessionDateFilter } : {}),
          },
        },
        select: {
          cadetId: true,
          status: true,
          paradeSession: {
            select: { batchId: true },
          },
        },
      }),
      prisma.camp.findMany({
        where: { unitId, deletedAt: null },
        include: {
          participants: {
            select: {
              nominationStatus: true,
              attended: true,
              completed: true,
            },
          },
        },
        orderBy: { startDate: 'desc' },
      }),
      prisma.certificate.groupBy({
        by: ['category', 'result'],
        where: {
          unitId,
          cadet: {
            deletedAt: null,
            ...(assignedBatchIds
              ? {
                  enrollments: {
                    some: { unitId, batchId: { in: assignedBatchIds } },
                  },
                }
              : {}),
          },
        },
        _count: { _all: true },
      }),
    ]);

  const cadetStatsMap = new Map<
    string,
    { present: number; absent: number; excused: number; onLeave: number; total: number }
  >();
  const batchAttMap = new Map<string, { present: number; total: number }>();

  let totalPresentAll = 0;
  for (const rec of attendanceRecords) {
    const c = cadetStatsMap.get(rec.cadetId) ?? {
      present: 0,
      absent: 0,
      excused: 0,
      onLeave: 0,
      total: 0,
    };
    c.total += 1;
    if (rec.status === AttendanceStatus.PRESENT) {
      c.present += 1;
      totalPresentAll += 1;
    } else if (rec.status === AttendanceStatus.ABSENT) {
      c.absent += 1;
    } else if (rec.status === AttendanceStatus.EXCUSED) {
      c.excused += 1;
    } else if (rec.status === AttendanceStatus.ON_LEAVE) {
      c.onLeave += 1;
    }
    cadetStatsMap.set(rec.cadetId, c);

    if (rec.paradeSession.batchId) {
      const b = batchAttMap.get(rec.paradeSession.batchId) ?? { present: 0, total: 0 };
      b.total += 1;
      if (rec.status === AttendanceStatus.PRESENT) b.present += 1;
      batchAttMap.set(rec.paradeSession.batchId, b);
    }
  }

  const attendanceByCadet = enrollments.map((e) => {
    const stats = cadetStatsMap.get(e.cadet.id) ?? {
      present: 0,
      absent: 0,
      excused: 0,
      onLeave: 0,
      total: 0,
    };
    return {
      cadetId: e.cadet.id,
      registrationNumber: e.cadet.registrationNumber,
      fullName: e.cadet.fullName,
      rank: e.cadet.rank,
      wing: e.cadet.wing,
      batchName: e.batch?.name ?? 'Unassigned',
      presentCount: stats.present,
      absentCount: stats.absent,
      excusedCount: stats.excused,
      onLeaveCount: stats.onLeave,
      totalSessions: stats.total,
      attendancePct: stats.total > 0 ? Math.round((stats.present / stats.total) * 100) : 0,
    };
  });

  const paradeCountByBatch = new Map<string, number>();
  for (const p of paradeSessions) {
    if (p.batchId) {
      paradeCountByBatch.set(p.batchId, (paradeCountByBatch.get(p.batchId) ?? 0) + 1);
    }
  }

  const batchSummary = batches.map((b) => {
    const att = batchAttMap.get(b.id) ?? { present: 0, total: 0 };
    return {
      batchId: b.id,
      name: b.name,
      academicYear: b.academicYear,
      activeCadetCount: b._count.enrollments,
      paradeCount: paradeCountByBatch.get(b.id) ?? 0,
      averageAttendancePct: att.total > 0 ? Math.round((att.present / att.total) * 100) : 0,
    };
  });

  const campSummary = camps.map((c) => ({
    id: c.id,
    name: c.name,
    category: c.category,
    status: c.status,
    nominatedCount: c.participants.length,
    approvedCount: c.participants.filter(
      (p) => p.nominationStatus === ParticipantApprovalStatus.APPROVED,
    ).length,
    attendedCount: c.participants.filter((p) => p.attended).length,
    completedCount: c.participants.filter((p) => p.completed).length,
  }));

  const certificateSummary = certificates.map((g) => ({
    category: g.category,
    result: g.result,
    count: g._count._all,
  }));

  const certificatesPassed = certificates
    .filter((c) => c.result === CertificateResult.PASSED)
    .reduce((acc, c) => acc + c._count._all, 0);

  return {
    summary: {
      activeCadets: enrollments.length,
      totalParades: paradeSessions.length,
      overallAttendancePct:
        attendanceRecords.length > 0
          ? Math.round((totalPresentAll / attendanceRecords.length) * 100)
          : 0,
      totalCamps: camps.length,
      certificatesPassed,
    },
    attendanceByCadet,
    batchSummary,
    campSummary,
    certificateSummary,
  };
}

export async function exportUnitReportCsv(
  unitId: string,
  auth: AuthContext,
  query: { type: 'attendance' | 'cadets' | 'certificates'; batchId?: string; from?: Date; to?: Date },
) {
  if (query.type === 'certificates') {
    const assignedBatchIds = getAssignedBatchIds(auth);
    const certs = await prisma.certificate.findMany({
      where: {
        unitId,
        cadet: {
          deletedAt: null,
          ...(query.batchId
            ? { enrollments: { some: { unitId, batchId: query.batchId } } }
            : assignedBatchIds
              ? { enrollments: { some: { unitId, batchId: { in: assignedBatchIds } } } }
              : {}),
        },
      },
      include: {
        cadet: {
          select: { registrationNumber: true, fullName: true, rank: true, wing: true },
        },
      },
      orderBy: [{ examDate: 'desc' }, { createdAt: 'desc' }],
    });

    return {
      fileName: 'ncc-certificates-report.csv',
      csv: toCsv(
        ['Reg Number', 'Cadet Name', 'Rank', 'Wing', 'Category', 'Exam Name', 'Cert Number', 'Result'],
        certs.map((c) => [
          c.cadet.registrationNumber,
          c.cadet.fullName,
          c.cadet.rank,
          c.cadet.wing,
          c.category,
          c.examName,
          c.certificateNumber,
          c.result,
        ]),
      ),
    };
  }

  const overview = await getUnitReportsOverview(unitId, auth, query);

  if (query.type === 'cadets') {
    return {
      fileName: 'ncc-cadets-report.csv',
      csv: toCsv(
        ['Reg Number', 'Cadet Name', 'Rank', 'Wing', 'Batch', 'Parades Attended', 'Total Parades', 'Attendance %'],
        overview.attendanceByCadet.map((c) => [
          c.registrationNumber,
          c.fullName,
          c.rank,
          c.wing,
          c.batchName,
          c.presentCount,
          c.totalSessions,
          c.attendancePct,
        ]),
      ),
    };
  }

  return {
    fileName: 'ncc-attendance-report.csv',
    csv: toCsv(
      ['Reg Number', 'Cadet Name', 'Rank', 'Batch', 'Present', 'Absent', 'Excused', 'On Leave', 'Total', 'Attendance %'],
      overview.attendanceByCadet.map((c) => [
        c.registrationNumber,
        c.fullName,
        c.rank,
        c.batchName,
        c.presentCount,
        c.absentCount,
        c.excusedCount,
        c.onLeaveCount,
        c.totalSessions,
        c.attendancePct,
      ]),
    ),
  };
}
