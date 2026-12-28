import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Award } from 'lucide-react';
import { useUnitPortal } from '@/layouts/UnitPortalLayout';
import { apiRequest } from '@/services/api';
import { UnitPageHeader } from '@/components/portal/UnitPageHeader';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { CardGridSkeleton } from '@/components/ui/skeleton';

interface PublicAchievementsResponse {
  items: Array<{
    id: string;
    title: string;
    category: string;
    level: string | null;
    awardingBody: string | null;
    achievedAt: string | null;
    description: string | null;
    isFeatured: boolean;
    photoUrl: string | null;
    cadetName: string | null;
    cadetSlug: string | null;
  }>;
}

export function UnitAchievementsPage() {
  const { slug } = useUnitPortal();

  const achQuery = useQuery({
    queryKey: ['public-achievements', slug],
    queryFn: () =>
      apiRequest<PublicAchievementsResponse>(`/public/units/${slug}/achievements?pageSize=30`),
  });

  return (
    <div>
      <UnitPageHeader
        eyebrow="Roll of Honour"
        title="Achievements & Honours"
        description="Unit milestones, camp awards, competition honours, and cadet distinctions."
      />

      <div className="mx-auto max-w-6xl space-y-6 px-4 py-10 sm:px-6">

      {achQuery.isLoading ? (
        <CardGridSkeleton cards={4} />
      ) : (achQuery.data?.items.length ?? 0) === 0 ? (
        <EmptyState
          icon={Award}
          title="No Achievements Published"
          description="Unit honours, camp awards, and cadet distinctions will appear here once published."
        />
      ) : (
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
          {achQuery.data?.items.map((item) => (
            <Card key={item.id}>
              <CardContent className="space-y-3 p-5">
                {item.photoUrl ? (
                  <img
                    src={item.photoUrl}
                    alt={item.title}
                    loading="lazy"
                    className="h-44 w-full rounded-md object-cover"
                  />
                ) : null}
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Award className="h-4 w-4 text-amber-600" aria-hidden="true" />
                    <Badge variant="default">{item.category}</Badge>
                  </div>
                  {item.level ? <Badge variant="success">{item.level}</Badge> : null}
                </div>
                <h2 className="text-base font-semibold text-navy-950">{item.title}</h2>
                <p className="text-xs text-slate-500">
                  {item.awardingBody ? `${item.awardingBody} · ` : ''}
                  {item.achievedAt ? new Date(item.achievedAt).toLocaleDateString() : ''}
                </p>
                {item.description ? <p className="text-sm text-slate-700">{item.description}</p> : null}
                {item.cadetName && item.cadetSlug ? (
                  <p className="text-xs font-medium text-navy-800">
                    Recipient:{' '}
                    <Link to={`/u/${slug}/cadets/${item.cadetSlug}`} className="hover:underline">
                      {item.cadetName}
                    </Link>
                  </p>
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
