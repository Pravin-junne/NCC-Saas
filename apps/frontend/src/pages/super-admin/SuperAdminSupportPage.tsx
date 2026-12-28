import { FormEvent, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CheckCircle2, Clock3, LifeBuoy, ScrollText, Search, X } from 'lucide-react';
import { apiRequest, ApiClientError } from '@/services/api';
import { useToast } from '@/contexts/ToastContext';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { ExportButtons } from '@/components/ui/ExportButtons';
import { Input } from '@/components/ui/input';
import { TableSkeleton } from '@/components/ui/skeleton';

type TicketPriority = 'LOW' | 'MEDIUM' | 'HIGH' | 'URGENT';
type TicketStatus = 'OPEN' | 'IN_PROGRESS' | 'RESOLVED' | 'CLOSED';

interface PlatformTicketItem {
  id: string;
  subject: string;
  description: string;
  category: string;
  priority: TicketPriority;
  status: TicketStatus;
  createdAt: string;
  resolvedAt: string | null;
  unit: { id: string; name: string; slug: string };
  createdBy: { fullName: string; email: string } | null;
  resolvedBy: { fullName: string } | null;
}

interface AuditLogEntry {
  id: string;
  action: string;
  entityType: string;
  entityId: string | null;
  metadata: Record<string, unknown> | null;
  createdAt: string;
  unit: { id: string; name: string; slug: string } | null;
  actor: { id: string; fullName: string; email: string } | null;
}

interface AuditLogListResponse {
  items: AuditLogEntry[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

function priorityBadgeVariant(priority: TicketPriority) {
  if (priority === 'URGENT' || priority === 'HIGH') return 'danger';
  if (priority === 'MEDIUM') return 'warning';
  return 'neutral';
}

function statusBadgeVariant(status: TicketStatus) {
  if (status === 'RESOLVED' || status === 'CLOSED') return 'success';
  if (status === 'IN_PROGRESS') return 'warning';
  return 'neutral';
}

export function SuperAdminSupportPage() {
  const queryClient = useQueryClient();
  const toast = useToast();
  const [activeTab, setActiveTab] = useState<'tickets' | 'audit'>('tickets');

  const [statusFilter, setStatusFilter] = useState('');
  const [priorityFilter, setPriorityFilter] = useState('');

  const [auditSearchDraft, setAuditSearchDraft] = useState('');
  const [auditActionDraft, setAuditActionDraft] = useState('');
  const [auditSearch, setAuditSearch] = useState('');
  const [auditAction, setAuditAction] = useState('');
  const [auditPage, setAuditPage] = useState(1);

  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(
    null,
  );

  const ticketParams = new URLSearchParams();
  if (statusFilter) ticketParams.set('status', statusFilter);
  if (priorityFilter) ticketParams.set('priority', priorityFilter);

  const ticketsQuery = useQuery({
    queryKey: ['super-admin-support-tickets', statusFilter, priorityFilter],
    queryFn: () =>
      apiRequest<PlatformTicketItem[]>(
        `/super-admin/support/tickets${ticketParams.toString() ? `?${ticketParams.toString()}` : ''}`,
      ),
  });

  const auditParams = new URLSearchParams({
    page: String(auditPage),
    pageSize: '20',
  });
  if (auditSearch.trim()) auditParams.set('search', auditSearch.trim());
  if (auditAction.trim()) auditParams.set('action', auditAction.trim());

  const auditQuery = useQuery({
    queryKey: ['super-admin-audit-logs', auditSearch, auditAction, auditPage],
    queryFn: () =>
      apiRequest<AuditLogListResponse>(`/super-admin/support/audit-logs?${auditParams.toString()}`),
    enabled: activeTab === 'audit',
  });

  const updateTicketMutation = useMutation({
    mutationFn: ({ id, status }: { id: string; status: TicketStatus }) =>
      apiRequest(`/super-admin/support/tickets/${id}`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['super-admin-support-tickets'] });
      const msg = 'Support ticket status updated.';
      setFeedback({ type: 'success', message: msg });
      toast.success(msg);
    },
    onError: (err) => {
      const msg = err instanceof ApiClientError ? err.message : 'Unable to update ticket.';
      setFeedback({ type: 'error', message: msg });
      toast.error(msg);
    },
  });

  const handleAuditFilterSubmit = (e: FormEvent) => {
    e.preventDefault();
    setAuditPage(1);
    setAuditSearch(auditSearchDraft);
    setAuditAction(auditActionDraft);
  };

