import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Award, Search, Users } from 'lucide-react';
import { useUnitPortal } from '@/layouts/UnitPortalLayout';
import { apiRequest } from '@/services/api';
import { PublicCadetSummary } from '@/types/website';
import { UnitPageHeader } from '@/components/portal/UnitPageHeader';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { Input } from '@/components/ui/input';
import { CardGridSkeleton } from '@/components/ui/skeleton';

interface PublicCadetsResponse {
  items: PublicCadetSummary[];
  batches: Array<{ id: string; name: string; academicYear: string }>;
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

function getInitials(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'NC';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function UnitCadetsPage() {
  const {
    slug,
    portal: { website },
  } = useUnitPortal();

  const [search, setSearch] = useState('');
  const [batchId, setBatchId] = useState('');
  const [wing, setWing] = useState('');
  const [rank, setRank] = useState('');
  const [page, setPage] = useState(1);

  const params = new URLSearchParams();
  if (search.trim()) params.set('search', search.trim());
  if (batchId) params.set('batchId', batchId);
  if (wing) params.set('wing', wing);
  if (rank.trim()) params.set('rank', rank.trim());
  params.set('page', String(page));
  params.set('pageSize', '12');

  const cadetsQuery = useQuery({
    queryKey: ['public-cadets', slug, search, batchId, wing, rank, page],
    queryFn: () =>
      apiRequest<PublicCadetsResponse>(`/public/units/${slug}/cadets?${params.toString()}`),
    enabled: website.cadetDirectoryEnabled,
  });

  if (!website.cadetDirectoryEnabled) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-12 text-center">
        <h1 className="font-bold text-navy-950">Cadet Directory Unavailable</h1>
        <p className="mt-2 text-sm text-slate-600">
          This unit has disabled its public cadet directory.
        </p>
      </div>
    );
  }

