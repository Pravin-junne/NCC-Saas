import {
  AttendanceStatus,
  CadetStatus,
  CampStatus,
  EnrollmentStatus,
  NoticeStatus,
  PaymentStatus,
  SubscriptionStatus,
  TicketStatus,
  UnitStatus,
} from '@prisma/client';
import { prisma } from '../../config/prisma';
import { AuthContext } from '../../types/express';

export interface DateRangeFilter {
  from?: Date;
  to?: Date;
}

export async function getUnitDashboardData(unitId: string, filter: DateRangeFilter) {
  const dateFilter =
    filter.from || filter.to
      ? {
          ...(filter.from ? { gte: filter.from } : {}),
          ...(filter.to ? { lte: filter.to } : {}),
        }
      : undefined;

  const [
    totalEnrollments,
    activeEnrollments,
    alumniEnrollments,
    totalBatches,
    attendanceCounts,
    recentParades,
    upcomingCamps,
    recentNotices,
    upcomingEvents,
    certificateGroups,
    recentActivities,
  ] = await Promise.all([
    prisma.cadetEnrollment.count({
      where: { unitId, cadet: { deletedAt: null } },
    }),
    prisma.cadetEnrollment.count({
      where: {
        unitId,
        status: EnrollmentStatus.ACTIVE,
        cadet: { status: CadetStatus.ACTIVE, deletedAt: null },
      },
    }),
    prisma.cadetEnrollment.count({
      where: {
        unitId,
        cadet: { status: CadetStatus.ALUMNI, deletedAt: null },
      },
    }),
    prisma.batch.count({
      where: { unitId, deletedAt: null },
    }),
    prisma.attendanceRecord.groupBy({
      by: ['status'],
      where: {
        unitId,
        ...(dateFilter ? { paradeSession: { sessionDate: dateFilter } } : {}),
      },
      _count: { _all: true },
    }),
    prisma.paradeSession.findMany({
      where: {
        unitId,
        ...(dateFilter ? { sessionDate: dateFilter } : {}),
      },
      orderBy: { sessionDate: 'desc' },
      take: 6,
      include: {
        batch: { select: { id: true, name: true } },
        attendanceRecords: {
          select: { status: true },
        },
      },
    }),
    prisma.camp.findMany({
      where: {
        unitId,
        deletedAt: null,
        status: { in: [CampStatus.UPCOMING, CampStatus.ONGOING] },
      },
      orderBy: { startDate: 'asc' },
      take: 5,
      include: {
        _count: { select: { participants: true } },
      },
    }),
    prisma.notice.findMany({
      where: {
        unitId,
        deletedAt: null,
        status: NoticeStatus.PUBLISHED,
      },
      orderBy: [{ isPinned: 'desc' }, { createdAt: 'desc' }],
      take: 5,
      select: {
        id: true,
        title: true,
        category: true,
        isPinned: true,
        isPublic: true,
        publishAt: true,
        createdAt: true,
      },
    }),
    prisma.event.findMany({
      where: {
        unitId,
        deletedAt: null,
        eventDate: { gte: new Date() },
      },
      orderBy: { eventDate: 'asc' },
      take: 5,
      select: {
        id: true,
        title: true,
        category: true,
        eventDate: true,
        venue: true,
      },
    }),
    prisma.certificate.groupBy({
      by: ['category', 'result'],
      where: { unitId },
      _count: { _all: true },
    }),
    prisma.auditLog.findMany({
      where: { unitId },
      orderBy: { createdAt: 'desc' },
      take: 8,
      include: {
        actor: { select: { fullName: true, email: true } },
      },
    }),
  ]);

  const totalAttendanceMarks = attendanceCounts.reduce((acc, row) => acc + row._count._all, 0);
  const presentMarks =
    attendanceCounts.find((row) => row.status === AttendanceStatus.PRESENT)?._count._all ?? 0;
  const averageAttendancePct =
    totalAttendanceMarks > 0 ? Math.round((presentMarks / totalAttendanceMarks) * 100) : 0;

  const recentParadeAttendance = recentParades.map((session) => {
    const total = session.attendanceRecords.length;
    const present = session.attendanceRecords.filter(
      (r) => r.status === AttendanceStatus.PRESENT,
    ).length;
    return {
      id: session.id,
      title: session.title,
      sessionDate: session.sessionDate,
      batchName: session.batch?.name ?? 'All Batches',
      presentCount: present,
      totalCount: total,
      attendancePct: total > 0 ? Math.round((present / total) * 100) : 0,
    };
  });

  const certificateStatistics = certificateGroups.map((group) => ({
    category: group.category,
    result: group.result,
    count: group._count._all,
  }));

  return {
    metrics: {
      totalCadets: totalEnrollments,
      activeCadets: activeEnrollments,
      alumniCadets: alumniEnrollments,
      totalBatches,
      averageAttendancePct,
    },
    recentParadeAttendance,
    upcomingCamps: upcomingCamps.map((camp) => ({
      id: camp.id,
      name: camp.name,
      category: camp.category,
      location: camp.location,
      startDate: camp.startDate,
      endDate: camp.endDate,
      participantCount: camp._count.participants,
      capacity: camp.capacity,
    })),
    recentNotices,
    upcomingEvents,
    certificateStatistics,
    recentActivities: recentActivities.map((log) => ({
      id: log.id,
      action: log.action,
      entityType: log.entityType,
      actorName: log.actor?.fullName ?? 'System',
      createdAt: log.createdAt,
    })),
  };
}

