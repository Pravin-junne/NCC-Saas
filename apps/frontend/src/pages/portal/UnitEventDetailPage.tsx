import { Link, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ArrowLeft, CalendarDays, Download, MapPin } from 'lucide-react';
import { useUnitPortal } from '@/layouts/UnitPortalLayout';
import { apiRequest } from '@/services/api';
import { UnitPageHeader } from '@/components/portal/UnitPageHeader';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { CardGridSkeleton } from '@/components/ui/skeleton';

interface PublicEventDetailResponse {
  event: {
    id: string;
    slug: string;
    title: string;
    category: string;
    eventDate: string;
    venue: string | null;
    description: string | null;
    reportSummary: string | null;
    outcomes: string | null;
    bannerUrl: string | null;
    reportUrl: string | null;
    participants: Array<{
      cadetName: string;
      rank: string;
      cadetSlug: string | null;
      role: string | null;
      achievementNote: string | null;
    }>;
    photos: Array<{ id: string; caption: string | null; url: string | null }>;
  };
}

export function UnitEventDetailPage() {
  const { eventSlug = '' } = useParams();
  const { slug } = useUnitPortal();

  const detailQuery = useQuery({
    queryKey: ['public-event-detail', slug, eventSlug],
    queryFn: () =>
      apiRequest<PublicEventDetailResponse>(`/public/units/${slug}/events/${eventSlug}`),
    enabled: Boolean(eventSlug),
  });

  if (detailQuery.isLoading) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6">
        <CardGridSkeleton cards={3} />
      </div>
    );
  }

  const event = detailQuery.data?.event;
  if (!event) {
    return (
      <div className="mx-auto max-w-4xl space-y-3 px-4 py-10 sm:px-6">
        <h1 className="font-bold text-navy-950">Event Not Found</h1>
        <Link to={`/u/${slug}/events`} className="inline-flex items-center gap-1.5 text-sm text-navy-800 hover:underline">
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          <span>Back to Events</span>
        </Link>
      </div>
    );
  }

  return (
    <div>
      <UnitPageHeader
        eyebrow={event.category}
        title={event.title}
        description={
          event.venue
            ? `${new Date(event.eventDate).toLocaleDateString()} · ${event.venue}`
            : new Date(event.eventDate).toLocaleDateString()
        }
        backTo={{ label: 'Back to Events & Reports', to: `/u/${slug}/events` }}
        maxWidthClass="max-w-4xl"
      />

      <div className="mx-auto max-w-4xl space-y-6 px-4 py-10 sm:px-6">
        <div className="flex flex-wrap gap-4 text-sm text-slate-600">
          <Badge variant="default">{event.category}</Badge>
          <span className="inline-flex items-center gap-1.5">
            <CalendarDays className="h-4 w-4" aria-hidden="true" />
            {new Date(event.eventDate).toLocaleDateString()}
          </span>
          {event.venue ? (
            <span className="inline-flex items-center gap-1.5">
              <MapPin className="h-4 w-4" aria-hidden="true" />
              {event.venue}
            </span>
          ) : null}
        </div>

      {event.bannerUrl ? (
        <img
          src={event.bannerUrl}
          alt={event.title}
          className="max-h-80 w-full rounded-lg object-cover"
        />
      ) : null}

      <Card>
        <CardHeader>
          <CardTitle>Event Overview &amp; Report</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4 text-sm leading-relaxed text-slate-700">
          {event.description ? <p>{event.description}</p> : null}
          {event.reportSummary ? (
            <div className="rounded-md bg-slate-50 p-4">
              <h2 className="mb-1 font-semibold text-navy-950">Published Report</h2>
              <p className="whitespace-pre-line">{event.reportSummary}</p>
            </div>
          ) : null}
          {event.outcomes ? (
            <div className="rounded-md border border-emerald-200 bg-emerald-50 p-3 text-emerald-900">
              <strong>Outcomes &amp; Recognition:</strong> {event.outcomes}
            </div>
          ) : null}
          {event.reportUrl ? (
            <a
              href={event.reportUrl}
              className="inline-flex h-9 items-center gap-1.5 rounded-md bg-navy-800 px-3 text-sm font-medium text-white hover:bg-navy-900"
            >
              <Download className="h-4 w-4" aria-hidden="true" />
              <span>Download PDF Report</span>
            </a>
          ) : null}
        </CardContent>
      </Card>

      {event.participants.length > 0 ? (
        <Card>
          <CardHeader>
            <CardTitle>Participating Cadets</CardTitle>
          </CardHeader>
          <CardContent className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {event.participants.map((p, idx) => (
              <div key={idx} className="rounded-md border border-slate-200 p-3 text-sm">
                <p className="font-semibold text-navy-950">
                  {p.cadetSlug ? (
                    <Link to={`/u/${slug}/cadets/${p.cadetSlug}`} className="hover:underline">
                      {p.cadetName}
                    </Link>
                  ) : (
                    p.cadetName
                  )}
                </p>
                <p className="text-xs text-slate-500">
                  {p.rank}
                  {p.role ? ` · ${p.role}` : ''}
                </p>
              </div>
            ))}
          </CardContent>
        </Card>
      ) : null}

      {event.photos.length > 0 ? (
        <Card>
          <CardHeader>
            <CardTitle>Event Photographs</CardTitle>
          </CardHeader>
          <CardContent className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            {event.photos.map((photo) =>
              photo.url ? (
                <img
                  key={photo.id}
                  src={photo.url}
                  alt={photo.caption || event.title}
                  className="h-44 w-full rounded-md object-cover"
                />
              ) : null,
            )}
          </CardContent>
        </Card>
      ) : null}
      </div>
    </div>
  );
}
