import { useQuery } from '@tanstack/react-query';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { apiRequest } from '@/services/api';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import {
  FeatureModuleCard,
  HorizontalBarRow,
  ReferenceKpiCard,
} from '@/components/ui/kpi-visuals';
import { DashboardSkeleton } from '@/components/ui/skeleton';

interface SuperAdminDashboardData {
  metrics: {
    totalUnits: number;
    pendingUnits: number;
    approvedUnits: number;
    suspendedUnits: number;
    activeSubscriptions: number;
    expiredSubscriptions: number;
    totalRevenueInPaise: number;
    openSupportTicketsCount: number;
  };
  planDistribution: Array<{ planName: string; count: number }>;
  recentRegistrations: Array<{
    id: string;
    name: string;
    institutionName: string;
    wing: string;
    city: string;
    state: string;
    status: string;
    createdAt: string;
  }>;
  recentPayments: Array<{
    id: string;
    unitName: string;
    amountInPaise: number;
    status: string;
    createdAt: string;
  }>;
  supportRequests: Array<{
    id: string;
    subject: string;
    unitName: string;
    priority: string;
    status: string;
    createdAt: string;
  }>;
  platformActivity: Array<{
    id: string;
    action: string;
    entityType: string;
    unitName: string;
    actorName: string;
    createdAt: string;
  }>;
}

