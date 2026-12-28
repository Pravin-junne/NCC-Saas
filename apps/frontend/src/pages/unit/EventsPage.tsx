import { useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import {
  CalendarDays,
  Pencil,
  Plus,
  Search,
  Trash2,
  UserPlus,
  X,
} from 'lucide-react';
import { useAuth } from '@/hooks/useAuth';
import { apiRequest, ApiClientError } from '@/services/api';
import {
  CadetListResponse,
  EventDetailResponse,
  EventItem,
} from '@/types/operations';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { ExportButtons } from '@/components/ui/ExportButtons';
import { Input } from '@/components/ui/input';
import { TableSkeleton } from '@/components/ui/skeleton';

const eventFormSchema = z.object({
  title: z.string().trim().min(2, 'Enter event title.').max(140),
  category: z.string().trim().min(2, 'Enter event category.').max(60),
  eventDate: z.string().min(1, 'Select event date.'),
  venue: z.string().trim().max(140).optional(),
  description: z.string().trim().max(800).optional(),
  reportSummary: z.string().trim().max(1000).optional(),
  isPublic: z.boolean().default(false),
});

type EventFormValues = z.infer<typeof eventFormSchema>;

export function EventsPage() {
  const { user, hasPermission } = useAuth();
  const queryClient = useQueryClient();

  const isAdmin = user?.role === 'ADMIN';
  const canManageEvents = isAdmin || hasPermission('events.manage');
  const canViewCadets = isAdmin || hasPermission('cadets.view');

  const [search, setSearch] = useState('');
  const [visibilityFilter, setVisibilityFilter] = useState('');
  const [selectedEventId, setSelectedEventId] = useState<string | null>(null);
  const [editingEvent, setEditingEvent] = useState<EventItem | null>(null);
  const [participantCadetId, setParticipantCadetId] = useState('');
  const [participantRole, setParticipantRole] = useState('');
  const [dialogError, setDialogError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(
    null,
  );

  const eventDialogRef = useRef<HTMLDialogElement>(null);

  const queryParams = new URLSearchParams();
  if (search.trim()) queryParams.set('search', search.trim());
  if (visibilityFilter) queryParams.set('isPublic', visibilityFilter);

  const eventsQuery = useQuery({
    queryKey: ['events', search, visibilityFilter],
    queryFn: () => apiRequest<EventItem[]>(`/events?${queryParams.toString()}`),
  });

  const effectiveEventId = selectedEventId ?? eventsQuery.data?.[0]?.id ?? null;

  const detailQuery = useQuery({
    queryKey: ['event-detail', effectiveEventId],
    queryFn: () => apiRequest<EventDetailResponse>(`/events/${effectiveEventId}`),
    enabled: Boolean(effectiveEventId),
  });

  const cadetsQuery = useQuery({
    queryKey: ['cadets-for-events'],
    queryFn: () => apiRequest<CadetListResponse>('/cadets?status=ACTIVE&pageSize=100'),
    enabled: canManageEvents && canViewCadets,
  });

  const form = useForm<EventFormValues>({
    resolver: zodResolver(eventFormSchema),
    mode: 'onBlur',
    reValidateMode: 'onChange',
    defaultValues: {
      eventDate: new Date().toISOString().slice(0, 10),
      isPublic: false,
    },
  });

  const invalidateEvents = () => {
    void queryClient.invalidateQueries({ queryKey: ['events'] });
    void queryClient.invalidateQueries({ queryKey: ['event-detail'] });
    void queryClient.invalidateQueries({ queryKey: ['dashboard-unit'] });
  };

  const saveEventMutation = useMutation({
    mutationFn: ({ id, values }: { id?: string; values: EventFormValues }) =>
      apiRequest<EventItem>(id ? `/events/${id}` : '/events', {
        method: id ? 'PATCH' : 'POST',
        body: JSON.stringify(
          id
            ? {
                title: values.title,
                category: values.category,
                eventDate: values.eventDate,
                venue: values.venue || null,
                description: values.description || null,
                reportSummary: values.reportSummary || null,
                isPublic: values.isPublic,
              }
            : {
                title: values.title,
                category: values.category,
                eventDate: values.eventDate,
                ...(values.venue?.trim() ? { venue: values.venue.trim() } : {}),
                ...(values.description?.trim() ? { description: values.description.trim() } : {}),
                ...(values.reportSummary?.trim()
                  ? { reportSummary: values.reportSummary.trim() }
                  : {}),
                isPublic: values.isPublic,
              },
        ),
      }),
    onSuccess: (ev) => {
      invalidateEvents();
      eventDialogRef.current?.close();
      setEditingEvent(null);
      setDialogError(null);
      setSelectedEventId(ev.id);
      setFeedback({ type: 'success', message: `Saved event "${ev.title}".` });
    },
    onError: (err) => {
      const msg = err instanceof ApiClientError ? err.message : 'Unable to save event.';
      setDialogError(msg);
      setFeedback({ type: 'error', message: msg });
    },
  });

  const deleteEventMutation = useMutation({
    mutationFn: (id: string) => apiRequest(`/events/${id}`, { method: 'DELETE' }),
    onSuccess: (_, id) => {
      if (selectedEventId === id) setSelectedEventId(null);
      invalidateEvents();
      setFeedback({ type: 'success', message: 'Event removed.' });
    },
    onError: (err) => {
      setFeedback({
        type: 'error',
        message: err instanceof ApiClientError ? err.message : 'Unable to remove event.',
      });
    },
  });

  const addParticipantMutation = useMutation({
    mutationFn: (payload: { eventId: string; cadetId: string; role?: string }) =>
      apiRequest(`/events/${payload.eventId}/participants`, {
        method: 'POST',
        body: JSON.stringify({
          cadetId: payload.cadetId,
          role: payload.role || undefined,
          attended: false,
        }),
      }),
    onSuccess: () => {
      invalidateEvents();
      setParticipantCadetId('');
      setParticipantRole('');
      setFeedback({ type: 'success', message: 'Cadet added to event.' });
    },
    onError: (err) => {
      setFeedback({
        type: 'error',
        message: err instanceof ApiClientError ? err.message : 'Unable to add participant.',
      });
    },
  });

  const toggleAttendanceMutation = useMutation({
    mutationFn: (payload: { eventId: string; participantId: string; attended: boolean }) =>
      apiRequest(`/events/${payload.eventId}/participants/${payload.participantId}`, {
        method: 'PATCH',
        body: JSON.stringify({ attended: payload.attended }),
      }),
    onSuccess: () => {
      invalidateEvents();
    },
    onError: (err) => {
      setFeedback({
        type: 'error',
        message: err instanceof ApiClientError ? err.message : 'Unable to update attendance.',
      });
    },
  });

  const removeParticipantMutation = useMutation({
    mutationFn: (payload: { eventId: string; participantId: string }) =>
      apiRequest(`/events/${payload.eventId}/participants/${payload.participantId}`, {
        method: 'DELETE',
      }),
    onSuccess: () => {
      invalidateEvents();
      setFeedback({ type: 'success', message: 'Participant removed.' });
    },
    onError: (err) => {
      setFeedback({
        type: 'error',
        message: err instanceof ApiClientError ? err.message : 'Unable to remove participant.',
      });
    },
  });

  const openCreate = () => {
    setFeedback(null);
    setDialogError(null);
    setEditingEvent(null);
    form.reset({
      title: '',
      category: 'Social Service',
      eventDate: new Date().toISOString().slice(0, 10),
      venue: '',
      description: '',
      reportSummary: '',
      isPublic: false,
    });
    eventDialogRef.current?.showModal();
  };

  const openEdit = (ev: EventItem) => {
    setFeedback(null);
    setDialogError(null);
    setEditingEvent(ev);
    form.reset({
      title: ev.title,
      category: ev.category,
      eventDate: ev.eventDate.slice(0, 10),
      venue: ev.venue ?? '',
      description: ev.description ?? '',
      reportSummary: ev.reportSummary ?? '',
      isPublic: ev.isPublic,
    });
    eventDialogRef.current?.showModal();
  };

  const registeredIds = new Set(
    (detailQuery.data?.participants ?? []).map((p) => p.cadetId),
  );
  const availableCadets = (cadetsQuery.data?.items ?? []).filter(
    (c) => !registeredIds.has(c.id),
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-bold text-navy-950">Events &amp; Activities</h1>
          <p className="text-sm text-slate-600">
            Organize blood donation drives, Republic Day parades, social outreach, and track participation.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <ExportButtons
            disabled={(eventsQuery.data?.length ?? 0) === 0}
            pdfLabel="Events PDF"
            excelLabel="Events Excel"
            getOptions={() => ({
              fileName: 'ncc-unit-events',
              title: 'NCC Unit Events & Activities',
              unitName: user?.unitName,
              sections: [
                {
                  sheetName: 'Unit Events',
                  heading: 'Events & Activities Schedule',
                  columns: [
                    'Event Title',
                    'Category',
                    'Date',
                    'Venue',
                    'Visibility',
                    'Registered',
                    'Attended',
                    'Description',
                  ],
                  rows: (eventsQuery.data ?? []).map((ev) => [
                    ev.title,
                    ev.category,
                    new Date(ev.eventDate).toLocaleDateString(),
                    ev.venue ?? '—',
                    ev.isPublic ? 'Public Portal' : 'Unit Internal',
                    ev.participantCount,
                    ev.attendedCount,
                    ev.description ?? '—',
                  ]),
                },
              ],
            })}
          />
          {canManageEvents ? (
            <Button type="button" onClick={openCreate}>
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>Create Event</span>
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
              <div className="sm:col-span-2">
                <label htmlFor="event-search" className="mb-1 block text-xs font-medium text-slate-600">
                  Search Events
                </label>
                <div className="relative">
                  <Search
                    className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400"
                    aria-hidden="true"
                  />
                  <Input
                    id="event-search"
                    type="search"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Title, category, or venue..."
                    className="pl-9"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="event-visibility" className="mb-1 block text-xs font-medium text-slate-600">
                  Visibility
                </label>
                <select
                  id="event-visibility"
                  value={visibilityFilter}
                  onChange={(e) => setVisibilityFilter(e.target.value)}
                  className="h-10 w-full rounded-md border border-slate-300 bg-white px-3 text-sm text-slate-900"
                >
                  <option value="">All Events</option>
                  <option value="true">Public Portal</option>
                  <option value="false">Unit Internal</option>
                </select>
              </div>
            </form>
          </search>
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <Card className="lg:col-span-5">
          <CardHeader>
            <CardTitle>Unit Events</CardTitle>
            <CardDescription>Select an event to manage participating cadets</CardDescription>
          </CardHeader>
          <CardContent className="space-y-2.5">
            {eventsQuery.isLoading ? (
              <TableSkeleton rows={3} />
            ) : eventsQuery.isError ? (
              <p className="text-sm text-red-700">Failed to load events.</p>
            ) : (eventsQuery.data?.length ?? 0) === 0 ? (
              <EmptyState
                icon={CalendarDays}
                title="No events scheduled yet"
                description="Create unit parades, social service drives, or Republic Day events."
              />
            ) : (
              eventsQuery.data?.map((ev) => {
                const selected = ev.id === effectiveEventId;
                return (
                  <div
                    key={ev.id}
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
                          setSelectedEventId(ev.id);
                        }}
                        className="min-w-0 flex-1 text-left"
                      >
                        <p className="truncate font-semibold text-navy-950">{ev.title}</p>
                        <p className="text-xs text-slate-600">
                          {new Date(ev.eventDate).toLocaleDateString()} · {ev.category}
                          {ev.venue ? ` · ${ev.venue}` : ''}
                        </p>
                        <p className="mt-1 text-xs text-slate-500">
                          Registered: {ev.participantCount} · Attended: {ev.attendedCount}
                        </p>
                      </button>

                      <div className="flex flex-col items-end gap-1.5">
                        <Badge variant={ev.isPublic ? 'success' : 'neutral'}>
                          {ev.isPublic ? 'Public' : 'Internal'}
                        </Badge>
                        <div className="flex gap-1">
                          {canManageEvents ? (
                            <button
                              type="button"
                              onClick={() => openEdit(ev)}
                              className="rounded p-1 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
                              aria-label={`Edit event ${ev.title}`}
                            >
                              <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                            </button>
                          ) : null}
                          {isAdmin ? (
                            <button
                              type="button"
                              onClick={() => deleteEventMutation.mutate(ev.id)}
                              className="rounded p-1 text-slate-400 hover:bg-red-50 hover:text-red-700"
                              aria-label={`Delete event ${ev.title}`}
                            >
                              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                            </button>
                          ) : null}
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </CardContent>
        </Card>

        <Card className="lg:col-span-7">
          <CardHeader className="flex flex-row flex-wrap items-start justify-between gap-3">
            <div>
              <CardTitle id="event-participants-title" className="flex items-center gap-2">
                <CalendarDays className="h-5 w-5 text-navy-800" aria-hidden="true" />
                <span>{detailQuery.data?.event.title ?? 'Event Participants'}</span>
              </CardTitle>
              <CardDescription>
                {detailQuery.data
                  ? `${new Date(detailQuery.data.event.eventDate).toLocaleDateString()} · ${detailQuery.data.event.category}${
                      detailQuery.data.event.venue ? ` · ${detailQuery.data.event.venue}` : ''
                    }`
                  : 'Select an event from the left panel'}
              </CardDescription>
            </div>
            {detailQuery.data && detailQuery.data.participants.length > 0 ? (
              <ExportButtons
                pdfLabel="Roster PDF"
                excelLabel="Roster Excel"
                getOptions={() => ({
                  fileName: `event-participants-${detailQuery.data?.event.title.toLowerCase().replace(/[^a-z0-9]+/g, '-') ?? 'roster'}`,
                  title: `${detailQuery.data?.event.title ?? 'Event'} — Participants`,
                  unitName: user?.unitName,
                  subtitle: detailQuery.data
                    ? `${new Date(detailQuery.data.event.eventDate).toLocaleDateString()} · ${detailQuery.data.event.category}`
                    : undefined,
                  sections: [
                    {
                      sheetName: 'Event Participants',
                      heading: 'Participating Cadets',
                      columns: ['Reg. No.', 'Cadet Name', 'Rank', 'Wing', 'Role / Duty', 'Attended'],
                      rows: (detailQuery.data?.participants ?? []).map((p) => [
                        p.cadet.registrationNumber,
                        p.cadet.fullName,
                        p.cadet.rank,
                        p.cadet.wing,
                        p.role ?? 'Participant',
                        p.attended ? 'Yes' : 'No',
                      ]),
                    },
                  ],
                })}
              />
            ) : null}
          </CardHeader>

          <CardContent className="space-y-4">
            {detailQuery.data?.event.description ? (
              <p className="rounded-md bg-slate-50 p-3 text-sm text-slate-700">
                {detailQuery.data.event.description}
              </p>
            ) : null}

            {canManageEvents && effectiveEventId ? (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!participantCadetId || !effectiveEventId) return;
                  addParticipantMutation.mutate({
                    eventId: effectiveEventId,
                    cadetId: participantCadetId,
                    role: participantRole,
                  });
                }}
                className="flex flex-wrap items-end gap-2 rounded-md border border-slate-200 bg-slate-50 p-3"
              >
                <div className="w-full sm:min-w-[14rem] sm:flex-1">
                  <label htmlFor="event-add-cadet" className="mb-1 block text-xs font-medium text-slate-700">
                    Add Participating Cadet
                  </label>
                  <select
                    id="event-add-cadet"
                    value={participantCadetId}
                    onChange={(e) => setParticipantCadetId(e.target.value)}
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
                  <label htmlFor="event-add-role" className="mb-1 block text-xs font-medium text-slate-700">
                    Role / Duty
                  </label>
                  <Input
                    id="event-add-role"
                    value={participantRole}
                    onChange={(e) => setParticipantRole(e.target.value)}
                    placeholder="e.g., Volunteer, Guard"
                    className="h-9"
                  />
                </div>
                <Button
                  type="submit"
                  size="sm"
                  disabled={!participantCadetId || addParticipantMutation.isPending}
                >
                  <UserPlus className="h-4 w-4" aria-hidden="true" />
                  <span>Add</span>
                </Button>
              </form>
            ) : null}

            {!effectiveEventId ? (
              <p className="text-sm text-slate-500">No event selected.</p>
            ) : detailQuery.isLoading ? (
              <p className="text-sm text-slate-600">Loading participants...</p>
            ) : (detailQuery.data?.participants.length ?? 0) === 0 ? (
              <p className="text-sm text-slate-500">No cadets added to this event yet.</p>
            ) : (
              <div
                tabIndex={0}
                role="region"
                aria-labelledby="event-participants-title"
                className="stacked-table-region overflow-x-auto"
              >
                <table className="stacked-table w-full text-left text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 text-xs uppercase text-slate-500">
                      <th scope="col" className="py-2.5 pr-4">Cadet</th>
                      <th scope="col" className="py-2.5 pr-4">Role</th>
                      <th scope="col" className="py-2.5 pr-4">Attended</th>
                      {canManageEvents ? <th scope="col" className="py-2.5 text-right">Remove</th> : null}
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
                        <td data-label="Role" className="py-3 pr-4 text-slate-700">{p.role || 'Participant'}</td>
                        <td data-label="Attended" className="py-3 pr-4">
                          <input
                            type="checkbox"
                            aria-label={`Attended for ${p.cadet.fullName}`}
                            disabled={!canManageEvents}
                            checked={p.attended}
                            onChange={(e) =>
                              toggleAttendanceMutation.mutate({
                                eventId: effectiveEventId,
                                participantId: p.id,
                                attended: e.target.checked,
                              })
                            }
                            className="h-4 w-4 accent-navy-800"
                          />
                        </td>
                        {canManageEvents ? (
                          <td data-label="Remove" className="py-3 text-right">
                            <button
                              type="button"
                              onClick={() =>
                                removeParticipantMutation.mutate({
                                  eventId: effectiveEventId,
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

      {/* Create / Edit Event Dialog */}
      <dialog
        ref={eventDialogRef}
        aria-labelledby="event-dialog-title"
        className="w-full max-w-lg rounded-lg border border-slate-200 bg-white p-0 shadow-xl backdrop:bg-slate-900/50"
      >
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
          <h1 id="event-dialog-title" className="text-base font-semibold text-navy-950">
            {editingEvent ? `Edit Event — ${editingEvent.title}` : 'Create Unit Event'}
          </h1>
          <button
            type="button"
            onClick={() => eventDialogRef.current?.close()}
            className="rounded p-1 text-slate-500 hover:bg-slate-100"
            aria-label="Close event dialog"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <form
          method="POST"
          onSubmit={form.handleSubmit((values) =>
            saveEventMutation.mutate({ id: editingEvent?.id, values }),
          )}
          noValidate
          className="space-y-4 p-5"
        >
          {dialogError ? (
            <div role="alert" className="rounded-md border border-red-200 bg-red-50 p-3 text-xs text-red-800">
              {dialogError}
            </div>
          ) : null}

          <div>
            <label htmlFor="event-title" className="mb-1 block text-sm font-medium text-slate-800">
              Event Title <span aria-hidden="true">*</span>
            </label>
            <Input
              id="event-title"
              autoFocus
              required
              aria-invalid={form.formState.errors.title ? 'true' : 'false'}
              {...form.register('title')}
            />
            {form.formState.errors.title ? (
              <p className="mt-1 text-xs text-red-700">{form.formState.errors.title.message}</p>
            ) : null}
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="event-category" className="mb-1 block text-sm font-medium text-slate-800">
                Category <span aria-hidden="true">*</span>
              </label>
              <Input
                id="event-category"
                placeholder="Social Service, Drill, Seminar..."
                required
                aria-invalid={form.formState.errors.category ? 'true' : 'false'}
                {...form.register('category')}
              />
              {form.formState.errors.category ? (
                <p className="mt-1 text-xs text-red-700">{form.formState.errors.category.message}</p>
              ) : null}
            </div>

            <div>
              <label htmlFor="event-date" className="mb-1 block text-sm font-medium text-slate-800">
                Event Date <span aria-hidden="true">*</span>
              </label>
              <Input
                id="event-date"
                type="date"
                required
                aria-invalid={form.formState.errors.eventDate ? 'true' : 'false'}
                {...form.register('eventDate')}
              />
              {form.formState.errors.eventDate ? (
                <p className="mt-1 text-xs text-red-700">{form.formState.errors.eventDate.message}</p>
              ) : null}
            </div>
          </div>

          <div>
            <label htmlFor="event-venue" className="mb-1 block text-sm font-medium text-slate-800">
              Venue
            </label>
            <Input id="event-venue" placeholder="e.g., College Auditorium" {...form.register('venue')} />
          </div>

          <div>
            <label htmlFor="event-desc" className="mb-1 block text-sm font-medium text-slate-800">
              Description
            </label>
            <textarea
              id="event-desc"
              rows={3}
              className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-navy-600"
              {...form.register('description')}
            />
          </div>

          <div className="flex items-center gap-2">
            <input
              id="event-public"
              type="checkbox"
              className="h-4 w-4 accent-navy-800"
              {...form.register('isPublic')}
            />
            <label htmlFor="event-public" className="text-sm text-slate-800">
              Publish on Unit Public Portal
            </label>
          </div>

          <div className="flex justify-end gap-2 border-t border-slate-100 pt-4">
            <Button type="button" variant="outline" onClick={() => eventDialogRef.current?.close()}>
              Cancel
            </Button>
            <Button type="submit" disabled={saveEventMutation.isPending}>
              {editingEvent ? 'Save Changes' : 'Create Event'}
            </Button>
          </div>
        </form>
      </dialog>
    </div>
  );
}
