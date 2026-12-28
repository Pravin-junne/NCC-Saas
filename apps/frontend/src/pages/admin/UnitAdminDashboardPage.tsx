import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  Award,
  Bell,
  CalendarDays,
  ClipboardCheck,
  Globe,
  Image as ImageIcon,
  Tent,
  UserPlus,
} from 'lucide-react';
import { apiRequest } from '@/services/api';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import {
  FeatureModuleCard,
  HorizontalBarRow,
  ReferenceKpiCard,
} from '@/components/ui/kpi-visuals';
import { DashboardSkeleton } from '@/components/ui/skeleton';

interface UnitDashboardData {
  metrics: {
    totalCadets: number;
    activeCadets: number;
    alumniCadets: number;
    totalBatches: number;
    averageAttendancePct: number;
  };
  recentParadeAttendance: Array<{
    id: string;
    title: string;
    sessionDate: string;
    batchName: string;
    presentCount: number;
    totalCount: number;
    attendancePct: number;
  }>;
  upcomingCamps: Array<{
    id: string;
    name: string;
    category: string;
    location: string;
    startDate: string;
    endDate: string;
    participantCount: number;
    capacity: number | null;
  }>;
  recentNotices: Array<{
    id: string;
    title: string;
    category: string;
    isPinned: boolean;
    isPublic: boolean;
    createdAt: string;
  }>;
  upcomingEvents: Array<{
    id: string;
    title: string;
    category: string;
    eventDate: string;
    venue: string | null;
  }>;
  certificateStatistics: Array<{
    category: string;
    result: string;
    count: number;
  }>;
  recentActivities: Array<{
    id: string;
    action: string;
    entityType: string;
    actorName: string;
    createdAt: string;
  }>;
}

