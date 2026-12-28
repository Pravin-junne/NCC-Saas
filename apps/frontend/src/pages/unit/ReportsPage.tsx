import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Award, Download, FileBarChart2, Printer, Tent, Users } from 'lucide-react';
import { useAuth } from '@/hooks/useAuth';
import { apiRequest, getApiBaseUrl } from '@/services/api';
import { BatchItem, ReportsOverviewResponse } from '@/types/operations';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { ExportButtons } from '@/components/ui/ExportButtons';
import { Input } from '@/components/ui/input';
import { DashboardSkeleton } from '@/components/ui/skeleton';

export function ReportsPage() {
  const { user, hasPermission } = useAuth();
  const isAdmin = user?.role === 'ADMIN';
  const canViewBatches = isAdmin || hasPermission('batches.view');

  const [batchId, setBatchId] = useState('');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');

  const queryParams = new URLSearchParams();
  if (batchId) queryParams.set('batchId', batchId);
  if (fromDate) queryParams.set('from', fromDate);
  if (toDate) queryParams.set('to', toDate);

  const reportsQuery = useQuery({
    queryKey: ['unit-reports', batchId, fromDate, toDate],
    queryFn: () =>
      apiRequest<ReportsOverviewResponse>(`/reports/overview?${queryParams.toString()}`),
  });

  const batchesQuery = useQuery({
    queryKey: ['batches'],
    queryFn: () => apiRequest<BatchItem[]>('/batches'),
    enabled: canViewBatches,
  });

  const buildExportUrl = (type: 'attendance' | 'cadets' | 'certificates') => {
    const params = new URLSearchParams(queryParams);
    params.set('type', type);
    return `${getApiBaseUrl()}/reports/export?${params.toString()}`;
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-bold text-navy-950">Reports &amp; Analytics</h1>
          <p className="text-sm text-slate-600">
            Analyze parade attendance, camp completion, and certificate outcomes with PDF, Excel, and CSV exports.
          </p>
        </div>

        <div className="no-print flex flex-wrap items-center gap-2">
          <ExportButtons
            disabled={!reportsQuery.data}
            pdfLabel="Full Report PDF"
            excelLabel="Full Report Excel"
            getOptions={() => {
              const d = reportsQuery.data!;
              return {
                fileName: 'ncc-unit-full-report',
                title: 'NCC Unit Performance & Operations Report',
                unitName: user?.unitName,
                metadata: [
                  { label: 'Active Cadets', value: String(d.summary.activeCadets) },
                  { label: 'Parades Held', value: String(d.summary.totalParades) },
                  { label: 'Overall Attendance', value: `${d.summary.overallAttendancePct}%` },
                  { label: 'Unit Camps', value: String(d.summary.totalCamps) },
                  { label: 'Certificates Passed', value: String(d.summary.certificatesPassed) },
                ],
                sections: [
                  {
                    sheetName: 'Attendance by Cadet',
                    heading: 'Cadet Attendance Standing',
                    columns: [
                      'Reg. No.',
                      'Cadet Name',
                      'Rank',
                      'Wing',
                      'Batch',
                      'Present',
                      'Absent',
                      'Excused',
                      'On Leave',
                      'Total Parades',
                      'Attendance %',
                    ],
                    rows: d.attendanceByCadet.map((r) => [
                      r.registrationNumber,
                      r.fullName,
                      r.rank,
                      r.wing,
                      r.batchName,
                      r.presentCount,
                      r.absentCount,
                      r.excusedCount,
                      r.onLeaveCount,
                      r.totalSessions,
                      `${r.attendancePct}%`,
                    ]),
                  },
                  {
                    sheetName: 'Batch Performance',
                    heading: 'Batch Attendance Performance',
                    columns: [
                      'Batch Name',
                      'Academic Year',
                      'Active Cadets',
                      'Parades Held',
                      'Avg Attendance %',
                    ],
                    rows: d.batchSummary.map((b) => [
                      b.name,
                      b.academicYear,
                      b.activeCadetCount,
                      b.paradeCount,
                      `${b.averageAttendancePct}%`,
                    ]),
                  },
                  {
                    sheetName: 'Camp Summary',
                    heading: 'Camp Participation Summary',
                    columns: [
                      'Camp Name',
                      'Category',
                      'Status',
                      'Nominated',
                      'Approved',
                      'Attended',
                      'Completed',
                    ],
                    rows: d.campSummary.map((c) => [
                      c.name,
                      c.category,
                      c.status,
                      c.nominatedCount,
                      c.approvedCount,
                      c.attendedCount,
                      c.completedCount,
                    ]),
                  },
                  {
                    sheetName: 'Certificates Summary',
                    heading: 'Certificate Outcomes Summary',
                    columns: ['Category', 'Result', 'Count'],
                    rows: d.certificateSummary.map((g) => [g.category, g.result, g.count]),
                  },
                ],
              };
            }}
          />
          <Button type="button" size="sm" variant="outline" onClick={() => window.print()}>
            <Printer className="h-4 w-4" aria-hidden="true" />
            <span>Print Report</span>
          </Button>
          <a
            href={buildExportUrl('attendance')}
            className="inline-flex h-9 items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 text-sm font-medium text-slate-800 hover:bg-slate-50"
          >
            <Download className="h-4 w-4" aria-hidden="true" />
            <span>Attendance CSV</span>
          </a>
          <a
            href={buildExportUrl('cadets')}
            className="inline-flex h-9 items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 text-sm font-medium text-slate-800 hover:bg-slate-50"
          >
            <Download className="h-4 w-4" aria-hidden="true" />
            <span>Cadets CSV</span>
          </a>
          <a
            href={buildExportUrl('certificates')}
            className="inline-flex h-9 items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 text-sm font-medium text-slate-800 hover:bg-slate-50"
          >
            <Download className="h-4 w-4" aria-hidden="true" />
            <span>Certificates CSV</span>
          </a>
        </div>
      </div>

      <Card className="no-print">
        <CardContent className="pt-5">
          <search>
            <form
              onSubmit={(e) => e.preventDefault()}
              className="grid grid-cols-1 gap-3 sm:grid-cols-3"
            >
              {canViewBatches ? (
                <div>
                  <label htmlFor="rep-batch" className="mb-1 block text-xs font-medium text-slate-600">
                    Batch Filter
                  </label>
                  <select
                    id="rep-batch"
                    value={batchId}
                    onChange={(e) => setBatchId(e.target.value)}
                    className="h-10 w-full rounded-md border border-slate-300 bg-white px-3 text-sm text-slate-900"
                  >
                    <option value="">All Batches</option>
                    {(batchesQuery.data ?? []).map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.name} ({b.academicYear})
                      </option>
                    ))}
                  </select>
                </div>
              ) : null}

              <div>
                <label htmlFor="rep-from" className="mb-1 block text-xs font-medium text-slate-600">
                  From Date
                </label>
                <Input
                  id="rep-from"
                  type="date"
                  value={fromDate}
                  onChange={(e) => setFromDate(e.target.value)}
                />
              </div>

              <div>
                <label htmlFor="rep-to" className="mb-1 block text-xs font-medium text-slate-600">
                  To Date
                </label>
                <Input
                  id="rep-to"
                  type="date"
                  value={toDate}
                  onChange={(e) => setToDate(e.target.value)}
                />
              </div>
            </form>
          </search>
        </CardContent>
      </Card>

      {reportsQuery.isLoading ? (
        <DashboardSkeleton cards={5} />
      ) : reportsQuery.isError || !reportsQuery.data ? (
        <Card>
          <CardContent className="p-6 text-sm text-red-700">
            Unable to load reports data.
          </CardContent>
        </Card>
      ) : (
        <>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
            {[
              { label: 'Active Cadets', value: reportsQuery.data.summary.activeCadets, icon: Users },
              { label: 'Parades Held', value: reportsQuery.data.summary.totalParades, icon: FileBarChart2 },
              {
                label: 'Overall Attendance',
                value: `${reportsQuery.data.summary.overallAttendancePct}%`,
                icon: FileBarChart2,
              },
              { label: 'Unit Camps', value: reportsQuery.data.summary.totalCamps, icon: Tent },
              {
                label: 'Certificates Passed',
                value: reportsQuery.data.summary.certificatesPassed,
                icon: Award,
              },
            ].map((kpi) => {
              const Icon = kpi.icon;
              return (
                <Card key={kpi.label}>
                  <CardContent className="flex items-center justify-between p-4">
                    <div>
                      <p className="text-xs font-medium text-slate-500">{kpi.label}</p>
                      <p className="mt-1 text-2xl font-bold text-navy-950">{kpi.value}</p>
                    </div>
                    <Icon className="h-5 w-5 text-navy-700" aria-hidden="true" />
                  </CardContent>
                </Card>
              );
            })}
          </div>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle>Batch Attendance Performance</CardTitle>
                <CardDescription>Average attendance percentage across unit batches</CardDescription>
              </CardHeader>
              <CardContent className="h-72">
                {reportsQuery.data.batchSummary.length === 0 ? (
                  <p className="text-sm text-slate-500">No batch data available.</p>
                ) : (
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={reportsQuery.data.batchSummary}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                      <XAxis dataKey="name" tick={{ fontSize: 12 }} />
                      <YAxis domain={[0, 100]} tick={{ fontSize: 12 }} />
                      <Tooltip />
                      <Bar dataKey="averageAttendancePct" name="Attendance %" fill="#ea580c" radius={[6, 6, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle id="camp-report-title">Camp Participation Summary</CardTitle>
                <CardDescription>Nominated, approved, and completed counts</CardDescription>
              </CardHeader>
              <CardContent>
                {reportsQuery.data.campSummary.length === 0 ? (
                  <p className="text-sm text-slate-500">No camps recorded.</p>
                ) : (
                  <div
                    tabIndex={0}
                    role="region"
                    aria-labelledby="camp-report-title"
                    className="stacked-table-region overflow-x-auto"
                  >
                    <table className="stacked-table w-full text-left text-sm">
                      <thead>
                        <tr className="border-b border-slate-200 text-xs uppercase text-slate-500">
                          <th scope="col" className="py-2 pr-3">Camp</th>
                          <th scope="col" className="py-2 pr-3">Nominated</th>
                          <th scope="col" className="py-2 pr-3">Approved</th>
                          <th scope="col" className="py-2">Completed</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {reportsQuery.data.campSummary.map((c) => (
                          <tr key={c.id}>
                            <th scope="row" className="py-2.5 pr-3 font-medium text-slate-900">
                              {c.name} <span className="text-xs font-normal text-slate-500">({c.category})</span>
                            </th>
                            <td data-label="Nominated" className="py-2.5 pr-3">{c.nominatedCount}</td>
                            <td data-label="Approved" className="py-2.5 pr-3">{c.approvedCount}</td>
                            <td data-label="Completed" className="py-2.5">{c.completedCount}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </CardContent>
            </Card>
          </div>

          <Card>
            <CardHeader>
              <CardTitle id="cadet-attendance-report-title">Cadet Attendance Standing</CardTitle>
              <CardDescription>Individual parade attendance breakdown</CardDescription>
            </CardHeader>
            <CardContent>
              {reportsQuery.data.attendanceByCadet.length === 0 ? (
                <p className="text-sm text-slate-500">No active cadets in scope.</p>
              ) : (
                <div
                  tabIndex={0}
                  role="region"
                  aria-labelledby="cadet-attendance-report-title"
                  className="stacked-table-region overflow-x-auto"
                >
                  <table className="stacked-table w-full text-left text-sm">
                    <thead>
                      <tr className="border-b border-slate-200 text-xs uppercase text-slate-500">
                        <th scope="col" className="py-2.5 pr-4">Cadet</th>
                        <th scope="col" className="py-2.5 pr-4">Reg. No.</th>
                        <th scope="col" className="py-2.5 pr-4">Batch</th>
                        <th scope="col" className="py-2.5 pr-4">Present / Total</th>
                        <th scope="col" className="py-2.5">Attendance %</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {reportsQuery.data.attendanceByCadet.map((row) => (
                        <tr key={row.cadetId}>
                          <th scope="row" className="py-2.5 pr-4 font-medium text-slate-900">
                            {row.fullName}
                            <div className="text-xs font-normal text-slate-500">{row.rank}</div>
                          </th>
                          <td data-label="Reg. No." className="py-2.5 pr-4 font-mono text-xs text-slate-700">
                            {row.registrationNumber}
                          </td>
                          <td data-label="Batch" className="py-2.5 pr-4 text-slate-700">{row.batchName}</td>
                          <td data-label="Present / Total" className="py-2.5 pr-4 text-slate-700">
                            {row.presentCount} / {row.totalSessions}
                          </td>
                          <td data-label="Attendance %" className="py-2.5">
                            <Badge
                              variant={
                                row.attendancePct >= 75
                                  ? 'success'
                                  : row.attendancePct >= 50
                                    ? 'warning'
                                    : 'danger'
                              }
                            >
                              {row.attendancePct}%
                            </Badge>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}
