import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { CalendarDays, Search } from 'lucide-react';
import { useUnitPortal } from '@/layouts/UnitPortalLayout';
import { apiRequest } from '@/services/api';
import { PublicEventItem } from '@/types/website';
import { UnitPageHeader } from '@/components/portal/UnitPageHeader';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { Input } from '@/components/ui/input';
import { CardGridSkeleton } from '@/components/ui/skeleton';

interface PublicEventsResponse {
  items: PublicEventItem[];
  total: number;
  page: number;
  totalPages: number;
}

export function UnitEventsPage() {
  const { slug } = useUnitPortal();
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('');
  const [page, setPage] = useState(1);

  const params = new URLSearchParams();
  if (search.trim()) params.set('search', search.trim());
  if (category.trim()) params.set('category', category.trim());
  params.set('page', String(page));
  params.set('pageSize', '10');

  const eventsQuery = useQuery({
    queryKey: ['public-events', slug, search, category, page],
    queryFn: () =>
      apiRequest<PublicEventsResponse>(`/public/units/${slug}/events?${params.toString()}`),
  });

  return (
    <div>
      <UnitPageHeader
        eyebrow="Parades, Drives & Camps"
        title="Events & Activity Reports"
        description="Explore unit parades, social outreach drives, camps, and published event reports."
      />

      <div className="mx-auto max-w-6xl space-y-6 px-4 py-10 sm:px-6">
        <Card>
        <CardContent className="pt-5">
          <search>
            <form onSubmit={(e) => e.preventDefault()} className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label htmlFor="pub-ev-search" className="mb-1 block text-xs font-medium text-slate-600">
                  Search Events
                </label>
                <div className="relative">
                  <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" aria-hidden="true" />
                  <Input
                    id="pub-ev-search"
                    type="search"
                    value={search}
                    onChange={(e) => {
                      setSearch(e.target.value);
                      setPage(1);
                    }}
                    placeholder="Title or venue..."
                    className="pl-9"
                  />
                </div>
              </div>
              <div>
                <label htmlFor="pub-ev-cat" className="mb-1 block text-xs font-medium text-slate-600">
                  Category
                </label>
                <Input
                  id="pub-ev-cat"
                  value={category}
                  onChange={(e) => {
                    setCategory(e.target.value);
                    setPage(1);
                  }}
                  placeholder="Republic Day, Social Service..."
                />
              </div>
            </form>
          </search>
        </CardContent>
      </Card>

      {eventsQuery.isLoading ? (
        <CardGridSkeleton cards={4} />
      ) : (eventsQuery.data?.items.length ?? 0) === 0 ? (
        <EmptyState
          icon={CalendarDays}
          title="No Published Events"
          description="No public events or activity reports match your filters yet."
        />
      ) : (
        <>
          <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
            {eventsQuery.data?.items.map((ev) => (
              <Link key={ev.id} to={`/u/${slug}/events/${ev.slug}`} className="group">
                <Card className="h-full transition-shadow group-hover:shadow-md">
                  <CardContent className="space-y-2.5 p-5">
                    <div className="flex items-center justify-between gap-2">
                      <Badge variant="default">{ev.category}</Badge>
                      <span className="inline-flex items-center gap-1 text-xs text-slate-500">
                        <CalendarDays className="h-3.5 w-3.5" aria-hidden="true" />
                        {new Date(ev.eventDate).toLocaleDateString()}
                      </span>
                    </div>
                    <h2 className="text-base font-semibold text-navy-950 group-hover:underline">
                      {ev.title}
                    </h2>
                    {ev.venue ? <p className="text-xs text-slate-500">Venue: {ev.venue}</p> : null}
                    {ev.reportSummary || ev.description ? (
                      <p className="line-clamp-3 text-sm text-slate-600">
                        {ev.reportSummary || ev.description}
                      </p>
                    ) : null}
                  </CardContent>
                </Card>
              </Link>
            ))}
          </div>

          {eventsQuery.data && eventsQuery.data.totalPages > 1 ? (
            <div className="flex items-center justify-between pt-2 text-sm">
              <span className="text-slate-600">
                Page {eventsQuery.data.page} of {eventsQuery.data.totalPages}
              </span>
              <div className="flex gap-2">
                <Button type="button" size="sm" variant="outline" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>
                  Previous
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={page >= eventsQuery.data.totalPages}
                  onClick={() => setPage((p) => p + 1)}
                >
                  Next
                </Button>
              </div>
            </div>
          ) : null}
        </>
      )}
      </div>
    </div>
  );
}
