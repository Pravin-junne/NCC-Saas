import { useQuery } from '@tanstack/react-query';
import { fetchHealth } from '@/services/api';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';

interface UnitShellPreviewPageProps {
  sectionTitle?: string;
}

export function UnitShellPreviewPage({ sectionTitle = 'Unit Operations Overview' }: UnitShellPreviewPageProps) {
  const healthQuery = useQuery({
    queryKey: ['system-health'],
    queryFn: fetchHealth,
    retry: 1,
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-bold text-navy-950">{sectionTitle}</h1>
          <p className="text-sm text-slate-600">
            Responsive Phase 1 application shell connected to backend health telemetry.
          </p>
        </div>
        <Badge variant={healthQuery.data?.success ? 'success' : 'neutral'}>
          {healthQuery.isLoading
            ? 'Checking API...'
            : healthQuery.data?.success
              ? `API: ${healthQuery.data.data.status}`
              : 'API offline'}
        </Badge>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Phase 1 Foundation Active</CardTitle>
            <CardDescription>
              PostgreSQL schema, Prisma migrations, seed data, and Express REST API shell are configured.
            </CardDescription>
          </CardHeader>
          <CardContent className="text-sm text-slate-600">
            Dashboard metrics are never hardcoded; real unit counts and attendance analytics will populate
            once authentication (Phase 2) and unit modules (Phase 3–4) are enabled.
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Upcoming Implementation Phases</CardTitle>
            <CardDescription>Incremental delivery roadmap</CardDescription>
          </CardHeader>
          <CardContent>
            <ul className="list-disc space-y-1 pl-5 text-sm text-slate-600">
              <li>Phase 2: Session Auth, RBAC, Operator Permissions &amp; Tenant Isolation</li>
              <li>Phase 3: Role-Specific Dashboards (Super Admin, Unit Admin, Operator)</li>
              <li>Phase 4+: Cadets, Batches, Parades, Camps, Certificates, Billing &amp; Portals</li>
            </ul>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
