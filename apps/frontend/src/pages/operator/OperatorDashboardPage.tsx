import { useQuery } from '@tanstack/react-query';
import { ShieldCheck } from 'lucide-react';
import { apiRequest } from '@/services/api';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { FeatureModuleCard, ReferenceKpiCard } from '@/components/ui/kpi-visuals';
import { DashboardSkeleton } from '@/components/ui/skeleton';

interface OperatorDashboardData {
  permissions: string[];
  assignedBatches: Array<{ id: string; batchId: string | null }>;
  metrics: {
    activeCadets: number | null;
    totalBatches: number | null;
  };
  recentParades: Array<{ id: string; title: string; sessionDate: string; venue: string | null }>;
  upcomingCamps: Array<{
    id: string;
    name: string;
    category: string;
    startDate: string;
    location: string;
  }>;
  recentNotices: Array<{ id: string; title: string; category: string; createdAt: string }>;
}

export function OperatorDashboardPage() {
  const { data, isLoading, isError } = useQuery({
    queryKey: ['dashboard-operator'],
    queryFn: () => apiRequest<OperatorDashboardData>('/dashboard/operator'),
  });

  if (isLoading) {
    return (
      <div className="space-y-6">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900">Operator Workspace</h1>
          <p className="text-sm text-slate-500">
            Your view and actions are scoped strictly to permissions assigned by your Unit Admin.
          </p>
        </div>
        <DashboardSkeleton cards={4} />
      </div>
    );
  }

  if (isError || !data) {
    return (
      <Card>
        <CardContent className="p-6 text-sm text-red-700">
          Unable to load operator workspace data.
        </CardContent>
      </Card>
    );
  }

  const perms = new Set(data.permissions);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900">
          Operator Workspace
        </h1>
        <p className="mt-0.5 text-sm text-slate-500">
          Scoped to batch assignments and permissions granted by your Unit Admin.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <ReferenceKpiCard
          label="Granted Permissions"
          value={data.permissions.length}
          subtitle="RBAC scoped"
          tone="orange"
        />
        <ReferenceKpiCard
          label="Active Cadets"
          value={perms.has('cadets.view') ? (data.metrics.activeCadets ?? 0) : '—'}
          subtitle={perms.has('cadets.view') ? 'In unit scope' : 'Restricted'}
          tone="blue"
        />
        <ReferenceKpiCard
          label="Assigned Batches"
          value={data.assignedBatches.length || (data.metrics.totalBatches ?? 'All')}
          subtitle="Batch allocation"
          tone="amber"
        />
        <ReferenceKpiCard
          label="Recent Parades"
          value={perms.has('attendance.view') ? data.recentParades.length : '—'}
          subtitle="Attendance log"
          tone="emerald"
        />
      </div>

      {(perms.has('cadets.view') || perms.has('attendance.view')) && (
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
          {perms.has('cadets.view') && (
            <FeatureModuleCard
              eyebrow="CADET ROSTER"
              badge="Permitted"
              headline={`${data.metrics.activeCadets ?? 0} Active Cadets`}
              highlights={[{ value: data.assignedBatches.length || 'Unit', label: 'Batch Scope' }]}
              ctaLabel="Open Cadet Directory"
              ctaTo="/operator/cadets"
              tone="orange"
            />
          )}
          {perms.has('attendance.view') && (
            <FeatureModuleCard
              eyebrow="PARADE ATTENDANCE"
              badge="Permitted"
              headline={`${data.recentParades.length} Recent Parades`}
              highlights={[{ value: data.upcomingCamps.length, label: 'Upcoming Camps' }]}
              ctaLabel="Open Parade Attendance"
              ctaTo="/operator/attendance"
              tone="teal"
            />
          )}
        </div>
      )}

      <Card className="rounded-2xl border-slate-100 shadow-[0_4px_20px_-4px_rgba(15,23,42,0.06)]">
        <CardHeader>
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-5 w-5 text-emerald-600" aria-hidden="true" />
            <CardTitle>Granted Permissions</CardTitle>
          </div>
          <CardDescription>Enforced by backend authorization on every API call</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-wrap gap-2">
          {data.permissions.length === 0 ? (
            <p className="text-sm text-slate-500">
              No permissions assigned yet. Contact your ANO/Admin.
            </p>
          ) : (
            data.permissions.map((perm) => (
              <Badge key={perm} variant="default">
                {perm}
              </Badge>
            ))
          )}
        </CardContent>
      </Card>
    </div>
  );
}