  const openTicketCount =
    ticketsQuery.data?.filter((t) => t.status === 'OPEN' || t.status === 'IN_PROGRESS').length ?? 0;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Support Queue &amp; Audit Explorer
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Resolve unit support requests and inspect immutable platform activity logs.
          </p>
        </div>
        {activeTab === 'tickets' ? (
          <ExportButtons
            disabled={(ticketsQuery.data?.length ?? 0) === 0}
            pdfLabel="Tickets PDF"
            excelLabel="Tickets Excel"
            getOptions={() => ({
              fileName: 'ncc-support-tickets',
              title: 'Platform Support Tickets Queue',
              sections: [
                {
                  sheetName: 'Support Tickets',
                  heading: 'Support Tickets',
                  columns: ['Unit', 'Created By', 'Category', 'Subject', 'Priority', 'Status', 'Created'],
                  rows: (ticketsQuery.data ?? []).map((t) => [
                    t.unit.name,
                    t.createdBy?.fullName || 'Unit Admin',
                    t.category,
                    t.subject,
                    t.priority,
                    t.status,
                    new Date(t.createdAt).toLocaleString(),
                  ]),
                },
              ],
            })}
          />
        ) : (
          <ExportButtons
            disabled={(auditQuery.data?.items.length ?? 0) === 0}
            pdfLabel="Audit PDF"
            excelLabel="Audit Excel"
            getOptions={() => ({
              fileName: 'ncc-audit-logs',
              title: 'Platform Activity Audit Logs',
              sections: [
                {
                  sheetName: 'Audit Logs',
                  heading: 'Audit Trail',
                  columns: ['Timestamp', 'Action', 'Unit', 'Actor', 'Entity Type', 'Entity ID'],
                  rows: (auditQuery.data?.items ?? []).map((log) => [
                    new Date(log.createdAt).toLocaleString(),
                    log.action,
                    log.unit?.name || 'Platform',
                    log.actor?.fullName || log.actor?.email || 'System',
                    log.entityType,
                    log.entityId || '—',
                  ]),
                },
              ],
            })}
          />
        )}
      </div>

      <div role="status" aria-live="polite">
        {feedback && (
          <div
            className={`flex items-center justify-between rounded-lg border px-4 py-3 text-sm ${
              feedback.type === 'success'
                ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
                : 'border-rose-200 bg-rose-50 text-rose-900'
            }`}
          >
            <span>{feedback.message}</span>
            <button
              type="button"
              onClick={() => setFeedback(null)}
              aria-label="Dismiss message"
              className="rounded p-1 hover:bg-black/5"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        )}
      </div>

