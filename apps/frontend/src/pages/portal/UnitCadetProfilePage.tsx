import { Link, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ArrowLeft, Award, Tent, User } from 'lucide-react';
import { useUnitPortal } from '@/layouts/UnitPortalLayout';
import { apiRequest } from '@/services/api';
import { PublicCadetDetail } from '@/types/website';
import { UnitPageHeader } from '@/components/portal/UnitPageHeader';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { CardGridSkeleton } from '@/components/ui/skeleton';

export function UnitCadetProfilePage() {
  const { cadetSlug = '' } = useParams();
  const { slug } = useUnitPortal();

  const detailQuery = useQuery({
    queryKey: ['public-cadet-detail', slug, cadetSlug],
    queryFn: () =>
      apiRequest<{ cadet: PublicCadetDetail }>(`/public/units/${slug}/cadets/${cadetSlug}`),
    enabled: Boolean(cadetSlug),
  });

  if (detailQuery.isLoading) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6">
        <CardGridSkeleton cards={3} />
      </div>
    );
  }

  if (detailQuery.isError || !detailQuery.data?.cadet) {
    return (
      <div className="mx-auto max-w-4xl space-y-3 px-4 py-10 sm:px-6">
        <h1 className="font-bold text-navy-950">Cadet Profile Unavailable</h1>
        <Link to={`/u/${slug}/cadets`} className="inline-flex items-center gap-1.5 text-sm text-navy-800 hover:underline">
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          <span>Back to Cadet Directory</span>
        </Link>
      </div>
    );
  }

  const cadet = detailQuery.data.cadet;

  return (
    <div>
      <UnitPageHeader
        eyebrow={`${cadet.wing} Wing Profile`}
        title={cadet.fullName}
        description={
          cadet.batch ? `${cadet.rank} · ${cadet.batch.name}` : cadet.rank
        }
        backTo={{ label: 'Back to Cadet Directory', to: `/u/${slug}/cadets` }}
        maxWidthClass="max-w-4xl"
      />

      <div className="mx-auto max-w-4xl space-y-6 px-4 py-10 sm:px-6">
        <Card>
          <CardContent className="flex flex-wrap items-center gap-5 p-6">
            {cadet.photoUrl ? (
              <img
                src={cadet.photoUrl}
                alt={cadet.fullName}
                className="aspect-square h-24 w-24 rounded-full border border-slate-200 object-cover"
              />
            ) : (
              <div className="flex h-24 w-24 items-center justify-center rounded-full bg-navy-100 text-navy-800">
                <User className="h-10 w-10" aria-hidden="true" />
              </div>
            )}
            <div className="space-y-2">
              <div className="flex flex-wrap gap-2">
                <Badge variant="default">{cadet.rank}</Badge>
                <Badge variant="neutral">{cadet.wing} Wing</Badge>
                {cadet.batch ? <Badge variant="neutral">{cadet.batch.name}</Badge> : null}
                {cadet.registrationNumber ? (
                  <Badge variant="neutral" className="font-mono">{cadet.registrationNumber}</Badge>
                ) : null}
              </div>
              {cadet.shortBio ? <p className="text-sm text-slate-700">{cadet.shortBio}</p> : null}
            </div>
          </CardContent>
        </Card>

      <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Award className="h-5 w-5 text-navy-800" aria-hidden="true" />
              <span>Public Achievements</span>
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 text-sm">
            {cadet.achievements.length === 0 ? (
              <p className="text-slate-500">No public achievements listed.</p>
            ) : (
              cadet.achievements.map((a) => (
                <div key={a.id} className="rounded-md border border-slate-100 p-3">
                  <p className="font-semibold text-navy-950">{a.title}</p>
                  <p className="text-xs text-slate-500">
                    {a.category}
                    {a.level ? ` · ${a.level}` : ''}
                  </p>
                  {a.description ? <p className="mt-1 text-slate-700">{a.description}</p> : null}
                </div>
              ))
            )}
          </CardContent>
        </Card>

        {cadet.participation ? (
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Tent className="h-5 w-5 text-navy-800" aria-hidden="true" />
                <span>Approved Participation</span>
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 text-sm">
              {cadet.participation.camps.length === 0 && cadet.participation.events.length === 0 ? (
                <p className="text-slate-500">No public participation records listed.</p>
              ) : (
                <>
                  {cadet.participation.camps.map((c, idx) => (
                    <div key={idx} className="rounded-md border border-slate-100 p-2.5">
                      <p className="font-medium text-navy-950">{c.name}</p>
                      <p className="text-xs text-slate-500">
                        {c.category} · {c.location}
                      </p>
                    </div>
                  ))}
                  {cadet.participation.events.map((e, idx) => (
                    <div key={idx} className="rounded-md border border-slate-100 p-2.5">
                      <p className="font-medium text-navy-950">{e.title}</p>
                      <p className="text-xs text-slate-500">
                        {e.category} · {new Date(e.eventDate).toLocaleDateString()}
                        {e.role ? ` · ${e.role}` : ''}
                      </p>
                    </div>
                  ))}
                </>
              )}
            </CardContent>
          </Card>
        ) : null}
      </div>
      </div>
    </div>
  );
}