  return (
    <div>
      <UnitPageHeader
        eyebrow="Unit Honour Roll"
        title="Public Cadet Directory"
        description="Cadets approved by the Unit Admin for public institutional recognition."
      />

      <div className="mx-auto max-w-6xl space-y-6 px-4 py-10 sm:px-6">
        <Card>
        <CardContent className="pt-5">
          <search>
            <form
              onSubmit={(e) => e.preventDefault()}
              className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4"
            >
              <div>
                <label htmlFor="pub-cadet-search" className="mb-1 block text-xs font-medium text-slate-600">
                  Search by Name
                </label>
                <div className="relative">
                  <Search
                    className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400"
                    aria-hidden="true"
                  />
                  <Input
                    id="pub-cadet-search"
                    type="search"
                    value={search}
                    onChange={(e) => {
                      setSearch(e.target.value);
                      setPage(1);
                    }}
                    placeholder="Cadet name..."
                    className="pl-9"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="pub-cadet-batch" className="mb-1 block text-xs font-medium text-slate-600">
                  Batch
                </label>
                <select
                  id="pub-cadet-batch"
                  value={batchId}
                  onChange={(e) => {
                    setBatchId(e.target.value);
                    setPage(1);
                  }}
                  className="h-10 w-full rounded-md border border-slate-300 bg-white px-3 text-sm"
                >
                  <option value="">All Batches</option>
                  {(cadetsQuery.data?.batches ?? []).map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.name} ({b.academicYear})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="pub-cadet-wing" className="mb-1 block text-xs font-medium text-slate-600">
                  Wing
                </label>
                <select
                  id="pub-cadet-wing"
                  value={wing}
                  onChange={(e) => {
                    setWing(e.target.value);
                    setPage(1);
                  }}
                  className="h-10 w-full rounded-md border border-slate-300 bg-white px-3 text-sm"
                >
                  <option value="">All Wings</option>
                  <option value="ARMY">Army</option>
                  <option value="NAVAL">Naval</option>
                  <option value="AIR">Air</option>
                </select>
              </div>

              <div>
                <label htmlFor="pub-cadet-rank" className="mb-1 block text-xs font-medium text-slate-600">
                  Rank
                </label>
                <Input
                  id="pub-cadet-rank"
                  value={rank}
                  onChange={(e) => {
                    setRank(e.target.value);
                    setPage(1);
                  }}
                  placeholder="e.g., Sergeant, SUO"
                />
              </div>
            </form>
          </search>
        </CardContent>
      </Card>

      {cadetsQuery.isLoading ? (
        <CardGridSkeleton cards={6} />
      ) : (cadetsQuery.data?.items.length ?? 0) === 0 ? (
        <EmptyState
          icon={Users}
          title="No Matching Cadets"
          description="No approved public cadet profiles match the current filters."
        />
      ) : (
        <>
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {cadetsQuery.data?.items.map((cadet) => {
              const accentClass =
                cadet.wing === 'ARMY'
                  ? 'from-red-700 via-navy-900 to-amber-500'
                  : cadet.wing === 'NAVAL'
                    ? 'from-blue-700 via-navy-900 to-amber-500'
                    : 'from-sky-600 via-navy-900 to-amber-500';

              return (
                <Link key={cadet.slug} to={`/u/${slug}/cadets/${cadet.slug}`} className="group">
                  <Card className="flex h-full flex-col justify-between overflow-hidden transition-all group-hover:-translate-y-0.5 group-hover:shadow-md">
                    <div>
                      <div className={`h-1.5 w-full bg-gradient-to-r ${accentClass}`} />
                      <CardContent className="space-y-3.5 p-5">
                        <div className="flex items-center gap-3.5">
                          {cadet.photoUrl ? (
                            <img
                              src={cadet.photoUrl}
                              alt={cadet.fullName}
                              className="h-14 w-14 rounded-full border border-slate-200 object-cover"
                            />
                          ) : (
                            <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-navy-900 text-base font-bold text-amber-300 shadow-sm">
                              {getInitials(cadet.fullName)}
                            </div>
                          )}
                          <div className="min-w-0">
                            <h2 className="truncate text-base font-bold text-navy-950 group-hover:underline">
                              {cadet.fullName}
                            </h2>
                            <p className="truncate text-xs font-medium text-slate-600">{cadet.rank}</p>
                            {cadet.registrationNumber ? (
                              <p className="mt-0.5 font-mono text-[11px] text-slate-500">
                                {cadet.registrationNumber}
                              </p>
                            ) : null}
                          </div>
                        </div>

                        <div className="flex flex-wrap gap-1.5">
                          <Badge variant="default">{cadet.wing}</Badge>
                          {cadet.division ? <Badge variant="neutral">{cadet.division}</Badge> : null}
                          {cadet.batch ? <Badge variant="neutral">{cadet.batch.name}</Badge> : null}
                        </div>

                        {cadet.shortBio ? (
                          <p className="line-clamp-2 text-sm leading-relaxed text-slate-600">
                            {cadet.shortBio}
                          </p>
                        ) : null}

                        {cadet.achievements.length > 0 ? (
                          <div className="flex items-center gap-1.5 rounded-md bg-amber-50 px-2.5 py-1.5 text-xs font-medium text-amber-900">
                            <Award className="h-3.5 w-3.5 shrink-0 text-amber-600" aria-hidden="true" />
                            <span className="truncate">{cadet.achievements[0].title}</span>
                          </div>
                        ) : null}
                      </CardContent>
                    </div>
                    <div className="border-t border-slate-100 bg-slate-50/70 px-5 py-2.5 text-xs font-semibold text-navy-800 group-hover:text-navy-950">
                      View Cadet Profile →
                    </div>
                  </Card>
                </Link>
              );
            })}
          </div>

          {cadetsQuery.data && cadetsQuery.data.totalPages > 1 ? (
            <div className="flex flex-wrap items-center justify-between gap-3 pt-2 text-sm">
              <span className="text-slate-600">
                Page {cadetsQuery.data.page} of {cadetsQuery.data.totalPages}
              </span>
              <div className="flex gap-2">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                >
                  Previous
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={page >= cadetsQuery.data.totalPages}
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