      <div
        role="tablist"
        aria-label="Support and audit views"
        className="flex flex-wrap gap-2 border-b border-slate-200 pb-2"
      >
        <button
          type="button"
          role="tab"
          id="tab-tickets"
          aria-selected={activeTab === 'tickets'}
          aria-controls="panel-tickets"
          onClick={() => setActiveTab('tickets')}
          className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-medium transition-colors ${
            activeTab === 'tickets'
              ? 'bg-[#d94e14] text-white shadow-sm'
              : 'bg-white text-slate-700 hover:bg-slate-100'
          }`}
        >
          <LifeBuoy className="h-4 w-4" />
          Support Queue
          {openTicketCount > 0 && (
            <span className="rounded-full bg-amber-500 px-2 py-0.5 text-xs font-semibold text-white">
              {openTicketCount}
            </span>
          )}
        </button>
        <button
          type="button"
          role="tab"
          id="tab-audit"
          aria-selected={activeTab === 'audit'}
          aria-controls="panel-audit"
          onClick={() => setActiveTab('audit')}
          className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-medium transition-colors ${
            activeTab === 'audit'
              ? 'bg-[#d94e14] text-white shadow-sm'
              : 'bg-white text-slate-700 hover:bg-slate-100'
          }`}
        >
          <ScrollText className="h-4 w-4" />
          Platform Audit Logs
        </button>
      </div>

      {activeTab === 'tickets' && (
        <section id="panel-tickets" role="tabpanel" aria-labelledby="tab-tickets">
          <Card>
            <CardHeader className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
              <div>
                <CardTitle id="sa-tickets-heading">Unit Support Tickets</CardTitle>
                <CardDescription>
                  Triage incoming tickets from unit administrators across the platform.
                </CardDescription>
              </div>
              <search>
                <div className="flex flex-wrap gap-2">
                  <div>
                    <label htmlFor="filter-ticket-status" className="sr-only">
                      Filter by status
                    </label>
                    <select
                      id="filter-ticket-status"
                      value={statusFilter}
                      onChange={(e) => setStatusFilter(e.target.value)}
                      className="h-9 rounded-md border border-slate-300 bg-white px-3 text-xs font-medium text-slate-700"
                    >
                      <option value="">All Statuses</option>
                      <option value="OPEN">OPEN</option>
                      <option value="IN_PROGRESS">IN_PROGRESS</option>
                      <option value="RESOLVED">RESOLVED</option>
                      <option value="CLOSED">CLOSED</option>
                    </select>
                  </div>
                  <div>
                    <label htmlFor="filter-ticket-priority" className="sr-only">
                      Filter by priority
                    </label>
                    <select
                      id="filter-ticket-priority"
                      value={priorityFilter}
                      onChange={(e) => setPriorityFilter(e.target.value)}
                      className="h-9 rounded-md border border-slate-300 bg-white px-3 text-xs font-medium text-slate-700"
                    >
                      <option value="">All Priorities</option>
                      <option value="URGENT">URGENT</option>
                      <option value="HIGH">HIGH</option>
                      <option value="MEDIUM">MEDIUM</option>
                      <option value="LOW">LOW</option>
                    </select>
                  </div>
                </div>
              </search>
            </CardHeader>
            <CardContent>
              {ticketsQuery.isLoading ? (
                <TableSkeleton rows={4} />
              ) : ticketsQuery.isError ? (
                <p className="py-8 text-center text-sm text-rose-600">
                  Unable to load support tickets.
                </p>
              ) : !ticketsQuery.data || ticketsQuery.data.length === 0 ? (
                <EmptyState
                  icon={LifeBuoy}
                  title="No support tickets found"
                  description="All unit support tickets for the selected filter have been cleared."
                />
              ) : (
                <div
                  tabIndex={0}
                  role="region"
                  aria-labelledby="sa-tickets-heading"
                  className="stacked-table-region overflow-x-auto"
                >
                  <table className="stacked-table w-full min-w-[760px] border-collapse text-left text-sm">
                    <thead>
                      <tr className="border-b border-slate-200 text-xs font-semibold uppercase tracking-wide text-slate-500">
                        <th className="py-3 pr-4">Unit</th>
                        <th className="py-3 pr-4">Subject &amp; Details</th>
                        <th className="py-3 pr-4">Priority</th>
                        <th className="py-3 pr-4">Status</th>
                        <th className="py-3 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {ticketsQuery.data.map((ticket) => (
                        <tr key={ticket.id} className="align-top hover:bg-slate-50/70">
                          <th scope="row" className="py-3 pr-4 font-medium text-slate-900">
                            <div>{ticket.unit.name}</div>
                            <span className="text-xs font-normal text-slate-500">
                              {ticket.createdBy?.fullName || 'Unit Admin'}
                            </span>
                          </th>
                          <td data-label="Details" className="py-3 pr-4">
                            <div className="font-medium text-slate-900">{ticket.subject}</div>
                            <p className="mt-1 max-w-md text-xs text-slate-600">
                              {ticket.description}
                            </p>
                            <div className="mt-1 text-[11px] text-slate-400">
                              {ticket.category} ·{' '}
                              {new Date(ticket.createdAt).toLocaleString('en-IN')}
                            </div>
                          </td>
                          <td data-label="Priority" className="py-3 pr-4">
                            <Badge variant={priorityBadgeVariant(ticket.priority)}>
                              {ticket.priority}
                            </Badge>
                          </td>
                          <td data-label="Status" className="py-3 pr-4">
                            <Badge variant={statusBadgeVariant(ticket.status)}>
                              {ticket.status}
                            </Badge>
                          </td>
                          <td data-label="Actions" className="py-3 text-right">
                            <div className="flex flex-wrap justify-end gap-1.5">
                              {ticket.status === 'OPEN' && (
                                <Button
                                  type="button"
                                  size="sm"
                                  variant="outline"
                                  disabled={updateTicketMutation.isPending}
                                  onClick={() =>
                                    updateTicketMutation.mutate({
                                      id: ticket.id,
                                      status: 'IN_PROGRESS',
                                    })
                                  }
                                >
                                  <Clock3 className="mr-1 h-3.5 w-3.5" />
                                  In Progress
                                </Button>
                              )}
                              {ticket.status !== 'RESOLVED' && ticket.status !== 'CLOSED' && (
                                <Button
                                  type="button"
                                  size="sm"
                                  disabled={updateTicketMutation.isPending}
                                  onClick={() =>
                                    updateTicketMutation.mutate({
                                      id: ticket.id,
                                      status: 'RESOLVED',
                                    })
                                  }
                                >
                                  <CheckCircle2 className="mr-1 h-3.5 w-3.5" />
                                  Resolve
                                </Button>
                              )}
                              {ticket.status === 'RESOLVED' && (
                                <Button
                                  type="button"
                                  size="sm"
                                  variant="outline"
                                  disabled={updateTicketMutation.isPending}
                                  onClick={() =>
                                    updateTicketMutation.mutate({
                                      id: ticket.id,
                                      status: 'CLOSED',
                                    })
                                  }
                                >
                                  Close
                                </Button>
                              )}
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </CardContent>
          </Card>
        </section>
      )}

      {activeTab === 'audit' && (
        <section id="panel-audit" role="tabpanel" aria-labelledby="tab-audit">
          <Card>
            <CardHeader>
              <CardTitle id="sa-audit-heading">Platform Audit Logs</CardTitle>
              <CardDescription>
                Search security, onboarding, verification, and website moderation events.
              </CardDescription>
              <search>
                <form
                  onSubmit={handleAuditFilterSubmit}
                  className="mt-3 flex flex-wrap items-end gap-3"
                >
                  <div className="min-w-[200px] flex-1">
                    <label
                      htmlFor="audit-search-input"
                      className="mb-1 block text-xs font-medium text-slate-700"
                    >
                      Search unit, actor, entity, or action
                    </label>
                    <Input
                      id="audit-search-input"
                      type="search"
                      value={auditSearchDraft}
                      onChange={(e) => setAuditSearchDraft(e.target.value)}
                      placeholder="e.g. bjs-ncc or WEBSITE"
                    />
                  </div>
                  <div className="w-full sm:w-56">
                    <label
                      htmlFor="audit-action-input"
                      className="mb-1 block text-xs font-medium text-slate-700"
                    >
                      Action prefix
                    </label>
                    <Input
                      id="audit-action-input"
                      type="text"
                      value={auditActionDraft}
                      onChange={(e) => setAuditActionDraft(e.target.value)}
                      placeholder="e.g. UNIT_APPROVED"
                    />
                  </div>
                  <Button type="submit">
                    <Search className="mr-1.5 h-4 w-4" />
                    Search
                  </Button>
                </form>
              </search>
            </CardHeader>
            <CardContent className="space-y-4">
              {auditQuery.isLoading ? (
                <TableSkeleton rows={5} />
              ) : auditQuery.isError || !auditQuery.data ? (
                <p className="py-8 text-center text-sm text-rose-600">
                  Failed to load audit logs.
                </p>
              ) : auditQuery.data.items.length === 0 ? (
                <EmptyState
                  icon={ScrollText}
                  title="No matching audit events"
                  description="Try clearing or broadening your action prefix and search query."
                />
              ) : (
                <>
                  <div
                    tabIndex={0}
                    role="region"
                    aria-labelledby="sa-audit-heading"
                    className="stacked-table-region overflow-x-auto"
                  >
                    <table className="stacked-table w-full min-w-[760px] border-collapse text-left text-sm">
                      <thead>
                        <tr className="border-b border-slate-200 text-xs font-semibold uppercase tracking-wide text-slate-500">
                          <th className="py-2.5 pr-4">Timestamp</th>
                          <th className="py-2.5 pr-4">Action</th>
                          <th className="py-2.5 pr-4">Unit</th>
                          <th className="py-2.5 pr-4">Actor</th>
                          <th className="py-2.5">Target / Metadata</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {auditQuery.data.items.map((log) => (
                          <tr key={log.id} className="align-top hover:bg-slate-50/70">
                            <td data-label="Time" className="py-2.5 pr-4 text-xs whitespace-nowrap text-slate-600">
                              {new Date(log.createdAt).toLocaleString('en-IN')}
                            </td>
                            <th scope="row" className="py-2.5 pr-4 font-mono text-xs text-slate-900">
                              {log.action}
                            </th>
                            <td data-label="Unit" className="py-2.5 pr-4 text-xs text-slate-700">
                              {log.unit?.name ?? 'Platform Global'}
                            </td>
                            <td data-label="Actor" className="py-2.5 pr-4 text-xs text-slate-700">
                              {log.actor?.fullName ?? 'System'}
                            </td>
                            <td data-label="Target" className="py-2.5 font-mono text-[11px] text-slate-600">
                              <div>
                                {log.entityType}
                                {log.entityId ? `:${log.entityId.slice(0, 8)}` : ''}
                              </div>
                              {log.metadata && (
                                <div className="mt-0.5 max-w-sm truncate text-slate-400">
                                  {JSON.stringify(log.metadata)}
                                </div>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-3 text-xs text-slate-600">
                    <span>
                      Showing page {auditQuery.data.page} of {auditQuery.data.totalPages} (
                      {auditQuery.data.total} total events)
                    </span>
                    <div className="flex gap-2">
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        disabled={auditPage <= 1}
                        onClick={() => setAuditPage((p) => Math.max(1, p - 1))}
                      >
                        Previous
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        disabled={auditPage >= auditQuery.data.totalPages}
                        onClick={() => setAuditPage((p) => p + 1)}
                      >
                        Next
                      </Button>
                    </div>
                  </div>
                </>
              )}
            </CardContent>
          </Card>
        </section>
      )}
    </div>
  );
}
