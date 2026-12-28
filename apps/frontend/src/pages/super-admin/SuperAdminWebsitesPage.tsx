import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Check, ExternalLink, Globe, ShieldAlert, X } from 'lucide-react';
import { apiRequest, ApiClientError } from '@/services/api';
import { WebsiteStatus } from '@/types/website';
import { PORTAL_THEMES } from '@/components/portal/portalTheme';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';

interface SuperAdminWebsitesResponse {
  websites: Array<{
    unitId: string;
    unitName: string;
    institutionName: string;
    slug: string;
    unitStatus: string;
    publicPortalEnabled: boolean;
    websiteStatus: WebsiteStatus;
    templateKey: string;
    allowIndexing: boolean;
    publishedCadets: number;
    contactSubmissions: number;
    totalVisits: number;
    storageUsedBytes: number;
  }>;
  slugRequests: Array<{
    id: string;
    requestedSlug: string;
    reason: string | null;
    status: 'PENDING' | 'APPROVED' | 'REJECTED';
    reviewRemarks: string | null;
    createdAt: string;
    unit: { id: string; name: string; slug: string };
    requestedBy: { fullName: string; email: string };
  }>;
  globalSettings: {
    id: string;
    defaultTemplate: string;
    customDomainsEnabled: boolean;
    allowPublicIndexingByDefault: boolean;
    moderationPolicyNote: string | null;
  };
}

