import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Bell, Download, Pin, Search } from 'lucide-react';
import { useUnitPortal } from '@/layouts/UnitPortalLayout';
import { apiRequest } from '@/services/api';
import { UnitPageHeader } from '@/components/portal/UnitPageHeader';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { Input } from '@/components/ui/input';
import { TableSkeleton } from '@/components/ui/skeleton';

interface PublicNoticesResponse {
  items: Array<{
    id: string;
    title: string;
    content: string;
    category: string;
    isPinned: boolean;
    publishAt: string;
    expiresAt: string | null;
    attachmentUrl: string | null;
  }>;
  total: number;
  page: number;
  totalPages: number;
}

export function UnitNoticesPage() {
  const { slug } = useUnitPortal();
  const [search, setSearch] = useState('');

  const params = new URLSearchParams();
  if (search.trim()) params.set('search', search.trim());
  params.set('pageSize', '20');

  const noticesQuery = useQuery({
    queryKey: ['public-notices', slug, search],
    queryFn: () =>
      apiRequest<PublicNoticesResponse>(`/public/units/${slug}/notices?${params.toString()}`),
  });

  return (
    <div>
      <UnitPageHeader
        eyebrow="Official Circulars"
        title="Public Notice Board"
        description="Official announcements, enrollment calls, and public unit circulars."
        maxWidthClass="max-w-5xl"
        actions={
          <search className="w-full sm:w-64">
            <form onSubmit={(e) => e.preventDefault()}>
              <label htmlFor="pub-notice-search" className="sr-only">
                Search notices
              </label>
              <div className="relative">
                <Search
                  className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400"
                  aria-hidden="true"
                />
                <Input
                  id="pub-notice-search"
                  type="search"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search notices..."
                  className="bg-white pl-9 text-slate-900"
                />
              </div>
            </form>
          </search>
        }
      />

      <div className="mx-auto max-w-5xl space-y-6 px-4 py-10 sm:px-6">

      {noticesQuery.isLoading ? (
        <TableSkeleton rows={4} />
      ) : (noticesQuery.data?.items.length ?? 0) === 0 ? (
        <EmptyState
          icon={Bell}
          title="No Public Notices"
          description="No public notices or circulars are posted right now."
        />
      ) : (
        <div className="space-y-4">
          {noticesQuery.data?.items.map((n) => (
            <Card key={n.id}>
              <CardHeader className="flex flex-row items-start justify-between gap-3">
                <div>
                  <CardTitle className="flex items-center gap-2 text-base">
                    <Bell className="h-4 w-4 text-navy-800" aria-hidden="true" />
                    <span>{n.title}</span>
                  </CardTitle>
                  <CardDescription>
                    {n.category} · Published {new Date(n.publishAt).toLocaleDateString()}
                    {n.expiresAt ? ` · Valid until ${new Date(n.expiresAt).toLocaleDateString()}` : ''}
                  </CardDescription>
                </div>
                {n.isPinned ? (
                  <Badge variant="warning">
                    <Pin className="h-3 w-3" aria-hidden="true" />
                    <span>Pinned</span>
                  </Badge>
                ) : null}
              </CardHeader>
              <CardContent className="space-y-3">
                <p className="whitespace-pre-line text-sm text-slate-700">{n.content}</p>
                {n.attachmentUrl ? (
                  <a
                    href={n.attachmentUrl}
                    className="inline-flex h-8 items-center gap-1.5 rounded-md border border-slate-300 px-3 text-xs font-medium text-slate-800 hover:bg-slate-50"
                  >
                    <Download className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Download Attachment</span>
                  </a>
                ) : null}
              </CardContent>
            </Card>
          ))}
        </div>
      )}
      </div>
    </div>
  );
}