export function UnitAdminDashboardPage() {
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');

  const queryParams = new URLSearchParams();
  if (fromDate) queryParams.set('from', fromDate);
  if (toDate) queryParams.set('to', toDate);
  const queryString = queryParams.toString();

  const { data, isLoading, isError } = useQuery({
    queryKey: ['dashboard-unit', fromDate, toDate],
    queryFn: () =>
      apiRequest<UnitDashboardData>(`/dashboard/unit${queryString ? `?${queryString}` : ''}`),
  });

  const certBreakdown = data
    ? Object.values(
        data.certificateStatistics.reduce<
          Record<string, { category: string; passed: number; other: number; total: number }>
        >((acc, item) => {
          const key = item.category.replace('_CERTIFICATE', ' Cert');
          if (!acc[key]) {
            acc[key] = { category: key, passed: 0, other: 0, total: 0 };
          }
          if (item.result === 'PASSED') {
            acc[key].passed += item.count;
          } else {
            acc[key].other += item.count;
          }
          acc[key].total += item.count;
          return acc;
        }, {}),
      )
    : [];

  const maxCertTotal = Math.max(1, ...certBreakdown.map((c) => c.total));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900">
            Administrative Dashboard
          </h1>
          <p className="mt-0.5 text-sm text-slate-500">
            Live cadet strength, parade attendance, camps, notices, and unit activities.
          </p>
        </div>

        <search aria-label="Filter unit dashboard by date range" className="w-full sm:w-auto">
          <div className="flex w-full flex-wrap items-end gap-2 sm:w-auto">
            <div className="w-full sm:w-auto">
              <label htmlFor="dash-from" className="block text-xs font-medium text-slate-500">
                From Date
              </label>
              <Input
                id="dash-from"
                type="date"
                value={fromDate}
                onChange={(e) => setFromDate(e.target.value)}
                className="h-9 w-full rounded-xl border-slate-200 bg-white sm:w-40"
              />
            </div>
            <div className="w-full sm:w-auto">
              <label htmlFor="dash-to" className="block text-xs font-medium text-slate-500">
                To Date
              </label>
              <Input
                id="dash-to"
                type="date"
                value={toDate}
                onChange={(e) => setToDate(e.target.value)}
                className="h-9 w-full rounded-xl border-slate-200 bg-white sm:w-40"
              />
            </div>
            {(fromDate || toDate) && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  setFromDate('');
                  setToDate('');
                }}
              >
                Clear Filter
              </Button>
            )}
          </div>
        </search>
      </div>

      {/* Quick Command Bar for Daily Operations */}
      <nav
        aria-label="Quick unit actions"
        className="flex gap-2 overflow-x-auto pb-1 sm:flex-wrap sm:overflow-visible"
      >
        {[
          { to: '/admin/cadets', label: 'Cadet Directory', icon: UserPlus, tone: 'text-[#d94e14] bg-orange-50 border-orange-200/80 hover:bg-orange-100/70' },
          { to: '/admin/attendance', label: 'Parade Attendance', icon: ClipboardCheck, tone: 'text-emerald-700 bg-emerald-50 border-emerald-200/80 hover:bg-emerald-100/70' },
          { to: '/admin/certificates', label: 'Certificates', icon: Award, tone: 'text-blue-700 bg-blue-50 border-blue-200/80 hover:bg-blue-100/70' },
          { to: '/admin/gallery', label: 'Photo Gallery', icon: ImageIcon, tone: 'text-violet-700 bg-violet-50 border-violet-200/80 hover:bg-violet-100/70' },
          { to: '/admin/events', label: 'Events', icon: CalendarDays, tone: 'text-amber-700 bg-amber-50 border-amber-200/80 hover:bg-amber-100/70' },
          { to: '/admin/website', label: 'Website Portal', icon: Globe, tone: 'text-teal-700 bg-teal-50 border-teal-200/80 hover:bg-teal-100/70' },
        ].map((action) => {
          const Icon = action.icon;
          return (
            <Link
              key={action.to}
              to={action.to}
              className={`inline-flex min-h-[40px] shrink-0 items-center gap-2 rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-all ${action.tone}`}
            >
              <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>{action.label}</span>
            </Link>
          );
        })}
      </nav>

      {isLoading ? (
        <DashboardSkeleton cards={4} />
      ) : isError || !data ? (
        <Card>
          <CardContent className="p-6 text-sm text-red-700">
            Unable to load unit metrics. Verify the backend server and PostgreSQL connection.
          </CardContent>
        </Card>
      ) : (
        <>
          {/* Row 1: 4 Reference KPI Cards with Mini Equalizers */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <ReferenceKpiCard
              label="Total Cadets"
              value={data.metrics.totalCadets}
              subtitle="Live unit registry"
              tone="orange"
            />
            <ReferenceKpiCard
              label="Active Cadets"
              value={data.metrics.activeCadets}
              subtitle={`${data.metrics.alumniCadets} Alumni · Enrolled`}
              tone="blue"
            />
            <ReferenceKpiCard
              label="Total Batches"
              value={data.metrics.totalBatches}
              subtitle="SD / SW / JD / JW"
              tone="amber"
            />
            <ReferenceKpiCard
              label="Avg Attendance"
              value={`${data.metrics.averageAttendancePct}%`}
              subtitle="Recorded parades"
              tone="emerald"
            />
          </div>

          {/* Row 2: Dual Highlighted Action Feature Cards */}
          <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
            <FeatureModuleCard
              eyebrow="CADET & BATCH OPERATIONS"
              badge="Unit Roster"
              headline={`${data.metrics.activeCadets} Active Cadets`}
              highlights={[
                { value: data.metrics.totalBatches, label: 'Batches', colorClass: 'text-emerald-600' },
                { value: data.metrics.alumniCadets, label: 'Alumni', colorClass: 'text-amber-600' },
                { value: 'Live', label: 'Public Website & Portal Controls' },
              ]}
              ctaLabel="Open Cadet Directory & Unit Website"
              ctaTo="/admin/cadets"
              tone="orange"
            />

            <FeatureModuleCard
              eyebrow="PARADES, CAMPS & REPORTS"
              badge="Live Attendance"
              headline={`${data.recentParadeAttendance.length} Recent Parade Sessions`}
              highlights={[
                {
                  value: `${data.metrics.averageAttendancePct}%`,
                  label: 'Avg Turnout',
                  colorClass: 'text-teal-600',
                },
                {
                  value: data.upcomingCamps.length,
                  label: 'Upcoming Camps',
                  colorClass: 'text-amber-600',
                },
                {
                  value: data.upcomingEvents.length,
                  label: 'Events',
                  colorClass: 'text-blue-600',
                },
              ]}
              ctaLabel="Manage Parades, Attendance & Camps"
              ctaTo="/admin/attendance"
              tone="teal"
            />
          </div>

          {/* Row 3: Horizontal Breakdown Progress Bars */}
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
            <div className="rounded-2xl border border-slate-100 bg-white p-5 shadow-[0_4px_20px_-4px_rgba(15,23,42,0.06)] sm:p-6">
              <div className="mb-4 flex items-center justify-between gap-2">
                <h2 className="font-display text-base font-bold text-slate-900">
                  Parade Attendance by Session
                </h2>
                <span className="rounded-lg border border-orange-200 bg-orange-50 px-2.5 py-0.5 text-xs font-semibold text-[#d94e14]">
                  {data.recentParadeAttendance.length} Sessions
                </span>
              </div>
              {data.recentParadeAttendance.length === 0 ? (
                <p className="text-sm text-slate-500">No parade sessions recorded yet.</p>
              ) : (
                <div className="space-y-4">
                  {data.recentParadeAttendance.slice(0, 5).map((session) => (
                    <HorizontalBarRow
                      key={session.id}
                      label={`${session.title} (${session.batchName})`}
                      valueText={`${session.attendancePct}%`}
                      pct={session.attendancePct}
                      barColorClass="bg-violet-500"
                    />
                  ))}
                </div>
              )}
            </div>

            <div className="rounded-2xl border border-slate-100 bg-white p-5 shadow-[0_4px_20px_-4px_rgba(15,23,42,0.06)] sm:p-6">
              <div className="mb-4 flex items-center justify-between gap-2">
                <h2 className="font-display text-base font-bold text-slate-900">
                  Certificates by Category
                </h2>
                <span className="rounded-lg border border-blue-200 bg-blue-50 px-2.5 py-0.5 text-xs font-semibold text-blue-700">
                  {certBreakdown.length} Categories
                </span>
              </div>
              {certBreakdown.length === 0 ? (
                <p className="text-sm text-slate-500">No certificate records yet.</p>
              ) : (
                <div className="space-y-4">
                  {certBreakdown.map((item) => (
                    <HorizontalBarRow
                      key={item.category}
                      label={item.category}
                      valueText={`${item.passed} / ${item.total}`}
                      pct={Math.round((item.total / maxCertTotal) * 100)}
                      barColorClass="bg-[#ea580c]"
                    />
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Row 4: Interactive Analytics Charts + Quick Links */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <Card className="rounded-2xl border-slate-100 shadow-[0_4px_20px_-4px_rgba(15,23,42,0.06)]">
              <CardHeader>
                <CardTitle>Parade Turnout Trend (%)</CardTitle>
                <CardDescription>Computed from recorded parade attendance sessions</CardDescription>
              </CardHeader>
              <CardContent className="h-64">
                {data.recentParadeAttendance.length === 0 ? (
                  <p className="text-sm text-slate-500">No parade sessions recorded yet.</p>
                ) : (
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={data.recentParadeAttendance}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                      <XAxis dataKey="title" fontSize={12} />
                      <YAxis domain={[0, 100]} fontSize={12} />
                      <Tooltip />
                      <Bar
                        dataKey="attendancePct"
                        name="Attendance %"
                        fill="#ea580c"
                        radius={[6, 6, 0, 0]}
                      />
                    </BarChart>
                  </ResponsiveContainer>
                )}
              </CardContent>
            </Card>

            <Card className="rounded-2xl border-slate-100 shadow-[0_4px_20px_-4px_rgba(15,23,42,0.06)]">
              <CardHeader>
                <CardTitle>Certificate Outcomes</CardTitle>
                <CardDescription>A, B &amp; C certificate records by status</CardDescription>
              </CardHeader>
              <CardContent className="h-64">
                {certBreakdown.length === 0 ? (
                  <p className="text-sm text-slate-500">No certificate records yet.</p>
                ) : (
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={certBreakdown}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                      <XAxis dataKey="category" fontSize={12} />
                      <YAxis allowDecimals={false} fontSize={12} />
                      <Tooltip />
                      <Bar dataKey="passed" name="Passed" fill="#0d9488" radius={[6, 6, 0, 0]} />
                      <Bar
                        dataKey="other"
                        name="Appeared / Pending"
                        fill="#94a3b8"
                        radius={[6, 6, 0, 0]}
                      />
                    </BarChart>
                  </ResponsiveContainer>
                )}
              </CardContent>
            </Card>
          </div>

          {/* Row 5: Upcoming Camps, Notices & Activity */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
            <Card className="rounded-2xl border-slate-100 shadow-[0_4px_20px_-4px_rgba(15,23,42,0.06)]">
              <CardHeader className="flex flex-row items-center justify-between space-y-0">
                <CardTitle className="flex items-center gap-2 text-base">
                  <Tent className="h-4 w-4 text-[#ea580c]" aria-hidden="true" />
                  Upcoming Camps
                </CardTitle>
                <Link to="/admin/camps" className="text-xs font-semibold text-[#d94e14] hover:underline">
                  View all
                </Link>
              </CardHeader>
              <CardContent>
                {data.upcomingCamps.length === 0 ? (
                  <p className="text-sm text-slate-500">No upcoming camps scheduled.</p>
                ) : (
                  <ul className="divide-y divide-slate-100 text-sm">
                    {data.upcomingCamps.map((camp) => (
                      <li key={camp.id} className="flex items-center justify-between py-2.5">
                        <div>
                          <p className="font-medium text-slate-900">{camp.name}</p>
                          <p className="text-xs text-slate-500">
                            {camp.location} · {new Date(camp.startDate).toLocaleDateString('en-IN')}
                          </p>
                        </div>
                        <Badge variant="default">{camp.category}</Badge>
                      </li>
                    ))}
                  </ul>
                )}
              </CardContent>
            </Card>

            <Card className="rounded-2xl border-slate-100 shadow-[0_4px_20px_-4px_rgba(15,23,42,0.06)]">
              <CardHeader className="flex flex-row items-center justify-between space-y-0">
                <CardTitle className="flex items-center gap-2 text-base">
                  <Bell className="h-4 w-4 text-blue-600" aria-hidden="true" />
                  Recent Notices
                </CardTitle>
                <Link to="/admin/notices" className="text-xs font-semibold text-blue-600 hover:underline">
                  Manage
                </Link>
              </CardHeader>
              <CardContent>
                {data.recentNotices.length === 0 ? (
                  <p className="text-sm text-slate-500">No published notices yet.</p>
                ) : (
                  <ul className="divide-y divide-slate-100 text-sm">
                    {data.recentNotices.map((notice) => (
                      <li key={notice.id} className="py-2.5">
                        <p className="font-medium text-slate-900">{notice.title}</p>
                        <p className="text-xs text-slate-500">{notice.category}</p>
                      </li>
                    ))}
                  </ul>
                )}
              </CardContent>
            </Card>

            <Card className="rounded-2xl border-slate-100 shadow-[0_4px_20px_-4px_rgba(15,23,42,0.06)]">
              <CardHeader className="flex flex-row items-center justify-between space-y-0">
                <CardTitle className="flex items-center gap-2 text-base">
                  <CalendarDays className="h-4 w-4 text-teal-600" aria-hidden="true" />
                  Upcoming Events &amp; Logs
                </CardTitle>
                <Link to="/admin/events" className="text-xs font-semibold text-teal-700 hover:underline">
                  Events
                </Link>
              </CardHeader>
              <CardContent>
                {data.upcomingEvents.length === 0 && data.recentActivities.length === 0 ? (
                  <p className="text-sm text-slate-500">No upcoming events or logs yet.</p>
                ) : (
                  <ul className="divide-y divide-slate-100 text-sm">
                    {data.upcomingEvents.map((ev) => (
                      <li key={ev.id} className="py-2">
                        <p className="font-medium text-slate-900">{ev.title}</p>
                        <p className="text-xs text-slate-500">
                          {new Date(ev.eventDate).toLocaleDateString('en-IN')}
                          {ev.venue ? ` · ${ev.venue}` : ''}
                        </p>
                      </li>
                    ))}
                    {data.recentActivities.slice(0, 3).map((act) => (
                      <li key={act.id} className="py-2">
                        <p className="font-mono text-xs font-medium text-slate-800">{act.action}</p>
                        <p className="text-xs text-slate-500">
                          {act.actorName} · {new Date(act.createdAt).toLocaleDateString('en-IN')}
                        </p>
                      </li>
                    ))}
                  </ul>
                )}
              </CardContent>
            </Card>
          </div>
        </>
      )}
    </div>
  );
}
