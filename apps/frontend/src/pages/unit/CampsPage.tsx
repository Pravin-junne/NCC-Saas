import { useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import {
  Pencil,
  Plus,
  Search,
  Tent,
  Trash2,
  UserPlus,
  X,
} from 'lucide-react';
import { useAuth } from '@/hooks/useAuth';
import { apiRequest, ApiClientError } from '@/services/api';
import {
  CadetListResponse,
  CampCategory,
  CampDetailResponse,
  CampItem,
  CampStatus,
  ParticipantApprovalStatus,
} from '@/types/operations';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { ExportButtons } from '@/components/ui/ExportButtons';
import { Input } from '@/components/ui/input';
import { TableSkeleton } from '@/components/ui/skeleton';

const campFormSchema = z.object({
  name: z.string().trim().min(2, 'Enter camp name.').max(140),
  category: z.enum(['ATC', 'CATC', 'RDC', 'TSC', 'NSC', 'VSC', 'OTHER']),
  customType: z.string().trim().max(80).optional(),
  location: z.string().trim().min(2, 'Enter camp location.').max(140),
  startDate: z.string().min(1, 'Select start date.'),
  endDate: z.string().min(1, 'Select end date.'),
  capacity: z.string().optional(),
  description: z.string().trim().max(600).optional(),
  status: z.enum(['UPCOMING', 'ONGOING', 'COMPLETED', 'CANCELLED']).optional(),
});

type CampFormValues = z.infer<typeof campFormSchema>;

function campStatusVariant(status: CampStatus) {
  if (status === 'UPCOMING') return 'default';
  if (status === 'ONGOING') return 'warning';
  if (status === 'COMPLETED') return 'success';
  return 'neutral';
}

function nominationVariant(status: ParticipantApprovalStatus) {
  if (status === 'APPROVED') return 'success';
  if (status === 'REJECTED' || status === 'WITHDRAWN') return 'danger';
  return 'warning';
}

export function CampsPage() {
  const { user, hasPermission } = useAuth();
  const queryClient = useQueryClient();

  const isAdmin = user?.role === 'ADMIN';
  const canManageParticipants = isAdmin || hasPermission('camps.participants.manage');
  const canViewCadets = isAdmin || hasPermission('cadets.view');

  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [selectedCampId, setSelectedCampId] = useState<string | null>(null);
  const [editingCamp, setEditingCamp] = useState<CampItem | null>(null);
  const [nominationCadetId, setNominationCadetId] = useState('');
  const [nominationRemarks, setNominationRemarks] = useState('');
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(
    null,
  );

  const campDialogRef = useRef<HTMLDialogElement>(null);

  const queryParams = new URLSearchParams();
  if (search.trim()) queryParams.set('search', search.trim());
  if (categoryFilter) queryParams.set('category', categoryFilter);
  if (statusFilter) queryParams.set('status', statusFilter);

  const campsQuery = useQuery({
    queryKey: ['camps', search, categoryFilter, statusFilter],
    queryFn: () => apiRequest<CampItem[]>(`/camps?${queryParams.toString()}`),
  });

  const effectiveCampId = selectedCampId ?? campsQuery.data?.[0]?.id ?? null;

  const detailQuery = useQuery({
    queryKey: ['camp-detail', effectiveCampId],
    queryFn: () => apiRequest<CampDetailResponse>(`/camps/${effectiveCampId}`),
    enabled: Boolean(effectiveCampId),
  });

  const cadetsQuery = useQuery({
    queryKey: ['cadets-for-camps'],
    queryFn: () => apiRequest<CadetListResponse>('/cadets?status=ACTIVE&pageSize=100'),
    enabled: canManageParticipants && canViewCadets,
  });

  const campForm = useForm<CampFormValues>({
    resolver: zodResolver(campFormSchema),
    mode: 'onBlur',
    reValidateMode: 'onChange',
    defaultValues: {
      category: 'ATC',
      status: 'UPCOMING',
    },
  });

  const invalidateCamps = () => {
    void queryClient.invalidateQueries({ queryKey: ['camps'] });
    void queryClient.invalidateQueries({ queryKey: ['camp-detail'] });
    void queryClient.invalidateQueries({ queryKey: ['dashboard-unit'] });
    void queryClient.invalidateQueries({ queryKey: ['dashboard-operator'] });
  };

  const saveCampMutation = useMutation({
    mutationFn: ({ id, values }: { id?: string; values: CampFormValues }) =>
      apiRequest<CampItem>(id ? `/camps/${id}` : '/camps', {
        method: id ? 'PATCH' : 'POST',
        body: JSON.stringify({
          name: values.name,
          category: values.category,
          customType: values.customType || undefined,
          location: values.location,
          startDate: values.startDate,
          endDate: values.endDate,
          capacity: values.capacity ? Number(values.capacity) : null,
          description: values.description || undefined,
          ...(id && values.status ? { status: values.status } : {}),
        }),
      }),
    onSuccess: (camp) => {
      invalidateCamps();
      campDialogRef.current?.close();
      setEditingCamp(null);
      setSelectedCampId(camp.id);
      setFeedback({ type: 'success', message: `Saved camp "${camp.name}".` });
    },
    onError: (err) => {
      setFeedback({
        type: 'error',
        message: err instanceof ApiClientError ? err.message : 'Unable to save camp.',
      });
    },
  });

  const deleteCampMutation = useMutation({
    mutationFn: (id: string) => apiRequest<{ deleted: boolean }>(`/camps/${id}`, { method: 'DELETE' }),
    onSuccess: (_, id) => {
      if (selectedCampId === id) setSelectedCampId(null);
      invalidateCamps();
      setFeedback({ type: 'success', message: 'Camp cancelled and archived.' });
    },
    onError: (err) => {
      setFeedback({
        type: 'error',
        message: err instanceof ApiClientError ? err.message : 'Unable to remove camp.',
      });
    },
  });

  const nominateMutation = useMutation({
    mutationFn: (payload: { campId: string; cadetId: string; remarks?: string }) =>
      apiRequest(`/camps/${payload.campId}/participants`, {
        method: 'POST',
        body: JSON.stringify({ cadetId: payload.cadetId, remarks: payload.remarks || undefined }),
      }),
    onSuccess: () => {
      invalidateCamps();
      setNominationCadetId('');
      setNominationRemarks('');
      setFeedback({ type: 'success', message: 'Cadet nominated for camp.' });
    },
    onError: (err) => {
      setFeedback({
        type: 'error',
        message: err instanceof ApiClientError ? err.message : 'Unable to nominate cadet.',
      });
    },
  });

  const updateParticipantMutation = useMutation({
    mutationFn: (payload: {
      campId: string;
      participantId: string;
      nominationStatus?: ParticipantApprovalStatus;
      attended?: boolean;
      completed?: boolean;
    }) =>
      apiRequest(`/camps/${payload.campId}/participants/${payload.participantId}`, {
        method: 'PATCH',
        body: JSON.stringify({
          ...(payload.nominationStatus !== undefined
            ? { nominationStatus: payload.nominationStatus }
            : {}),
          ...(payload.attended !== undefined ? { attended: payload.attended } : {}),
          ...(payload.completed !== undefined ? { completed: payload.completed } : {}),
        }),
      }),
    onSuccess: () => {
      invalidateCamps();
      setFeedback({ type: 'success', message: 'Participant record updated.' });
    },
    onError: (err) => {
      setFeedback({
        type: 'error',
        message: err instanceof ApiClientError ? err.message : 'Unable to update participant.',
      });
    },
  });

  const removeParticipantMutation = useMutation({
    mutationFn: (payload: { campId: string; participantId: string }) =>
      apiRequest(`/camps/${payload.campId}/participants/${payload.participantId}`, {
        method: 'DELETE',
      }),
    onSuccess: () => {
      invalidateCamps();
      setFeedback({ type: 'success', message: 'Participant removed from camp.' });
    },
    onError: (err) => {
      setFeedback({
        type: 'error',
        message: err instanceof ApiClientError ? err.message : 'Unable to remove participant.',
      });
    },
  });

  const openCreateCamp = () => {
    setFeedback(null);
    setEditingCamp(null);
    const today = new Date().toISOString().slice(0, 10);
    campForm.reset({
      name: '',
      category: 'ATC',
      customType: '',
      location: '',
      startDate: today,
      endDate: today,
      capacity: '',
      description: '',
      status: 'UPCOMING',
    });
    campDialogRef.current?.showModal();
  };

  const openEditCamp = (camp: CampItem) => {
    setFeedback(null);
    setEditingCamp(camp);
    campForm.reset({
      name: camp.name,
      category: camp.category,
      customType: camp.customType ?? '',
      location: camp.location,
      startDate: camp.startDate.slice(0, 10),
      endDate: camp.endDate.slice(0, 10),
      capacity: camp.capacity !== null ? String(camp.capacity) : '',
      description: camp.description ?? '',
      status: camp.status,
    });
    campDialogRef.current?.showModal();
  };

  const nominatedIds = new Set(
    (detailQuery.data?.participants ?? []).map((p) => p.cadetId),
  );
  const availableCadets = (cadetsQuery.data?.items ?? []).filter(
    (c) => !nominatedIds.has(c.id),
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-bold text-navy-950">Camp Management</h1>
          <p className="text-sm text-slate-600">
            Schedule ATC, CATC, RDC, and national camps, nominate cadets, and track completion.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <ExportButtons
            disabled={(campsQuery.data?.length ?? 0) === 0}
            pdfLabel="Camps PDF"
            excelLabel="Camps Excel"
            getOptions={() => ({
              fileName: 'ncc-unit-camps',
              title: 'NCC Unit Camps & Nominations',
              unitName: user?.unitName,
              sections: [
                {
                  sheetName: 'Unit Camps',
                  heading: 'Camps Schedule & Stats',
                  columns: [
                    'Camp Name',
                    'Category',
                    'Location',
                    'Start Date',
                    'End Date',
                    'Capacity',
                    'Status',
                    'Nominated',
                    'Approved',
                    'Attended',
                    'Completed',
                  ],
                  rows: (campsQuery.data ?? []).map((c) => [
                    c.name,
                    c.category === 'OTHER' && c.customType ? c.customType : c.category,
                    c.location,
                    new Date(c.startDate).toLocaleDateString(),
                    new Date(c.endDate).toLocaleDateString(),
                    c.capacity ?? 'Unlimited',
                    c.status,
                    c.stats.totalNominated,
                    c.stats.approvedCount,
                    c.stats.attendedCount,
                    c.stats.completedCount,
                  ]),
                },
              ],
            })}
          />
          {isAdmin ? (
            <Button type="button" onClick={openCreateCamp}>
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>Create Camp</span>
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
              className="grid grid-cols-1 gap-3 sm:grid-cols-3"
            >
              <div>
                <label htmlFor="camp-search" className="mb-1 block text-xs font-medium text-slate-600">
                  Search Camps
                </label>
                <div className="relative">
                  <Search
                    className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400"
                    aria-hidden="true"
                  />
                  <Input
                    id="camp-search"
                    type="search"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Camp name or location..."
                    className="pl-9"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="camp-category-filter" className="mb-1 block text-xs font-medium text-slate-600">
                  Category
                </label>
                <select
                  id="camp-category-filter"
                  value={categoryFilter}
                  onChange={(e) => setCategoryFilter(e.target.value)}
                  className="h-10 w-full rounded-md border border-slate-300 bg-white px-3 text-sm text-slate-900"
                >
                  <option value="">All Categories</option>
                  {(['ATC', 'CATC', 'RDC', 'TSC', 'NSC', 'VSC', 'OTHER'] as CampCategory[]).map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="camp-status-filter" className="mb-1 block text-xs font-medium text-slate-600">
                  Status
                </label>
                <select
                  id="camp-status-filter"
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                  className="h-10 w-full rounded-md border border-slate-300 bg-white px-3 text-sm text-slate-900"
                >
                  <option value="">All Statuses</option>
                  <option value="UPCOMING">Upcoming</option>
                  <option value="ONGOING">Ongoing</option>
                  <option value="COMPLETED">Completed</option>
                  <option value="CANCELLED">Cancelled</option>
                </select>
              </div>
            </form>
          </search>
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Camps List */}
        <Card className="lg:col-span-5">
          <CardHeader>
            <CardTitle>Unit Camps</CardTitle>
            <CardDescription>Select a camp to manage nominations and attendance</CardDescription>
          </CardHeader>
          <CardContent className="space-y-2.5">
            {campsQuery.isLoading ? (
              <TableSkeleton rows={3} />
            ) : campsQuery.isError ? (
              <p className="text-sm text-red-700">Failed to load camps.</p>
            ) : (campsQuery.data?.length ?? 0) === 0 ? (
              <EmptyState
                icon={Tent}
                title="No camps scheduled"
                description="Add an ATC, CATC, RDC, TSC, NSC, or VSC camp to track nominations."
              />
            ) : (
              campsQuery.data?.map((camp) => {
                const selected = camp.id === effectiveCampId;
                return (
                  <div
                    key={camp.id}
                    className={`rounded-xl border p-3 transition-colors ${
                      selected
                        ? 'border-[#ea580c] bg-orange-50/50'
                        : 'border-slate-200 bg-white hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setFeedback(null);
                          setSelectedCampId(camp.id);
                        }}
                        className="min-w-0 flex-1 text-left"
                      >
                        <div className="flex items-center gap-2">
                          <span className="truncate font-semibold text-navy-950">{camp.name}</span>
                          <Badge variant="neutral">{camp.category}</Badge>
                        </div>
                        <p className="mt-0.5 text-xs text-slate-600">
                          {camp.location} · {new Date(camp.startDate).toLocaleDateString()} –{' '}
                          {new Date(camp.endDate).toLocaleDateString()}
                        </p>
                        <p className="mt-1 text-xs text-slate-500">
                          Nominated: {camp.stats.totalNominated}
                          {camp.capacity ? ` / ${camp.capacity}` : ''} · Approved:{' '}
                          {camp.stats.approvedCount} · Completed: {camp.stats.completedCount}
                        </p>
                      </button>

                      <div className="flex flex-col items-end gap-1.5">
                        <Badge variant={campStatusVariant(camp.status)}>{camp.status}</Badge>
                        {isAdmin ? (
                          <div className="flex gap-1">
                            <button
                              type="button"
                              onClick={() => openEditCamp(camp)}
                              className="rounded p-1 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
                              aria-label={`Edit camp ${camp.name}`}
                            >
                              <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                            </button>
                            <button
                              type="button"
                              onClick={() => deleteCampMutation.mutate(camp.id)}
                              className="rounded p-1 text-slate-400 hover:bg-red-50 hover:text-red-700"
                              aria-label={`Cancel camp ${camp.name}`}
                            >
                              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                            </button>
                          </div>
                        ) : null}
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </CardContent>
        </Card>

        {/* Camp Participants */}
        <Card className="lg:col-span-7">
          <CardHeader className="flex flex-row flex-wrap items-start justify-between gap-3">
            <div>
              <CardTitle id="camp-participants-title" className="flex items-center gap-2">
                <Tent className="h-5 w-5 text-navy-800" aria-hidden="true" />
                <span>{detailQuery.data?.camp.name ?? 'Camp Participants'}</span>
              </CardTitle>
              <CardDescription>
                {detailQuery.data
                  ? `${detailQuery.data.camp.location} · ${new Date(detailQuery.data.camp.startDate).toLocaleDateString()} to ${new Date(detailQuery.data.camp.endDate).toLocaleDateString()}`
                  : 'Select a camp to manage participants'}
              </CardDescription>
            </div>
            {detailQuery.data && detailQuery.data.participants.length > 0 ? (
              <ExportButtons
                pdfLabel="Roster PDF"
                excelLabel="Roster Excel"
                getOptions={() => ({
                  fileName: `camp-participants-${detailQuery.data?.camp.name.toLowerCase().replace(/[^a-z0-9]+/g, '-') ?? 'roster'}`,
                  title: `${detailQuery.data?.camp.name ?? 'Camp'} — Participants`,
                  unitName: user?.unitName,
                  subtitle: detailQuery.data
                    ? `${detailQuery.data.camp.location} · ${new Date(detailQuery.data.camp.startDate).toLocaleDateString()} to ${new Date(detailQuery.data.camp.endDate).toLocaleDateString()}`
                    : undefined,
                  sections: [
                    {
                      sheetName: 'Camp Participants',
                      heading: 'Camp Participants Roster',
                      columns: [
                        'Reg. No.',
                        'Cadet Name',
                        'Rank',
                        'Wing',
                        'Division',
                        'Nomination Status',
                        'Attended',
                        'Completed',
                        'Remarks',
                      ],
                      rows: (detailQuery.data?.participants ?? []).map((p) => [
                        p.cadet.registrationNumber,
                        p.cadet.fullName,
                        p.cadet.rank,
                        p.cadet.wing,
                        p.cadet.division ?? '—',
                        p.nominationStatus,
                        p.attended ? 'Yes' : 'No',
                        p.completed ? 'Yes' : 'No',
                        p.remarks ?? '—',
                      ]),
                    },
                  ],
                })}
              />
            ) : null}
          </CardHeader>

          <CardContent className="space-y-4">
            {canManageParticipants && effectiveCampId ? (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!nominationCadetId || !effectiveCampId) return;
                  nominateMutation.mutate({
                    campId: effectiveCampId,
                    cadetId: nominationCadetId,
                    remarks: nominationRemarks,
                  });
                }}
                className="flex flex-wrap items-end gap-2 rounded-md border border-slate-200 bg-slate-50 p-3"
              >
                <div className="w-full sm:min-w-[14rem] sm:flex-1">
                  <label htmlFor="camp-nominate-cadet" className="mb-1 block text-xs font-medium text-slate-700">
                    Nominate Active Cadet
                  </label>
                  <select
                    id="camp-nominate-cadet"
                    value={nominationCadetId}
                    onChange={(e) => setNominationCadetId(e.target.value)}
                    className="h-9 w-full rounded-md border border-slate-300 bg-white px-2.5 text-sm text-slate-900"
                  >
                    <option value="">Select cadet...</option>
                    {availableCadets.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.fullName} ({c.registrationNumber})
                      </option>
                    ))}
                  </select>
                </div>
                <div className="w-full sm:min-w-[10rem] sm:flex-1">
                  <label htmlFor="camp-nominate-remarks" className="mb-1 block text-xs font-medium text-slate-700">
                    Remarks
                  </label>
                  <Input
                    id="camp-nominate-remarks"
                    value={nominationRemarks}
                    onChange={(e) => setNominationRemarks(e.target.value)}
                    placeholder="Optional note..."
                    className="h-9"
                  />
                </div>
                <Button
                  type="submit"
                  size="sm"
                  disabled={!nominationCadetId || nominateMutation.isPending}
                >
                  <UserPlus className="h-4 w-4" aria-hidden="true" />
                  <span>Nominate</span>
                </Button>
              </form>
            ) : null}

            {!effectiveCampId ? (
              <p className="text-sm text-slate-500">No camp selected.</p>
            ) : detailQuery.isLoading ? (
              <p className="text-sm text-slate-600">Loading participants...</p>
            ) : (detailQuery.data?.participants.length ?? 0) === 0 ? (
              <p className="text-sm text-slate-500">No cadets nominated for this camp yet.</p>
            ) : (
              <div
                tabIndex={0}
                role="region"
                aria-labelledby="camp-participants-title"
                className="stacked-table-region overflow-x-auto"
              >
                <table className="stacked-table w-full text-left text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 text-xs uppercase text-slate-500">
                      <th scope="col" className="py-2.5 pr-4">Cadet</th>
                      <th scope="col" className="py-2.5 pr-4">Nomination</th>
                      <th scope="col" className="py-2.5 pr-4">Attended</th>
                      <th scope="col" className="py-2.5 pr-4">Completed</th>
                      {canManageParticipants ? <th scope="col" className="py-2.5 text-right">Remove</th> : null}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {detailQuery.data?.participants.map((p) => (
                      <tr key={p.id}>
                        <th scope="row" className="py-3 pr-4 font-medium text-slate-900">
                          <div>{p.cadet.fullName}</div>
                          <div className="text-xs font-normal text-slate-500">
                            {p.cadet.registrationNumber} · {p.cadet.rank}
                          </div>
                        </th>
                        <td data-label="Nomination" className="py-3 pr-4">
                          {canManageParticipants ? (
                            <select
                              aria-label={`Nomination status for ${p.cadet.fullName}`}
                              value={p.nominationStatus}
                              onChange={(e) =>
                                updateParticipantMutation.mutate({
                                  campId: effectiveCampId,
                                  participantId: p.id,
                                  nominationStatus: e.target.value as ParticipantApprovalStatus,
                                })
                              }
                              className="h-8 rounded-md border border-slate-300 bg-white px-2 text-xs text-slate-900"
                            >
                              <option value="NOMINATED">Nominated</option>
                              <option value="APPROVED">Approved</option>
                              <option value="REJECTED">Rejected</option>
                              <option value="WITHDRAWN">Withdrawn</option>
                            </select>
                          ) : (
                            <Badge variant={nominationVariant(p.nominationStatus)}>
                              {p.nominationStatus}
                            </Badge>
                          )}
                        </td>
                        <td data-label="Attended" className="py-3 pr-4">
                          <input
                            type="checkbox"
                            aria-label={`Attended for ${p.cadet.fullName}`}
                            disabled={!canManageParticipants}
                            checked={p.attended}
                            onChange={(e) =>
                              updateParticipantMutation.mutate({
                                campId: effectiveCampId,
                                participantId: p.id,
                                attended: e.target.checked,
                              })
                            }
                            className="h-4 w-4 accent-navy-800"
                          />
                        </td>
                        <td data-label="Completed" className="py-3 pr-4">
                          <input
                            type="checkbox"
                            aria-label={`Completed for ${p.cadet.fullName}`}
                            disabled={!canManageParticipants}
                            checked={p.completed}
                            onChange={(e) =>
                              updateParticipantMutation.mutate({
                                campId: effectiveCampId,
                                participantId: p.id,
                                completed: e.target.checked,
                              })
                            }
                            className="h-4 w-4 accent-navy-800"
                          />
                        </td>
                        {canManageParticipants ? (
                          <td data-label="Remove" className="py-3 text-right">
                            <button
                              type="button"
                              onClick={() =>
                                removeParticipantMutation.mutate({
                                  campId: effectiveCampId,
                                  participantId: p.id,
                                })
                              }
                              className="rounded p-1 text-slate-400 hover:bg-red-50 hover:text-red-700"
                              aria-label={`Remove ${p.cadet.fullName}`}
                            >
                              <Trash2 className="h-4 w-4" aria-hidden="true" />
                            </button>
                          </td>
                        ) : null}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Create / Edit Camp Dialog */}
      <dialog
        ref={campDialogRef}
        aria-labelledby="camp-dialog-title"
        className="w-full max-w-lg rounded-lg border border-slate-200 bg-white p-0 shadow-xl backdrop:bg-slate-900/50"
      >
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
          <h1 id="camp-dialog-title" className="text-base font-semibold text-navy-950">
            {editingCamp ? `Edit Camp — ${editingCamp.name}` : 'Create NCC Camp'}
          </h1>
          <button
            type="button"
            onClick={() => campDialogRef.current?.close()}
            className="rounded p-1 text-slate-500 hover:bg-slate-100"
            aria-label="Close camp dialog"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <form
          method="POST"
          onSubmit={campForm.handleSubmit((values) =>
            saveCampMutation.mutate({ id: editingCamp?.id, values }),
          )}
          noValidate
          className="space-y-4 p-5"
        >
          <div>
            <label htmlFor="camp-name" className="mb-1 block text-sm font-medium text-slate-800">
              Camp Name <span aria-hidden="true">*</span>
            </label>
            <Input
              id="camp-name"
              autoFocus
              required
              aria-invalid={campForm.formState.errors.name ? 'true' : 'false'}
              {...campForm.register('name')}
            />
            {campForm.formState.errors.name ? (
              <p className="mt-1 text-xs text-red-700">{campForm.formState.errors.name.message}</p>
            ) : null}
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="camp-category" className="mb-1 block text-sm font-medium text-slate-800">
                Category <span aria-hidden="true">*</span>
              </label>
              <select
                id="camp-category"
                className="h-10 w-full rounded-md border border-slate-300 bg-white px-3 text-sm text-slate-900"
                {...campForm.register('category')}
              >
                {(['ATC', 'CATC', 'RDC', 'TSC', 'NSC', 'VSC', 'OTHER'] as CampCategory[]).map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="camp-location" className="mb-1 block text-sm font-medium text-slate-800">
                Location <span aria-hidden="true">*</span>
              </label>
              <Input
                id="camp-location"
                required
                aria-invalid={campForm.formState.errors.location ? 'true' : 'false'}
                {...campForm.register('location')}
              />
            </div>

            <div>
              <label htmlFor="camp-start" className="mb-1 block text-sm font-medium text-slate-800">
                Start Date <span aria-hidden="true">*</span>
              </label>
              <Input id="camp-start" type="date" required {...campForm.register('startDate')} />
            </div>

            <div>
              <label htmlFor="camp-end" className="mb-1 block text-sm font-medium text-slate-800">
                End Date <span aria-hidden="true">*</span>
              </label>
              <Input id="camp-end" type="date" required {...campForm.register('endDate')} />
            </div>

            <div>
              <label htmlFor="camp-capacity" className="mb-1 block text-sm font-medium text-slate-800">
                Capacity
              </label>
              <Input id="camp-capacity" inputMode="numeric" placeholder="Optional" {...campForm.register('capacity')} />
            </div>

            {editingCamp ? (
              <div>
                <label htmlFor="camp-status" className="mb-1 block text-sm font-medium text-slate-800">
                  Status
                </label>
                <select
                  id="camp-status"
                  className="h-10 w-full rounded-md border border-slate-300 bg-white px-3 text-sm text-slate-900"
                  {...campForm.register('status')}
                >
                  <option value="UPCOMING">Upcoming</option>
                  <option value="ONGOING">Ongoing</option>
                  <option value="COMPLETED">Completed</option>
                  <option value="CANCELLED">Cancelled</option>
                </select>
              </div>
            ) : null}
          </div>

          <div>
            <label htmlFor="camp-desc" className="mb-1 block text-sm font-medium text-slate-800">
              Description
            </label>
            <textarea
              id="camp-desc"
              rows={3}
              className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-navy-600"
              {...campForm.register('description')}
            />
          </div>

          <div className="flex justify-end gap-2 border-t border-slate-100 pt-4">
            <Button type="button" variant="outline" onClick={() => campDialogRef.current?.close()}>
              Cancel
            </Button>
            <Button type="submit" disabled={saveCampMutation.isPending}>
              {editingCamp ? 'Save Changes' : 'Create Camp'}
            </Button>
          </div>
        </form>
      </dialog>
    </div>
  );
}