function formatBytes(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function SuperAdminWebsitesPage() {
  const queryClient = useQueryClient();
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(
    null,
  );
  const [policyDraft, setPolicyDraft] = useState<string | null>(null);

  const query = useQuery({
    queryKey: ['super-admin-websites'],
    queryFn: () => apiRequest<SuperAdminWebsitesResponse>('/super-admin/websites'),
  });

  const statusMutation = useMutation({
    mutationFn: ({ unitId, status }: { unitId: string; status: WebsiteStatus }) =>
      apiRequest(`/super-admin/websites/${unitId}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['super-admin-websites'] });
      setFeedback({ type: 'success', message: 'Unit website status updated.' });
    },
    onError: (err) => {
      setFeedback({
        type: 'error',
        message: err instanceof ApiClientError ? err.message : 'Unable to update status.',
      });
    },
  });

  const reviewSlugMutation = useMutation({
    mutationFn: ({ requestId, decision }: { requestId: string; decision: 'APPROVED' | 'REJECTED' }) =>
      apiRequest(`/super-admin/websites/slug-requests/${requestId}`, {
        method: 'PATCH',
        body: JSON.stringify({ decision }),
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['super-admin-websites'] });
      setFeedback({ type: 'success', message: 'Slug change request reviewed.' });
    },
    onError: (err) => {
      setFeedback({
        type: 'error',
        message: err instanceof ApiClientError ? err.message : 'Unable to review request.',
      });
    },
  });

  const globalSettingsMutation = useMutation({
    mutationFn: (payload: Record<string, unknown>) =>
      apiRequest('/super-admin/websites/global-settings', {
        method: 'PATCH',
        body: JSON.stringify(payload),
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['super-admin-websites'] });
      setFeedback({ type: 'success', message: 'Global website settings saved.' });
    },
  });

  if (query.isLoading || !query.data) {
    return <p className="text-sm text-slate-600">Loading platform websites...</p>;
  }

  const { websites, slugRequests, globalSettings } = query.data;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-bold text-navy-950">Platform Unit Websites</h1>
        <p className="text-sm text-slate-600">
          Monitor unit portals, review URL slug changes, suspend non-compliant portals, and manage global defaults.
        </p>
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
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Globe className="h-5 w-5 text-navy-800" aria-hidden="true" />
            <span>Global Website Settings</span>
          </CardTitle>
          <CardDescription>Platform-wide templates, custom domain availability, and indexing policies</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex flex-wrap items-center gap-6 text-sm">
            <label className="flex items-center gap-2">
              <span className="font-medium text-slate-700">Default Template:</span>
              <select
                value={globalSettings.defaultTemplate}
                onChange={(e) =>
                  globalSettingsMutation.mutate({ defaultTemplate: e.target.value })
                }
                className="h-9 rounded-md border border-slate-300 bg-white px-2.5 text-sm"
              >
                {PORTAL_THEMES.map((tpl) => (
                  <option key={tpl.id} value={tpl.id}>
                    {tpl.name}
                  </option>
                ))}
              </select>
            </label>

            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={globalSettings.customDomainsEnabled}
                onChange={(e) =>
                  globalSettingsMutation.mutate({ customDomainsEnabled: e.target.checked })
                }
                className="h-4 w-4 accent-navy-800"
              />
              <span>Enable Custom Domains</span>
            </label>

            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={globalSettings.allowPublicIndexingByDefault}
                onChange={(e) =>
                  globalSettingsMutation.mutate({ allowPublicIndexingByDefault: e.target.checked })
                }
                className="h-4 w-4 accent-navy-800"
              />
              <span>Allow Search Indexing by Default</span>
            </label>
          </div>

          <div className="flex flex-col gap-2 sm:flex-row">
            <Input
              placeholder="Platform moderation policy note..."
              value={policyDraft ?? globalSettings.moderationPolicyNote ?? ''}
              onChange={(e) => setPolicyDraft(e.target.value)}
            />
            <Button
              type="button"
              onClick={() =>
                globalSettingsMutation.mutate({
                  moderationPolicyNote: policyDraft ?? globalSettings.moderationPolicyNote,
                })
              }
            >
              Save Policy
            </Button>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle id="sa-websites-title">Unit Websites Directory</CardTitle>
          <CardDescription>Traffic, storage consumption, and live portal controls per unit</CardDescription>
        </CardHeader>
        <CardContent>
          <div tabIndex={0} role="region" aria-labelledby="sa-websites-title" className="stacked-table-region overflow-x-auto">
            <table className="stacked-table w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-xs uppercase text-slate-500">
                  <th scope="col" className="py-2.5 pr-4">Unit</th>
                  <th scope="col" className="py-2.5 pr-4">URL Slug</th>
                  <th scope="col" className="py-2.5 pr-4">Portal Status</th>
                  <th scope="col" className="py-2.5 pr-4">Traffic &amp; Storage</th>
                  <th scope="col" className="py-2.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {websites.map((w) => (
                  <tr key={w.unitId}>
                    <th scope="row" className="py-3 pr-4 font-medium text-slate-900">
                      <div>{w.unitName}</div>
                      <div className="text-xs font-normal text-slate-500">{w.institutionName}</div>
                    </th>
                    <td data-label="URL Slug" className="py-3 pr-4 font-mono text-xs">
                      <a
                        href={`/u/${w.slug}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-navy-800 hover:underline"
                      >
                        <span>/u/{w.slug}</span>
                        <ExternalLink className="h-3 w-3" aria-hidden="true" />
                      </a>
                    </td>
                    <td data-label="Portal Status" className="py-3 pr-4">
                      <Badge
                        variant={
                          w.websiteStatus === 'PUBLISHED'
                            ? 'success'
                            : w.websiteStatus === 'SUSPENDED'
                              ? 'danger'
                              : 'warning'
                        }
                      >
                        {w.websiteStatus}
                      </Badge>
                    </td>
                    <td data-label="Traffic &amp; Storage" className="py-3 pr-4 text-xs text-slate-600">
                      <div className="text-right sm:text-left">
                        <div>{w.totalVisits} visits · {w.publishedCadets} public cadets</div>
                        <div>{formatBytes(w.storageUsedBytes)} storage used</div>
                      </div>
                    </td>
                    <td data-label="Actions" className="py-3 text-right">
                      <div className="flex flex-wrap justify-end gap-2">
                        {w.websiteStatus !== 'SUSPENDED' ? (
                          <Button
                            type="button"
                            size="sm"
                            variant="destructive"
                            onClick={() =>
                              statusMutation.mutate({ unitId: w.unitId, status: 'SUSPENDED' })
                            }
                          >
                            <ShieldAlert className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Suspend</span>
                          </Button>
                        ) : (
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            onClick={() =>
                              statusMutation.mutate({ unitId: w.unitId, status: 'PUBLISHED' })
                            }
                          >
                            Restore
                          </Button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Slug Change Requests</CardTitle>
          <CardDescription>Approve or reject unit website URL slug changes</CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          {slugRequests.length === 0 ? (
            <p className="text-sm text-slate-500">No slug change requests submitted yet.</p>
          ) : (
            slugRequests.map((req) => (
              <div
                key={req.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-slate-200 p-3 text-sm"
              >
                <div>
                  <p className="font-semibold text-navy-950">
                    {req.unit.name}: <code>/u/{req.unit.slug}</code> →{' '}
                    <code>/u/{req.requestedSlug}</code>
                  </p>
                  <p className="text-xs text-slate-500">
                    Requested by {req.requestedBy.fullName} ({req.requestedBy.email})
                    {req.reason ? ` · Reason: ${req.reason}` : ''}
                  </p>
                </div>

                {req.status === 'PENDING' ? (
                  <div className="flex flex-col gap-2 sm:flex-row">
                    <Button
                      type="button"
                      size="sm"
                      onClick={() =>
                        reviewSlugMutation.mutate({ requestId: req.id, decision: 'APPROVED' })
                      }
                    >
                      <Check className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Approve</span>
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() =>
                        reviewSlugMutation.mutate({ requestId: req.id, decision: 'REJECTED' })
                      }
                    >
                      <X className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Reject</span>
                    </Button>
                  </div>
                ) : (
                  <Badge variant={req.status === 'APPROVED' ? 'success' : 'danger'}>
                    {req.status}
                  </Badge>
                )}
              </div>
            ))
          )}
        </CardContent>
      </Card>
    </div>
  );
}
