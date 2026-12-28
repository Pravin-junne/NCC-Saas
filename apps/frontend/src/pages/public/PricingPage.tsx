import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { ArrowRight, Check, Sparkles } from 'lucide-react';
import { apiRequest } from '@/services/api';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';

interface PublicPlan {
  id: string;
  code: string;
  name: string;
  description: string | null;
  priceInPaise: number;
  billingCycleDays: number;
  maxCadets: number;
  maxOperators: number;
  storageQuotaMb: number;
  isPublicPortalIncluded: boolean;
  isReportsIncluded: boolean;
}

export function PricingPage() {
  const plansQuery = useQuery({
    queryKey: ['public-plans'],
    queryFn: () => apiRequest<PublicPlan[]>('/public/plans'),
    retry: 1,
  });

  return (
    <div className="mx-auto max-w-6xl space-y-10 px-4 py-12 sm:px-6">
      <div className="max-w-2xl space-y-3">
        <Badge variant="default">Transparent Institutional Pricing</Badge>
        <h1 className="font-bold tracking-tight text-slate-950">Subscription Plans</h1>
        <p className="text-base text-slate-600">
          Every unit receives strict multi-tenant data isolation, automated GST billing, and an
          official public unit portal configured from your Admin Dashboard.
        </p>
      </div>

      {plansQuery.isLoading ? (
        <div className="grid grid-cols-1 gap-6 md:grid-cols-3" aria-label="Loading plans">
          {[0, 1, 2].map((i) => (
            <Card key={i} className="p-6">
              <Skeleton className="h-6 w-32" />
              <Skeleton className="mt-2 h-4 w-48" />
              <Skeleton className="mt-6 h-8 w-28" />
              <div className="mt-6 space-y-2.5">
                <Skeleton className="h-4 w-full" />
                <Skeleton className="h-4 w-5/6" />
                <Skeleton className="h-4 w-4/6" />
              </div>
              <Skeleton className="mt-8 h-10 w-full rounded-xl" />
            </Card>
          ))}
        </div>
      ) : plansQuery.isError ? (
        <Card>
          <CardContent className="p-6 text-sm text-slate-600">
            Unable to load plans from the server right now. Please try again shortly or{' '}
            <Link to="/register" className="font-semibold text-[#d94e14] underline">
              proceed to unit registration
            </Link>
            .
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
          {plansQuery.data?.map((plan, idx) => {
            const isPopular = idx === 1 || plan.code === 'GROWTH' || plan.code === 'PRO';
            return (
              <Card
                key={plan.id}
                className={`flex flex-col justify-between transition-all ${
                  isPopular
                    ? 'border-t-[3px] border-t-[#ea580c] ring-1 ring-orange-200/80 shadow-[0_12px_30px_-8px_rgba(234,88,12,0.16)]'
                    : 'hover:border-orange-200'
                }`}
              >
                <CardHeader>
                  <div className="flex items-center justify-between gap-2">
                    <CardTitle>{plan.name}</CardTitle>
                    {isPopular ? (
                      <Badge variant="default" className="gap-1">
                        <Sparkles className="h-3 w-3" aria-hidden="true" />
                        Recommended
                      </Badge>
                    ) : (
                      <Badge variant="neutral">{plan.code}</Badge>
                    )}
                  </div>
                  <CardDescription>{plan.description}</CardDescription>
                  <div className="pt-4">
                    <span className="font-display text-3xl font-extrabold tabular-nums text-slate-950">
                      {plan.priceInPaise === 0
                        ? 'Free'
                        : `₹${(plan.priceInPaise / 100).toLocaleString('en-IN')}`}
                    </span>
                    <span className="text-xs font-medium text-slate-500">
                      {' '}
                      / {plan.billingCycleDays} days
                    </span>
                  </div>
                </CardHeader>
                <CardContent className="space-y-6">
                  <ul className="space-y-2.5 text-sm text-slate-700">
                    <li className="flex items-center gap-2.5">
                      <Check className="h-4 w-4 shrink-0 text-emerald-600" aria-hidden="true" />
                      <span>Up to {plan.maxCadets} active cadets</span>
                    </li>
                    <li className="flex items-center gap-2.5">
                      <Check className="h-4 w-4 shrink-0 text-emerald-600" aria-hidden="true" />
                      <span>Up to {plan.maxOperators} delegated operators</span>
                    </li>
                    <li className="flex items-center gap-2.5">
                      <Check className="h-4 w-4 shrink-0 text-emerald-600" aria-hidden="true" />
                      <span>{plan.storageQuotaMb} MB cloud document storage</span>
                    </li>
                    {plan.isPublicPortalIncluded && (
                      <li className="flex items-center gap-2.5">
                        <Check className="h-4 w-4 shrink-0 text-emerald-600" aria-hidden="true" />
                        <span>Official Unit Portal (/u/:slug) included</span>
                      </li>
                    )}
                    {plan.isReportsIncluded && (
                      <li className="flex items-center gap-2.5">
                        <Check className="h-4 w-4 shrink-0 text-emerald-600" aria-hidden="true" />
                        <span>CSV exports &amp; GST PDF invoices</span>
                      </li>
                    )}
                  </ul>
                  <Link to={`/register?plan=${encodeURIComponent(plan.code)}`} className="block">
                    <Button
                      variant={isPopular ? 'default' : 'outline'}
                      className="w-full rounded-full"
                    >
                      <span>Select {plan.name}</span>
                      <ArrowRight className="h-4 w-4" aria-hidden="true" />
                    </Button>
                  </Link>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
