import { useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Building2,
  CheckCircle2,
  Download,
  ExternalLink,
  Search,
  ShieldAlert,
  X,
  XCircle,
} from 'lucide-react';
import { apiRequest, ApiClientError, getApiBaseUrl } from '@/services/api';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { ExportButtons } from '@/components/ui/ExportButtons';
import { Input } from '@/components/ui/input';
import { TableSkeleton } from '@/components/ui/skeleton';

interface SuperAdminUnitItem {
  id: string;
  name: string;
  slug: string;
  institutionName: string;
  wing: 'ARMY' | 'NAVAL' | 'AIR';
  unitType: string;
  city: string;
  state: string;
  officialEmail: string;
  contactNumber: string;
  anoName: string;
  status: 'PENDING' | 'APPROVED' | 'REJECTED' | 'SUSPENDED' | 'INACTIVE';
  publicPortalEnabled: boolean;
  websiteStatus: string;
  createdAt: string;
  verification: {
    id: string;
    status: string;
    submittedByName: string;
    submittedByEmail: string;
    remarks: string | null;
    reviewedAt: string | null;
    reviewedByName: string | null;
    documentFile: {
      id: string;
      originalName: string;
      mimeType: string;
      sizeBytes: number;
    } | null;
  } | null;
  subscription: {
    status: string;
    planCode: string;
    planName: string;
  } | null;
  counts: {
    users: number;
    activeCadets: number;
  };
}

function unitBadgeVariant(status: SuperAdminUnitItem['status']) {
  if (status === 'APPROVED') return 'success';
  if (status === 'PENDING') return 'warning';
  if (status === 'REJECTED' || status === 'SUSPENDED') return 'danger';
  return 'neutral';
}