export async function getOperatorDashboardData(auth: AuthContext) {
  const unitId = auth.unitId!;
  const perms = auth.permissions;

  const [cadetCount, batchCount, recentParades, upcomingCamps, recentNotices] = await Promise.all([
    perms.has('cadets.view')
      ? prisma.cadetEnrollment.count({
          where: { unitId, status: EnrollmentStatus.ACTIVE, cadet: { deletedAt: null } },
        })
      : Promise.resolve(null),
    perms.has('batches.view')
      ? prisma.batch.count({ where: { unitId, deletedAt: null } })
      : Promise.resolve(null),
    perms.has('attendance.view')
      ? prisma.paradeSession.findMany({
          where: { unitId },
          orderBy: { sessionDate: 'desc' },
          take: 5,
          select: { id: true, title: true, sessionDate: true, venue: true },
        })
      : Promise.resolve([]),
    perms.has('camps.view')
      ? prisma.camp.findMany({
          where: { unitId, deletedAt: null, status: { in: [CampStatus.UPCOMING, CampStatus.ONGOING] } },
          orderBy: { startDate: 'asc' },
          take: 5,
          select: { id: true, name: true, category: true, startDate: true, location: true },
        })
      : Promise.resolve([]),
    perms.has('notices.view')
      ? prisma.notice.findMany({
          where: { unitId, deletedAt: null, status: NoticeStatus.PUBLISHED },
          orderBy: [{ isPinned: 'desc' }, { createdAt: 'desc' }],
          take: 5,
          select: { id: true, title: true, category: true, createdAt: true },
        })
      : Promise.resolve([]),
  ]);

  return {
    permissions: Array.from(perms),
    assignedBatches: auth.operatorAssignments,
    metrics: {
      activeCadets: cadetCount,
      totalBatches: batchCount,
    },
    recentParades,
    upcomingCamps,
    recentNotices,
  };
}

export async function getSuperAdminDashboardData() {
  const [
    totalUnits,
    pendingUnits,
    approvedUnits,
    suspendedUnits,
    activeSubscriptions,
    expiredSubscriptions,
    revenueAgg,
    planCounts,
    recentRegistrations,
    recentPayments,
    openTickets,
    platformActivities,
  ] = await Promise.all([
    prisma.unit.count({ where: { deletedAt: null } }),
    prisma.unit.count({ where: { deletedAt: null, status: UnitStatus.PENDING } }),
    prisma.unit.count({ where: { deletedAt: null, status: UnitStatus.APPROVED } }),
    prisma.unit.count({ where: { deletedAt: null, status: UnitStatus.SUSPENDED } }),
    prisma.subscription.count({
      where: { status: { in: [SubscriptionStatus.ACTIVE, SubscriptionStatus.TRIAL] } },
    }),
    prisma.subscription.count({ where: { status: SubscriptionStatus.EXPIRED } }),
    prisma.payment.aggregate({
      where: { status: PaymentStatus.CAPTURED },
      _sum: { amountInPaise: true },
    }),
    prisma.subscription.groupBy({
      by: ['planId'],
      _count: { _all: true },
    }),
    prisma.unit.findMany({
      where: { deletedAt: null },
      orderBy: { createdAt: 'desc' },
      take: 6,
      select: {
        id: true,
        name: true,
        institutionName: true,
        wing: true,
        city: true,
        state: true,
        status: true,
        createdAt: true,
      },
    }),
    prisma.payment.findMany({
      orderBy: { createdAt: 'desc' },
      take: 6,
      include: {
        unit: { select: { name: true } },
      },
    }),
    prisma.supportTicket.findMany({
      where: { status: { in: [TicketStatus.OPEN, TicketStatus.IN_PROGRESS] } },
      orderBy: { createdAt: 'desc' },
      take: 6,
      include: {
        unit: { select: { name: true } },
      },
    }),
    prisma.auditLog.findMany({
      orderBy: { createdAt: 'desc' },
      take: 10,
      include: {
        actor: { select: { fullName: true } },
        unit: { select: { name: true } },
      },
    }),
  ]);

  const plans = await prisma.subscriptionPlan.findMany({
    select: { id: true, name: true },
  });
  const planMap = new Map(plans.map((p) => [p.id, p.name]));

  return {
    metrics: {
      totalUnits,
      pendingUnits,
      approvedUnits,
      suspendedUnits,
      activeSubscriptions,
      expiredSubscriptions,
      totalRevenueInPaise: revenueAgg._sum.amountInPaise ?? 0,
      openSupportTicketsCount: openTickets.length,
    },
    planDistribution: planCounts.map((item) => ({
      planName: planMap.get(item.planId) ?? 'Unknown',
      count: item._count._all,
    })),
    recentRegistrations,
    recentPayments: recentPayments.map((p) => ({
      id: p.id,
      unitName: p.unit.name,
      amountInPaise: p.amountInPaise,
      status: p.status,
      createdAt: p.createdAt,
    })),
    supportRequests: openTickets.map((t) => ({
      id: t.id,
      subject: t.subject,
      unitName: t.unit?.name ?? 'Platform',
      priority: t.priority,
      status: t.status,
      createdAt: t.createdAt,
    })),
    platformActivity: platformActivities.map((log) => ({
      id: log.id,
      action: log.action,
      entityType: log.entityType,
      unitName: log.unit?.name ?? 'Platform',
      actorName: log.actor?.fullName ?? 'System',
      createdAt: log.createdAt,
    })),
  };
}
