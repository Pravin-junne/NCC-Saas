import { useEffect, useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import {
  CalendarPlus,
  CheckCheck,
  ClipboardCheck,
  Printer,
  Save,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { useAuth } from '@/hooks/useAuth';
import { useToast } from '@/contexts/ToastContext';
import { apiRequest, ApiClientError } from '@/services/api';
import {
  AttendanceStatus,
  BatchItem,
  ParadeRosterResponse,
  ParadeSummaryItem,
} from '@/types/operations';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { ExportButtons } from '@/components/ui/ExportButtons';
import { Input } from '@/components/ui/input';
import { TableSkeleton } from '@/components/ui/skeleton';

const createParadeFormSchema = z.object({
  title: z.string().trim().min(2, 'Enter parade title.').max(140),
  sessionDate: z.string().min(1, 'Select parade date.'),
  batchId: z.string().optional(),
  startTime: z.string().trim().max(20).optional(),
  endTime: z.string().trim().max(20).optional(),
  venue: z.string().trim().max(140).optional(),
  remarks: z.string().trim().max(500).optional(),
});

type CreateParadeFormValues = z.infer<typeof createParadeFormSchema>;

interface DraftAttendanceRow {
  status: AttendanceStatus | '';
  remarks: string;
  correctionReason: string;
}

const STATUS_OPTIONS: Array<{
  value: AttendanceStatus;
  label: string;
  shortLabel: string;
  activeClass: string;
}> = [
  {
    value: 'PRESENT',
    label: 'Present',
    shortLabel: 'P',
    activeClass: 'border-emerald-600 bg-emerald-600 text-white shadow-2xs',
  },
  {
    value: 'ABSENT',
    label: 'Absent',
    shortLabel: 'A',
    activeClass: 'border-rose-600 bg-rose-600 text-white shadow-2xs',
  },
  {
    value: 'EXCUSED',
    label: 'Excused',
    shortLabel: 'E',
    activeClass: 'border-amber-500 bg-amber-500 text-white shadow-2xs',
  },
  {
    value: 'ON_LEAVE',
    label: 'On Leave',
    shortLabel: 'L',
    activeClass: 'border-sky-600 bg-sky-600 text-white shadow-2xs',
  },
];

export function AttendancePage() {
  const { user, hasPermission } = useAuth();
  const toast = useToast();
  const queryClient = useQueryClient();

  const isAdmin = user?.role === 'ADMIN';
  const canViewBatches = isAdmin || hasPermission('batches.view');
  const canMarkAttendance = isAdmin || hasPermission('attendance.mark');

  const [search, setSearch] = useState('');
  const [batchFilter, setBatchFilter] = useState('');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [selectedParadeId, setSelectedParadeId] = useState<string | null>(null);
  const [draftRows, setDraftRows] = useState<Record<string, DraftAttendanceRow>>({});
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(
    null,
  );

  const createDialogRef = useRef<HTMLDialogElement>(null);

  const queryParams = new URLSearchParams();
  if (search.trim()) queryParams.set('search', search.trim());
  if (batchFilter) queryParams.set('batchId', batchFilter);
  if (fromDate) queryParams.set('from', fromDate);
  if (toDate) queryParams.set('to', toDate);

  const paradesQuery = useQuery({
    queryKey: ['parades', search, batchFilter, fromDate, toDate],
    queryFn: () => apiRequest<ParadeSummaryItem[]>(`/parades?${queryParams.toString()}`),
  });

  const batchesQuery = useQuery({
    queryKey: ['batches'],
    queryFn: () => apiRequest<BatchItem[]>('/batches'),
    enabled: canViewBatches,
  });

  const effectiveParadeId = selectedParadeId ?? paradesQuery.data?.[0]?.id ?? null;

  const rosterQuery = useQuery({
    queryKey: ['parade-roster', effectiveParadeId],
    queryFn: () => apiRequest<ParadeRosterResponse>(`/parades/${effectiveParadeId}`),
    enabled: Boolean(effectiveParadeId),
  });

  useEffect(() => {
    if (!rosterQuery.data) return;
    const nextDraft: Record<string, DraftAttendanceRow> = {};
    for (const entry of rosterQuery.data.roster) {
      nextDraft[entry.cadetId] = {
        status: entry.status ?? '',
        remarks: entry.remarks ?? '',
        correctionReason: entry.correctionReason ?? '',
      };
    }
    setDraftRows(nextDraft);
  }, [rosterQuery.data]);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<CreateParadeFormValues>({
    resolver: zodResolver(createParadeFormSchema),
    mode: 'onBlur',
    reValidateMode: 'onChange',
    defaultValues: {
      sessionDate: new Date().toISOString().slice(0, 10),
    },
  });

  const invalidateAttendance = () => {
    void queryClient.invalidateQueries({ queryKey: ['parades'] });
    void queryClient.invalidateQueries({ queryKey: ['parade-roster'] });
    void queryClient.invalidateQueries({ queryKey: ['cadets'] });
    void queryClient.invalidateQueries({ queryKey: ['dashboard-unit'] });
    void queryClient.invalidateQueries({ queryKey: ['dashboard-operator'] });
  };

  const createParadeMutation = useMutation({
    mutationFn: (values: CreateParadeFormValues) =>
      apiRequest<ParadeSummaryItem>('/parades', {
        method: 'POST',
        body: JSON.stringify({
          title: values.title,
          sessionDate: values.sessionDate,
          batchId: values.batchId || null,
          startTime: values.startTime || undefined,
          endTime: values.endTime || undefined,
          venue: values.venue || undefined,
          remarks: values.remarks || undefined,
        }),
      }),
    onSuccess: (created) => {
      invalidateAttendance();
      createDialogRef.current?.close();
      reset({ sessionDate: new Date().toISOString().slice(0, 10) });
      setSelectedParadeId(created.id);
      setFeedback({ type: 'success', message: `Scheduled parade "${created.title}".` });
    },
    onError: (err) => {
      setFeedback({
        type: 'error',
        message: err instanceof ApiClientError ? err.message : 'Unable to schedule parade.',
      });
    },
  });

  const saveAttendanceMutation = useMutation({
    mutationFn: (payload: {
      paradeId: string;
      records: Array<{
        cadetId: string;
        status: AttendanceStatus;
        remarks?: string | null;
        correctionReason?: string | null;
      }>;
    }) =>
      apiRequest<{ paradeId: string; updatedCount: number }>(
        `/parades/${payload.paradeId}/attendance`,
        {
          method: 'PUT',
          body: JSON.stringify({ records: payload.records }),
        },
      ),
    onSuccess: (res) => {
      invalidateAttendance();
      setFeedback({
        type: 'success',
        message: `Saved attendance for ${res.updatedCount} cadet(s).`,
      });
    },
    onError: (err) => {
      setFeedback({
        type: 'error',
        message: err instanceof ApiClientError ? err.message : 'Unable to save attendance.',
      });
    },
  });

  const deleteParadeMutation = useMutation({
    mutationFn: (paradeId: string) =>
      apiRequest<{ deleted: boolean }>(`/parades/${paradeId}`, { method: 'DELETE' }),
    onSuccess: (_, deletedId) => {
      if (selectedParadeId === deletedId) {
        setSelectedParadeId(null);
      }
      invalidateAttendance();
      setFeedback({ type: 'success', message: 'Parade session deleted.' });
    },
    onError: (err) => {
      setFeedback({
        type: 'error',
        message: err instanceof ApiClientError ? err.message : 'Unable to delete parade.',
      });
    },
  });

  const handleMarkAllPresent = () => {
    if (!rosterQuery.data) return;
    setDraftRows((prev) => {
      const updated = { ...prev };
      for (const entry of rosterQuery.data!.roster) {
        updated[entry.cadetId] = {
          status: 'PRESENT',
          remarks: prev[entry.cadetId]?.remarks ?? '',
          correctionReason: prev[entry.cadetId]?.correctionReason ?? '',
        };
      }
      return updated;
    });
  };

  const handleSaveAttendance = () => {
    if (!effectiveParadeId || !rosterQuery.data) return;
    const records = Object.entries(draftRows)
      .filter(([, row]) => row.status !== '')
      .map(([cadetId, row]) => ({
        cadetId,
        status: row.status as AttendanceStatus,
        remarks: row.remarks.trim() || null,
        correctionReason: row.correctionReason.trim() || null,
      }));

    if (records.length === 0) {
      setFeedback({
        type: 'error',
        message: 'Select attendance status for at least one cadet before saving.',
      });
      return;
    }

    saveAttendanceMutation.mutate({ paradeId: effectiveParadeId, records });
  };

  const roster = rosterQuery.data?.roster ?? [];
  const draftCounts = roster.reduce(
    (acc, entry) => {
      const status = draftRows[entry.cadetId]?.status;
      if (status === 'PRESENT') acc.present += 1;
      else if (status === 'ABSENT') acc.absent += 1;
      else if (status === 'EXCUSED') acc.excused += 1;
      else if (status === 'ON_LEAVE') acc.onLeave += 1;
      else acc.unmarked += 1;
      return acc;
    },
    { present: 0, absent: 0, excused: 0, onLeave: 0, unmarked: 0 },
  );

  const activeBatches = (batchesQuery.data ?? []).filter((b) => b.status === 'ACTIVE');

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-bold text-navy-950">Parade &amp; Attendance Management</h1>
          <p className="text-sm text-slate-600">
            Schedule unit parades, mark batch attendance rosters, and maintain correction trails.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <ExportButtons
            disabled={(paradesQuery.data?.length ?? 0) === 0}
            pdfLabel="Sessions PDF"
            excelLabel="Sessions Excel"
            getOptions={() => ({
              fileName: 'ncc-parade-sessions',
              title: 'NCC Parade Sessions Summary',
              unitName: user?.unitName,
              sections: [
                {
                  sheetName: 'Parade Sessions',
                  heading: 'Scheduled Parades & Attendance Summary',
                  columns: [
                    'Parade Title',
                    'Date',
                    'Batch',
                    'Venue',
                    'Present',
                    'Absent',
                    'Excused',
                    'On Leave',
                    'Total Marked',
                    'Attendance %',
                  ],
                  rows: (paradesQuery.data ?? []).map((p) => [
                    p.title,
                    new Date(p.sessionDate).toLocaleDateString(),
                    p.batch ? `${p.batch.name} (${p.batch.academicYear})` : 'All Batches',
                    p.venue ?? '—',
                    p.summary.presentCount,
                    p.summary.absentCount,
                    p.summary.excusedCount,
                    p.summary.onLeaveCount,
                    p.summary.totalMarked,
                    `${p.summary.attendancePct}%`,
                  ]),
                },
              ],
            })}
          />
          {canMarkAttendance ? (
            <Button
              type="button"
              onClick={() => {
                setFeedback(null);
                createDialogRef.current?.showModal();
              }}
            >
              <CalendarPlus className="h-4 w-4" aria-hidden="true" />
              <span>Schedule Parade</span>
            </Button>
          ) : null}
        </div>
      </div>

      {feedback ? (
        <div
          role="status"
          aria-live="polite"
          className={`rounded-md border p-3 text-sm ${
            feedback.type === 'success'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
              : 'border-red-200 bg-red-50 text-red-800'
          }`}
        >
          {feedback.message}
        </div>
      ) : null}

      <Card>
        <CardContent className="pt-5">
          <search>
            <form
              onSubmit={(e) => e.preventDefault()}
              className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4"
            >
              <div>
                <label htmlFor="parade-search" className="mb-1 block text-xs font-medium text-slate-600">
                  Search Parade
                </label>
                <div className="relative">
                  <Search
                    className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400"
                    aria-hidden="true"
                  />
                  <Input
                    id="parade-search"
                    type="search"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Title or venue..."
                    className="pl-9"
                  />
                </div>
              </div>

              {canViewBatches ? (
                <div>
                  <label htmlFor="parade-batch-filter" className="mb-1 block text-xs font-medium text-slate-600">
                    Batch
                  </label>
                  <select
                    id="parade-batch-filter"
                    value={batchFilter}
                    onChange={(e) => setBatchFilter(e.target.value)}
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
                <label htmlFor="parade-from" className="mb-1 block text-xs font-medium text-slate-600">
                  From Date
                </label>
                <Input
                  id="parade-from"
                  type="date"
                  value={fromDate}
                  onChange={(e) => setFromDate(e.target.value)}
                />
              </div>

              <div>
                <label htmlFor="parade-to" className="mb-1 block text-xs font-medium text-slate-600">
                  To Date
                </label>
                <Input
                  id="parade-to"
                  type="date"
                  value={toDate}
                  onChange={(e) => setToDate(e.target.value)}
                />
              </div>
            </form>
          </search>
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Parade Sessions List */}
        <Card className="lg:col-span-4">
          <CardHeader>
            <CardTitle>Parade Sessions</CardTitle>
            <CardDescription>Select a session to view or mark attendance</CardDescription>
          </CardHeader>
          <CardContent className="space-y-2">
            {paradesQuery.isLoading ? (
              <p className="text-sm text-slate-600">Loading parades...</p>
            ) : paradesQuery.isError ? (
              <p className="text-sm text-red-700">Failed to load parades.</p>
            ) : (paradesQuery.data?.length ?? 0) === 0 ? (
              <p className="text-sm text-slate-500">
                No parade sessions scheduled yet.
              </p>
            ) : (
              paradesQuery.data?.map((parade) => {
                const isSelected = parade.id === effectiveParadeId;
                return (
                  <div
                    key={parade.id}
                    className={`rounded-xl border p-3 transition-colors ${
                      isSelected
                        ? 'border-[#ea580c] bg-orange-50/50'
                        : 'border-slate-200 bg-white hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setFeedback(null);
                          setSelectedParadeId(parade.id);
                        }}
                        className="min-w-0 flex-1 text-left"
                      >
                        <p className="truncate font-semibold text-navy-950">{parade.title}</p>
                        <p className="text-xs text-slate-600">
                          {new Date(parade.sessionDate).toLocaleDateString()}
                          {parade.batch ? ` · ${parade.batch.name}` : ' · All Batches'}
                        </p>
                        {parade.venue ? (
                          <p className="mt-0.5 truncate text-xs text-slate-500">{parade.venue}</p>
                        ) : null}
                      </button>

                      <div className="flex flex-col items-end gap-1">
                        <Badge variant={parade.summary.totalMarked > 0 ? 'default' : 'neutral'}>
                          {parade.summary.totalMarked > 0
                            ? `${parade.summary.attendancePct}% (${parade.summary.presentCount}/${parade.summary.totalMarked})`
                            : 'Unmarked'}
                        </Badge>
                        {isAdmin ? (
                          <button
                            type="button"
                            onClick={() => deleteParadeMutation.mutate(parade.id)}
                            className="rounded p-1 text-slate-400 hover:bg-red-50 hover:text-red-700"
                            aria-label={`Delete parade ${parade.title}`}
                          >
                            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                        ) : null}
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </CardContent>
        </Card>

        {/* Attendance Roster */}
        <Card className="lg:col-span-8">
          <CardHeader>
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <CardTitle id="attendance-roster-title" className="flex items-center gap-2">
                  <ClipboardCheck className="h-5 w-5 text-navy-800" aria-hidden="true" />
                  <span>
                    {rosterQuery.data?.parade.title ?? 'Attendance Roster'}
                  </span>
                </CardTitle>
                <CardDescription>
                  {rosterQuery.data
                    ? `${new Date(rosterQuery.data.parade.sessionDate).toLocaleDateString()}${
                        rosterQuery.data.parade.venue ? ` · ${rosterQuery.data.parade.venue}` : ''
                      }${
                        rosterQuery.data.parade.batch
                          ? ` · ${rosterQuery.data.parade.batch.name}`
                          : ' · Unit-wide'
                      }`
                    : 'Choose a parade session from the left panel'}
                </CardDescription>
              </div>

              {roster.length > 0 ? (
                <div className="no-print flex flex-wrap gap-2">
                  <ExportButtons
                    pdfLabel="Roster PDF"
                    excelLabel="Roster Excel"
                    getOptions={() => ({
                      fileName: `parade-attendance-${rosterQuery.data?.parade.sessionDate.slice(0, 10) ?? 'roster'}`,
                      title: rosterQuery.data?.parade.title ?? 'Parade Attendance Roster',
                      unitName: user?.unitName,
                      subtitle: rosterQuery.data
                        ? `${new Date(rosterQuery.data.parade.sessionDate).toLocaleDateString()}${
                            rosterQuery.data.parade.venue ? ` · ${rosterQuery.data.parade.venue}` : ''
                          }`
                        : undefined,
                      metadata: [
                        { label: 'Present', value: String(draftCounts.present) },
                        { label: 'Absent', value: String(draftCounts.absent) },
                        { label: 'Excused', value: String(draftCounts.excused) },
                        { label: 'On Leave', value: String(draftCounts.onLeave) },
                      ],
                      sections: [
                        {
                          sheetName: 'Attendance Roster',
                          heading: 'Cadet Attendance Roster',
                          columns: [
                            'Reg. No.',
                            'Cadet Name',
                            'Rank',
                            'Wing',
                            'Batch',
                            'Status',
                            'Remarks',
                            'Correction Reason',
                            'Marked By',
                          ],
                          rows: roster.map((entry) => [
                            entry.registrationNumber,
                            entry.fullName,
                            entry.rank,
                            entry.wing,
                            entry.batchName ?? 'Unassigned',
                            draftRows[entry.cadetId]?.status || 'UNMARKED',
                            draftRows[entry.cadetId]?.remarks || '—',
                            draftRows[entry.cadetId]?.correctionReason || '—',
                            entry.markedByName ?? '—',
                          ]),
                        },
                      ],
                    })}
                  />
                  <Button type="button" size="sm" variant="outline" onClick={() => window.print()}>
                    <Printer className="h-4 w-4" aria-hidden="true" />
                    <span>Print Roster</span>
                  </Button>
                  {canMarkAttendance ? (
                    <>
                      <Button type="button" size="sm" variant="outline" onClick={handleMarkAllPresent}>
                        <CheckCheck className="h-4 w-4" aria-hidden="true" />
                        <span>Mark All Present</span>
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        disabled={saveAttendanceMutation.isPending}
                        onClick={() => {
                          handleSaveAttendance();
                          toast.info('Saving parade attendance...');
                        }}
                      >
                        <Save className="h-4 w-4" aria-hidden="true" />
                        <span>{saveAttendanceMutation.isPending ? 'Saving...' : 'Save Attendance'}</span>
                      </Button>
                    </>
                  ) : null}
                </div>
              ) : null}
            </div>
          </CardHeader>

          <CardContent className="space-y-4">
            {!effectiveParadeId ? (
              <p className="text-sm text-slate-500">No parade session selected.</p>
            ) : rosterQuery.isLoading ? (
              <TableSkeleton rows={5} />
            ) : rosterQuery.isError ? (
              <p className="text-sm text-red-700">Failed to load attendance roster.</p>
            ) : roster.length === 0 ? (
              <p className="text-sm text-slate-500">
                No active cadets enrolled in this parade’s scope yet.
              </p>
            ) : (
              <>
                <div className="flex flex-wrap gap-2">
                  <Badge variant="success">Present: {draftCounts.present}</Badge>
                  <Badge variant="danger">Absent: {draftCounts.absent}</Badge>
                  <Badge variant="warning">Excused: {draftCounts.excused}</Badge>
                  <Badge variant="neutral">On Leave: {draftCounts.onLeave}</Badge>
                  {draftCounts.unmarked > 0 ? (
                    <Badge variant="neutral">Unmarked: {draftCounts.unmarked}</Badge>
                  ) : null}
                </div>

                <div
                  tabIndex={0}
                  role="region"
                  aria-labelledby="attendance-roster-title"
                  className="stacked-table-region overflow-x-auto"
                >
                  <table className="stacked-table w-full text-left text-sm">
                    <thead>
                      <tr className="border-b border-slate-200 text-xs uppercase text-slate-500">
                        <th scope="col" className="py-2.5 pr-4">Cadet</th>
                        <th scope="col" className="py-2.5 pr-4">Status</th>
                        <th scope="col" className="py-2.5">Remarks</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {roster.map((entry) => {
                        const row = draftRows[entry.cadetId] ?? {
                          status: entry.status ?? '',
                          remarks: entry.remarks ?? '',
                          correctionReason: entry.correctionReason ?? '',
                        };

                        return (
                          <tr key={entry.cadetId}>
                            <th scope="row" className="py-3 pr-4 font-medium text-slate-900">
                              <div>{entry.fullName}</div>
                              <div className="text-xs font-normal text-slate-500">
                                {entry.registrationNumber} · {entry.rank}
                              </div>
                              {entry.correctedByName ? (
                                <div className="text-[11px] font-normal text-amber-700">
                                  Corrected by {entry.correctedByName}
                                </div>
                              ) : entry.markedByName ? (
                                <div className="text-[11px] font-normal text-slate-400">
                                  Marked by {entry.markedByName}
                                </div>
                              ) : null}
                            </th>
                            <td data-label="Status" className="py-3 pr-4">
                              <div
                                role="group"
                                aria-label={`Attendance status for ${entry.fullName}`}
                                className="inline-flex flex-wrap gap-1"
                              >
                                {STATUS_OPTIONS.map((opt) => {
                                  const isSelected = row.status === opt.value;
                                  return (
                                    <button
                                      key={opt.value}
                                      type="button"
                                      disabled={!canMarkAttendance}
                                      aria-pressed={isSelected}
                                      title={opt.label}
                                      onClick={() => {
                                        setDraftRows((prev) => ({
                                          ...prev,
                                          [entry.cadetId]: {
                                            ...row,
                                            status: opt.value,
                                          },
                                        }));
                                      }}
                                      className={`inline-flex h-9 min-w-[2.4rem] items-center justify-center rounded-md border px-2 text-xs font-semibold transition-colors disabled:opacity-60 ${
                                        isSelected
                                          ? opt.activeClass
                                          : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                                      }`}
                                    >
                                      <span className="sm:hidden">{opt.shortLabel}</span>
                                      <span className="hidden sm:inline">{opt.label}</span>
                                    </button>
                                  );
                                })}
                              </div>
                            </td>
                            <td data-label="Remarks" className="py-3">
                              <Input
                                aria-label={`Remarks for ${entry.fullName}`}
                                disabled={!canMarkAttendance}
                                value={row.remarks}
                                onChange={(e) => {
                                  const val = e.target.value;
                                  setDraftRows((prev) => ({
                                    ...prev,
                                    [entry.cadetId]: {
                                      ...row,
                                      remarks: val,
                                    },
                                  }));
                                }}
                                placeholder="Optional note..."
                                className="h-9 min-w-[140px]"
                              />
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Create Parade Dialog */}
      <dialog
        ref={createDialogRef}
        aria-labelledby="create-parade-title"
        className="w-full max-w-lg rounded-lg border border-slate-200 bg-white p-0 shadow-xl backdrop:bg-slate-900/50"
      >
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
          <h1 id="create-parade-title" className="text-base font-semibold text-navy-950">
            Schedule Parade Session
          </h1>
          <button
            type="button"
            onClick={() => createDialogRef.current?.close()}
            className="rounded p-1 text-slate-500 hover:bg-slate-100"
            aria-label="Close parade dialog"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <form
          method="POST"
          onSubmit={handleSubmit((values) => createParadeMutation.mutate(values))}
          noValidate
          className="space-y-4 p-5"
        >
          <div>
            <label htmlFor="parade-title" className="mb-1 block text-sm font-medium text-slate-800">
              Parade Title <span aria-hidden="true">*</span>
            </label>
            <Input
              id="parade-title"
              autoFocus
              placeholder="e.g., Sunday Morning Drill Parade"
              required
              aria-invalid={errors.title ? 'true' : 'false'}
              {...register('title')}
            />
            {errors.title ? <p className="mt-1 text-xs text-red-700">{errors.title.message}</p> : null}
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="parade-date" className="mb-1 block text-sm font-medium text-slate-800">
                Date <span aria-hidden="true">*</span>
              </label>
              <Input
                id="parade-date"
                type="date"
                required
                aria-invalid={errors.sessionDate ? 'true' : 'false'}
                {...register('sessionDate')}
              />
              {errors.sessionDate ? (
                <p className="mt-1 text-xs text-red-700">{errors.sessionDate.message}</p>
              ) : null}
            </div>

            <div>
              <label htmlFor="parade-batch" className="mb-1 block text-sm font-medium text-slate-800">
                Batch Scope
              </label>
              <select
                id="parade-batch"
                className="h-10 w-full rounded-md border border-slate-300 bg-white px-3 text-sm text-slate-900"
                {...register('batchId')}
              >
                <option value="">All Unit Batches</option>
                {activeBatches.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name} ({b.academicYear})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="parade-start" className="mb-1 block text-sm font-medium text-slate-800">
                Start Time
              </label>
              <Input id="parade-start" type="time" {...register('startTime')} />
            </div>

            <div>
              <label htmlFor="parade-end" className="mb-1 block text-sm font-medium text-slate-800">
                End Time
              </label>
              <Input id="parade-end" type="time" {...register('endTime')} />
            </div>
          </div>

          <div>
            <label htmlFor="parade-venue" className="mb-1 block text-sm font-medium text-slate-800">
              Venue / Parade Ground
            </label>
            <Input id="parade-venue" placeholder="e.g., Main College Parade Ground" {...register('venue')} />
          </div>

          <div className="flex justify-end gap-2 border-t border-slate-100 pt-4">
            <Button type="button" variant="outline" onClick={() => createDialogRef.current?.close()}>
              Cancel
            </Button>
            <Button type="submit" disabled={createParadeMutation.isPending}>
              Schedule Parade
            </Button>
          </div>
        </form>
      </dialog>
    </div>
  );
}