export function SuperAdminDashboardPage() {
  const { data, isLoading, isError } = useQuery({
    queryKey: ['dashboard-super-admin'],
    queryFn: () => apiRequest<SuperAdminDashboardData>('/dashboard/super-admin'),
  });

  if (isLoading) {
    return (
      <div className="space-y-6">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900">
            Platform Super Admin Dashboard
          </h1>
          <p className="text-sm text-slate-500">
            Platform-wide NCC unit onboarding, subscriptions, revenue, and audit telemetry.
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
          Unable to load Super Admin dashboard metrics. Ensure the backend and PostgreSQL database
          are running.
        </CardContent>
      </Card>
    );
  }

  const maxPlanCount = Math.max(1, ...data.planDistribution.map((p) => p.count));
  const revenueInr = `₹${(data.metrics.totalRevenueInPaise / 100).toLocaleString('en-IN')}`;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900">
          Platform Super Admin Dashboard
        </h1>
        <p className="mt-0.5 text-sm text-slate-500">
          Platform-wide NCC unit onboarding, subscriptions, revenue, and audit telemetry.
        </p>
      </div>

      {/* Row 1: 4 Reference KPI Cards with Mini Equalizer Sparklines */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <ReferenceKpiCard
          label="Registered Units"
          value={data.metrics.totalUnits}
          subtitle="Live tenant registry"
          tone="orange"
        />
        <ReferenceKpiCard
          label="Pending Approvals"
          value={data.metrics.pendingUnits}
          subtitle={`${data.metrics.suspendedUnits} Suspended`}
          tone="amber"
        />
        <ReferenceKpiCard
          label="Approved Units"
          value={data.metrics.approvedUnits}
          subtitle={`${data.metrics.activeSubscriptions} Active Plans`}
          tone="blue"
        />
        <ReferenceKpiCard
          label="Captured Revenue"
          value={revenueInr}
          subtitle={`${data.metrics.openSupportTicketsCount} Open Tickets`}
          tone="emerald"
        />
      </div>

      {/* Row 2: Dual Highlighted Platform Governance Feature Cards */}
      <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
        <FeatureModuleCard
          eyebrow="UNIT ONBOARDING & PORTALS"
          badge="Governance"
          headline={`${data.metrics.approvedUnits} Active Verified Units`}
          highlights={[
            {
              value: data.metrics.pendingUnits,
              label: 'Pending Review',
              colorClass: 'text-amber-600',
            },
            {
              value: data.metrics.suspendedUnits,
              label: 'Suspended',
              colorClass: 'text-rose-600',
            },
            { value: 'Live', label: 'Public Portals (/u/:slug)' },
          ]}
          ctaLabel="Open Unit Verification & Portal Controls"
          ctaTo="/super-admin/units"
          tone="orange"
        />

        <FeatureModuleCard
          eyebrow="SUBSCRIPTIONS, BILLING & SUPPORT"
          badge="Live Billing"
          headline={`${data.metrics.activeSubscriptions} Active Subscriptions`}
          highlights={[
            { value: revenueInr, label: 'Revenue', colorClass: 'text-emerald-600' },
            {
              value: data.metrics.expiredSubscriptions,
              label: 'Expired',
              colorClass: 'text-amber-600',
            },
            {
              value: data.metrics.openSupportTicketsCount,
              label: 'Support Open',
              colorClass: 'text-blue-600',
            },
          ]}
          ctaLabel="Manage Plans, Revenue & Support Queue"
          ctaTo="/super-admin/billing"
          tone="teal"
        />
      </div>

      {/* Row 3: Plan Distribution & Recent Unit Registrations */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="rounded-2xl border border-slate-100 bg-white p-5 shadow-[0_4px_20px_-4px_rgba(15,23,42,0.06)] sm:p-6">
          <div className="mb-4 flex items-center justify-between gap-2">
            <h2 className="font-display text-base font-bold text-slate-900">
              Subscriptions by Plan
            </h2>
            <span className="rounded-lg border border-orange-200 bg-orange-50 px-2.5 py-0.5 text-xs font-semibold text-[#d94e14]">
              {data.planDistribution.length} Plans
            </span>
          </div>
          {data.planDistribution.length === 0 ? (
            <p className="text-sm text-slate-500">No subscription records yet.</p>
          ) : (
            <div className="space-y-4">
              {data.planDistribution.map((plan, idx) => (
                <HorizontalBarRow
                  key={plan.planName}
                  label={plan.planName}
                  valueText={plan.count}
                  pct={Math.round((plan.count / maxPlanCount) * 100)}
                  barColorClass={idx % 2 === 0 ? 'bg-violet-500' : 'bg-[#ea580c]'}
                />
              ))}
              <div className="h-44 pt-3">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={data.planDistribution}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis dataKey="planName" fontSize={12} />
                    <YAxis allowDecimals={false} fontSize={12} />
                    <Tooltip />
                    <Bar dataKey="count" fill="#ea580c" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          )}
        </div>

        <Card className="rounded-2xl border-slate-100 shadow-[0_4px_20px_-4px_rgba(15,23,42,0.06)]">
          <CardHeader>
            <CardTitle>Recent Unit Registrations</CardTitle>
            <CardDescription>Latest NCC units registered on the platform</CardDescription>
          </CardHeader>
          <CardContent>
            {data.recentRegistrations.length === 0 ? (
              <p className="text-sm text-slate-500">No units registered yet.</p>
            ) : (
              <div
                tabIndex={0}
                role="region"
                aria-label="Recent unit registrations"
                className="stacked-table-region overflow-x-auto"
              >
                <table className="stacked-table w-full text-left text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 text-xs uppercase text-slate-500">
                      <th scope="col" className="py-2 pr-3">Unit</th>
                      <th scope="col" className="py-2 pr-3">Wing</th>
                      <th scope="col" className="py-2">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {data.recentRegistrations.map((unit) => (
                      <tr key={unit.id}>
                        <th scope="row" className="py-2.5 pr-3 font-medium text-slate-900">
                          <div>{unit.name}</div>
                          <div className="text-xs font-normal text-slate-500">
                            {unit.city}, {unit.state}
                          </div>
                        </th>
                        <td data-label="Wing" className="py-2.5 pr-3 text-slate-700">{unit.wing}</td>
                        <td data-label="Status" className="py-2.5">
                          <Badge variant={unit.status === 'APPROVED' ? 'success' : 'warning'}>
                            {unit.status}
                          </Badge>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card className="rounded-2xl border-slate-100 shadow-[0_4px_20px_-4px_rgba(15,23,42,0.06)]">
          <CardHeader>
            <CardTitle>Recent Payments</CardTitle>
          </CardHeader>
          <CardContent>
            {data.recentPayments.length === 0 ? (
              <p className="text-sm text-slate-500">No payment transactions recorded yet.</p>
            ) : (
              <ul className="divide-y divide-slate-100 text-sm">
                {data.recentPayments.map((payment) => (
                  <li key={payment.id} className="flex items-center justify-between py-2.5">
                    <span className="font-medium text-slate-900">{payment.unitName}</span>
                    <div className="flex items-center gap-2">
                      <span className="tabular-nums font-medium">
                        ₹{(payment.amountInPaise / 100).toLocaleString('en-IN')}
                      </span>
                      <Badge variant={payment.status === 'CAPTURED' ? 'success' : 'neutral'}>
                        {payment.status}
                      </Badge>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>

        <Card className="rounded-2xl border-slate-100 shadow-[0_4px_20px_-4px_rgba(15,23,42,0.06)]">
          <CardHeader>
            <CardTitle>Platform Activity Log</CardTitle>
          </CardHeader>
          <CardContent>
            {data.platformActivity.length === 0 ? (
              <p className="text-sm text-slate-500">No platform audit entries recorded yet.</p>
            ) : (
              <ul className="divide-y divide-slate-100 text-sm">
                {data.platformActivity.map((item) => (
                  <li key={item.id} className="flex items-center justify-between gap-2 py-2.5">
                    <div>
                      <p className="font-mono text-xs font-medium text-slate-900">{item.action}</p>
                      <p className="text-xs text-slate-500">
                        {item.actorName} · {item.unitName}
                      </p>
                    </div>
                    <span className="text-xs text-slate-500">
                      {new Date(item.createdAt).toLocaleDateString('en-IN')}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