export function SuperAdminUnitsPage() {
  const queryClient = useQueryClient();
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [wingFilter, setWingFilter] = useState('');
  const [reviewTarget, setReviewTarget] = useState<{
    unit: SuperAdminUnitItem;
    mode: 'APPROVE' | 'REJECT' | 'SUSPEND' | 'RESTORE';
  } | null>(null);
  const [remarks, setRemarks] = useState('');
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(
    null,
  );

  const reviewDialogRef = useRef<HTMLDialogElement>(null);

  const params = new URLSearchParams();
  if (search.trim()) params.set('search', search.trim());
  if (statusFilter) params.set('status', statusFilter);
  if (wingFilter) params.set('wing', wingFilter);

  const unitsQuery = useQuery({
    queryKey: ['super-admin-units', search, statusFilter, wingFilter],
    queryFn: () => apiRequest<SuperAdminUnitItem[]>(`/super-admin/units?${params.toString()}`),
  });

  const invalidateUnits = () => {
    void queryClient.invalidateQueries({ queryKey: ['super-admin-units'] });
    void queryClient.invalidateQueries({ queryKey: ['dashboard-super-admin'] });
    void queryClient.invalidateQueries({ queryKey: ['super-admin-websites'] });
  };

  const verifyMutation = useMutation({
    mutationFn: ({
      unitId,
      decision,
      reviewRemarks,
    }: {
      unitId: string;
      decision: 'APPROVED' | 'REJECTED';
      reviewRemarks: string;
    }) =>
      apiRequest(`/super-admin/units/${unitId}/verify`, {
        method: 'PATCH',
        body: JSON.stringify({ decision, remarks: reviewRemarks || undefined }),
      }),
    onSuccess: () => {
      invalidateUnits();
      reviewDialogRef.current?.close();
      setReviewTarget(null);
      setRemarks('');
      setFeedback({ type: 'success', message: 'Unit verification decision recorded.' });
    },
    onError: (err) => {
      setFeedback({
        type: 'error',
        message: err instanceof ApiClientError ? err.message : 'Unable to update verification.',
      });
    },
  });

  const statusMutation = useMutation({
    mutationFn: ({
      unitId,
      status,
      reviewRemarks,
    }: {
      unitId: string;
      status: 'APPROVED' | 'SUSPENDED' | 'INACTIVE';
      reviewRemarks: string;
    }) =>
      apiRequest(`/super-admin/units/${unitId}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status, remarks: reviewRemarks || undefined }),
      }),
    onSuccess: () => {
      invalidateUnits();
      reviewDialogRef.current?.close();
      setReviewTarget(null);
      setRemarks('');
      setFeedback({ type: 'success', message: 'Unit operational status updated.' });
    },
    onError: (err) => {
      setFeedback({
        type: 'error',
        message: err instanceof ApiClientError ? err.message : 'Unable to update unit status.',
      });
    },
  });

  const openActionModal = (
    unit: SuperAdminUnitItem,
    mode: 'APPROVE' | 'REJECT' | 'SUSPEND' | 'RESTORE',
  ) => {
    setFeedback(null);
    setReviewTarget({ unit, mode });
    setRemarks('');
    reviewDialogRef.current?.showModal();
  };

  const handleConfirmAction = () => {
    if (!reviewTarget) return;
    if (reviewTarget.mode === 'APPROVE') {
      verifyMutation.mutate({
        unitId: reviewTarget.unit.id,
        decision: 'APPROVED',
        reviewRemarks: remarks,
      });
    } else if (reviewTarget.mode === 'REJECT') {
      verifyMutation.mutate({
        unitId: reviewTarget.unit.id,
        decision: 'REJECTED',
        reviewRemarks: remarks,
      });
    } else if (reviewTarget.mode === 'SUSPEND') {
      statusMutation.mutate({
        unitId: reviewTarget.unit.id,
        status: 'SUSPENDED',
        reviewRemarks: remarks,
      });
    } else {
      statusMutation.mutate({
        unitId: reviewTarget.unit.id,
        status: 'APPROVED',
        reviewRemarks: remarks,
      });
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-bold text-navy-950">Units &amp; Onboarding Verification</h1>
          <p className="text-sm text-slate-600">
            Review pending NCC unit registrations, inspect proof documents, and manage active tenants.
          </p>
        </div>
        <ExportButtons
          disabled={(unitsQuery.data?.length ?? 0) === 0}
          getOptions={() => ({
            fileName: 'ncc-platform-units',
            title: 'NCC Platform — Registered Units Directory',
            sections: [
              {
                sheetName: 'Registered Units',
                heading: 'Registered NCC Units',
                columns: [
                  'Unit Name',
                  'Institution',
                  'Wing',
                  'City / State',
                  'ANO Name',
                  'Official Email',
                  'Contact',
                  'Plan',
                  'Active Cadets',
                  'Status',
                  'Portal Status',
                ],
                rows: (unitsQuery.data ?? []).map((u) => [
                  u.name,
                  u.institutionName,
                  u.wing,
                  `${u.city}, ${u.state}`,
                  u.anoName,
                  u.officialEmail,
                  u.contactNumber,
                  u.subscription ? `${u.subscription.planName} (${u.subscription.status})` : 'None',
                  u.counts.activeCadets,
                  u.status,
                  u.websiteStatus,
                ]),
              },
            ],
          })}
        />
      </div>

      {feedback ? (
        <div
          role="status"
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
            <form onSubmit={(e) => e.preventDefault()} className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div>
                <label htmlFor="sa-unit-search" className="mb-1 block text-xs font-medium text-slate-600">
                  Search Units
                </label>
                <div className="relative">
                  <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" aria-hidden="true" />
                  <Input
                    id="sa-unit-search"
                    type="search"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Unit, institution, ANO, or city..."
                    className="pl-9"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="sa-unit-status" className="mb-1 block text-xs font-medium text-slate-600">
                  Verification / Status
                </label>
                <select
                  id="sa-unit-status"
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                  className="h-10 w-full rounded-md border border-slate-300 bg-white px-3 text-sm"
                >
                  <option value="">All Statuses</option>
                  <option value="PENDING">Pending Verification</option>
                  <option value="APPROVED">Approved</option>
                  <option value="REJECTED">Rejected</option>
                  <option value="SUSPENDED">Suspended</option>
                </select>
              </div>

              <div>
                <label htmlFor="sa-unit-wing" className="mb-1 block text-xs font-medium text-slate-600">
                  NCC Wing
                </label>
                <select
                  id="sa-unit-wing"
                  value={wingFilter}
                  onChange={(e) => setWingFilter(e.target.value)}
                  className="h-10 w-full rounded-md border border-slate-300 bg-white px-3 text-sm"
                >
                  <option value="">All Wings</option>
                  <option value="ARMY">Army</option>
                  <option value="NAVAL">Naval</option>
                  <option value="AIR">Air</option>
                </select>
              </div>
            </form>
          </search>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle id="sa-units-table-title" className="flex items-center gap-2">
            <Building2 className="h-5 w-5 text-navy-800" aria-hidden="true" />
            <span>Registered NCC Units</span>
          </CardTitle>
          <CardDescription>Approve institutions before their Unit Admin can sign in</CardDescription>
        </CardHeader>
        <CardContent>
          {unitsQuery.isLoading ? (
            <TableSkeleton rows={5} />
          ) : (unitsQuery.data?.length ?? 0) === 0 ? (
            <EmptyState
              icon={Building2}
              title="No matching NCC units"
              description="Adjust your status or wing filter to view registered units."
            />
          ) : (
            <div
              tabIndex={0}
              role="region"
              aria-labelledby="sa-units-table-title"
              className="stacked-table-region overflow-x-auto"
            >
              <table className="stacked-table w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 text-xs uppercase text-slate-500">
                    <th scope="col" className="py-2.5 pr-4">Unit &amp; Institution</th>
                    <th scope="col" className="py-2.5 pr-4">ANO / Contact</th>
                    <th scope="col" className="py-2.5 pr-4">Plan &amp; Proof</th>
                    <th scope="col" className="py-2.5 pr-4">Status</th>
                    <th scope="col" className="py-2.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {unitsQuery.data?.map((u) => (
                    <tr key={u.id}>
                      <th scope="row" className="py-3 pr-4 font-medium text-slate-900">
                        <div>{u.name}</div>
                        <div className="text-xs font-normal text-slate-500">
                          {u.institutionName} · {u.city}, {u.state}
                        </div>
                        <div className="mt-1 flex items-center gap-2 text-xs font-normal">
                          <Badge variant="default">{u.wing}</Badge>
                          <a
                            href={`/u/${u.slug}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 font-mono text-navy-700 hover:underline"
                          >
                            <span>/u/{u.slug}</span>
                            <ExternalLink className="h-3 w-3" aria-hidden="true" />
                          </a>
                        </div>
                      </th>
                      <td data-label="ANO / Contact" className="py-3 pr-4 text-xs text-slate-700">
                        <div className="text-right sm:text-left">
                          <div className="font-medium text-slate-900">{u.anoName}</div>
                          <div>{u.officialEmail}</div>
                          <div>{u.contactNumber}</div>
                        </div>
                      </td>
                      <td data-label="Plan &amp; Proof" className="py-3 pr-4 text-xs text-slate-700">
                        <div className="text-right sm:text-left">
                          <div>
                            {u.subscription ? `${u.subscription.planName} (${u.subscription.status})` : 'No Plan'}
                          </div>
                          <div className="text-slate-500">
                            {u.counts.activeCadets} cadets · {u.counts.users} staff
                          </div>
                          {u.verification?.documentFile ? (
                            <a
                              href={`${getApiBaseUrl()}/super-admin/units/${u.id}/verification-doc`}
                              className="mt-1 inline-flex items-center gap-1 font-medium text-navy-800 hover:underline"
                            >
                              <Download className="h-3 w-3" aria-hidden="true" />
                              <span>{u.verification.documentFile.originalName}</span>
                            </a>
                          ) : null}
                        </div>
                      </td>
                      <td data-label="Status" className="py-3 pr-4">
                        <Badge variant={unitBadgeVariant(u.status)}>{u.status}</Badge>
                        {u.verification?.remarks ? (
                          <p className="mt-1 max-w-[12rem] truncate text-[11px] text-slate-500">
                            {u.verification.remarks}
                          </p>
                        ) : null}
                      </td>
                      <td data-label="Actions" className="py-3 text-right">
                        <div className="flex flex-wrap justify-end gap-2">
                          {u.status === 'PENDING' ? (
                            <>
                              <Button
                                type="button"
                                size="sm"
                                onClick={() => openActionModal(u, 'APPROVE')}
                              >
                                <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                                <span>Approve</span>
                              </Button>
                              <Button
                                type="button"
                                size="sm"
                                variant="destructive"
                                onClick={() => openActionModal(u, 'REJECT')}
                              >
                                <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
                                <span>Reject</span>
                              </Button>
                            </>
                          ) : u.status === 'APPROVED' ? (
                            <Button
                              type="button"
                              size="sm"
                              variant="destructive"
                              onClick={() => openActionModal(u, 'SUSPEND')}
                            >
                              <ShieldAlert className="h-3.5 w-3.5" aria-hidden="true" />
                              <span>Suspend</span>
                            </Button>
                          ) : (
                            <Button
                              type="button"
                              size="sm"
                              variant="outline"
                              onClick={() => openActionModal(u, 'RESTORE')}
                            >
                              Activate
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

      {/* Review / Status Dialog */}
      <dialog
        ref={reviewDialogRef}
        aria-labelledby="sa-unit-dialog-title"
        className="w-full max-w-md rounded-lg border border-slate-200 bg-white p-0 shadow-xl backdrop:bg-slate-900/50"
      >
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
          <h1 id="sa-unit-dialog-title" className="text-base font-semibold text-navy-950">
            {reviewTarget?.mode === 'APPROVE'
              ? 'Approve NCC Unit'
              : reviewTarget?.mode === 'REJECT'
                ? 'Reject Registration'
                : reviewTarget?.mode === 'SUSPEND'
                  ? 'Suspend Unit'
                  : 'Activate Unit'}
          </h1>
          <button
            type="button"
            onClick={() => reviewDialogRef.current?.close()}
            className="rounded p-1 text-slate-500 hover:bg-slate-100"
            aria-label="Close review dialog"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="space-y-4 p-5 text-sm">
          <p className="text-slate-700">
            Unit: <strong>{reviewTarget?.unit.name}</strong> ({reviewTarget?.unit.institutionName})
          </p>
          <div>
            <label htmlFor="sa-unit-remarks" className="mb-1 block text-xs font-medium text-slate-700">
              Review Remarks (optional)
            </label>
            <textarea
              id="sa-unit-remarks"
              rows={3}
              value={remarks}
              onChange={(e) => setRemarks(e.target.value)}
              placeholder="Verification notes or reason..."
              className="w-full rounded-md border border-slate-300 p-2.5 text-sm"
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              autoFocus
              onClick={() => reviewDialogRef.current?.close()}
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant={
                reviewTarget?.mode === 'REJECT' || reviewTarget?.mode === 'SUSPEND'
                  ? 'destructive'
                  : 'default'
              }
              disabled={verifyMutation.isPending || statusMutation.isPending}
              onClick={handleConfirmAction}
            >
              Confirm
            </Button>
          </div>
        </div>
      </dialog>
    </div>
  );
}
