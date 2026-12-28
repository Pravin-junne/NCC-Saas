import { useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { CreditCard, Edit3, IndianRupee, Layers, Receipt, X } from 'lucide-react';
import { apiRequest, ApiClientError } from '@/services/api';
import { useToast } from '@/contexts/ToastContext';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { ExportButtons } from '@/components/ui/ExportButtons';
import { Input } from '@/components/ui/input';
import { TableSkeleton } from '@/components/ui/skeleton';

interface SuperAdminPlanItem {
  id: string;
  code: string;
  name: string;
  description: string | null;
  priceInPaise: number;
  billingCycleDays: number;
  maxCadets: number;
  maxOperators: number;
  storageQuotaMb: number;
  isActive: boolean;
  activeSubscribers: number;
}

interface SuperAdminPaymentItem {
  id: string;
  razorpayOrderId: string;
  razorpayPaymentId: string | null;
  amountInPaise: number;
  status: 'CREATED' | 'AUTHORIZED' | 'CAPTURED' | 'FAILED' | 'REFUNDED';
  paidAt: string | null;
  createdAt: string;
  unit: { name: string };
}

interface SuperAdminInvoiceItem {
  id: string;
  invoiceNumber: string;
  totalInPaise: number;
  status: 'DRAFT' | 'ISSUED' | 'PAID' | 'VOID';
  issuedAt: string;
  unit: { name: string };
}

interface SuperAdminBillingResponse {
  totalRevenueInPaise: number;
  plans: SuperAdminPlanItem[];
  payments: SuperAdminPaymentItem[];
  invoices: SuperAdminInvoiceItem[];
}

const editPlanSchema = z.object({
  name: z.string().trim().min(2, 'Plan name must be at least 2 characters.').max(80),
  description: z.string().trim().max(500).optional(),
  priceInPaise: z.coerce.number().int().min(0, 'Price must be 0 or higher.'),
  billingCycleDays: z.coerce.number().int().min(1, 'Billing cycle must be at least 1 day.'),
  maxCadets: z.coerce.number().int().min(1, 'At least 1 cadet required.'),
  maxOperators: z.coerce.number().int().min(0, 'Must be 0 or higher.'),
  storageQuotaMb: z.coerce.number().int().min(1, 'At least 1 MB required.'),
  isActive: z.boolean(),
});

type EditPlanValues = z.infer<typeof editPlanSchema>;

function formatInr(paise: number): string {
  const rupees = paise / 100;
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: paise % 100 === 0 ? 0 : 2,
  }).format(rupees);
}

export function SuperAdminBillingPage() {
  const queryClient = useQueryClient();
  const toast = useToast();
  const editDialogRef = useRef<HTMLDialogElement>(null);
  const [editingPlan, setEditingPlan] = useState<SuperAdminPlanItem | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(
    null,
  );

  const billingQuery = useQuery({
    queryKey: ['super-admin-billing'],
    queryFn: () => apiRequest<SuperAdminBillingResponse>('/super-admin/billing'),
  });

  const {
    register,
    handleSubmit,
    reset,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<EditPlanValues>({
    resolver: zodResolver(editPlanSchema),
    mode: 'onBlur',
  });

  const updatePlanMutation = useMutation({
    mutationFn: ({ planId, payload }: { planId: string; payload: EditPlanValues }) =>
      apiRequest<SuperAdminPlanItem>(`/super-admin/billing/plans/${planId}`, {
        method: 'PATCH',
        body: JSON.stringify(payload),
      }),
    onSuccess: (updated) => {
      void queryClient.invalidateQueries({ queryKey: ['super-admin-billing'] });
      editDialogRef.current?.close();
      setEditingPlan(null);
      const msg = `Updated subscription plan "${updated.name}".`;
      setFeedback({ type: 'success', message: msg });
      toast.success(msg);
    },
    onError: (err) => {
      const msg = err instanceof ApiClientError ? err.message : 'Unable to update plan.';
      setFeedback({ type: 'error', message: msg });
      toast.error(msg);
    },
  });

  const openEditModal = (plan: SuperAdminPlanItem) => {
    setEditingPlan(plan);
    reset({
      name: plan.name,
      description: plan.description ?? '',
      priceInPaise: plan.priceInPaise,
      billingCycleDays: plan.billingCycleDays,
      maxCadets: plan.maxCadets,
      maxOperators: plan.maxOperators,
      storageQuotaMb: plan.storageQuotaMb,
      isActive: plan.isActive,
    });
    editDialogRef.current?.showModal();
  };

  const data = billingQuery.data;
  const watchedPaise = watch('priceInPaise');

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Platform Billing &amp; Plans
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Configure subscription tiers, quotas, and monitor platform revenue across NCC units.
          </p>
        </div>
        <ExportButtons
          disabled={!data}
          getOptions={() => ({
            fileName: 'ncc-platform-billing',
            title: 'NCC Platform Billing, Plans & Revenue',
            metadata: [
              {
                label: 'Total Revenue',
                value: `INR ${((data?.totalRevenueInPaise ?? 0) / 100).toFixed(2)}`,
              },
            ],
            sections: [
              {
                sheetName: 'Plans',
                heading: 'Subscription Plans & Quotas',
                columns: [
                  'Code',
                  'Plan Name',
                  'Price (INR)',
                  'Cycle (Days)',
                  'Max Cadets',
                  'Max Operators',
                  'Storage (MB)',
                  'Subscribers',
                  'Status',
                ],
                rows: (data?.plans ?? []).map((p) => [
                  p.code,
                  p.name,
                  (p.priceInPaise / 100).toFixed(2),
                  p.billingCycleDays,
                  p.maxCadets,
                  p.maxOperators,
                  p.storageQuotaMb,
                  p.activeSubscribers,
                  p.isActive ? 'Active' : 'Inactive',
                ]),
              },
              {
                sheetName: 'Invoices',
                heading: 'Recent Platform Invoices',
                columns: ['Invoice #', 'Unit', 'Total (INR)', 'Status', 'Issued Date'],
                rows: (data?.invoices ?? []).map((inv) => [
                  inv.invoiceNumber,
                  inv.unit.name,
                  (inv.totalInPaise / 100).toFixed(2),
                  inv.status,
                  new Date(inv.issuedAt).toLocaleDateString('en-IN'),
                ]),
              },
              {
                sheetName: 'Payments',
                heading: 'Recent Payment Records',
                columns: ['Unit', 'Order ID', 'Payment ID', 'Amount (INR)', 'Status', 'Date'],
                rows: (data?.payments ?? []).map((pay) => [
                  pay.unit.name,
                  pay.razorpayOrderId,
                  pay.razorpayPaymentId || '—',
                  (pay.amountInPaise / 100).toFixed(2),
                  pay.status,
                  new Date(pay.paidAt || pay.createdAt).toLocaleDateString('en-IN'),
                ]),
              },
            ],
          })}
        />
      </div>

      <div role="status" aria-live="polite">
        {feedback && (
          <div
            className={`flex items-center justify-between rounded-lg border px-4 py-3 text-sm ${
              feedback.type === 'success'
                ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
                : 'border-rose-200 bg-rose-50 text-rose-900'
            }`}
          >
            <span>{feedback.message}</span>
            <button
              type="button"
              onClick={() => setFeedback(null)}
              aria-label="Dismiss message"
              className="rounded p-1 hover:bg-black/5"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        )}
      </div>

      {billingQuery.isLoading ? (
        <Card>
          <CardContent className="p-6">
            <TableSkeleton rows={4} />
          </CardContent>
        </Card>
      ) : billingQuery.isError || !data ? (
        <Card>
          <CardContent className="py-10 text-center text-sm text-rose-600">
            Failed to load platform billing overview.
          </CardContent>
        </Card>
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-3">
            <Card>
              <CardHeader className="pb-2">
                <CardDescription>Total Captured Revenue</CardDescription>
                <CardTitle className="flex items-center gap-2 text-2xl">
                  <IndianRupee className="h-5 w-5 text-emerald-600" />
                  {formatInr(data.totalRevenueInPaise)}
                </CardTitle>
              </CardHeader>
              <CardContent className="text-xs text-slate-500">
                Includes 18% GST across verified payments
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="pb-2">
                <CardDescription>Configured Plans</CardDescription>
                <CardTitle className="flex items-center gap-2 text-2xl">
                  <Layers className="h-5 w-5 text-slate-700" />
                  {data.plans.length}
                </CardTitle>
              </CardHeader>
              <CardContent className="text-xs text-slate-500">
                {data.plans.filter((p) => p.isActive).length} active on Unit Billing portal
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="pb-2">
                <CardDescription>Recent Payment Records</CardDescription>
                <CardTitle className="flex items-center gap-2 text-2xl">
                  <CreditCard className="h-5 w-5 text-slate-700" />
                  {data.payments.length}
                </CardTitle>
              </CardHeader>
              <CardContent className="text-xs text-slate-500">
                {data.payments.filter((p) => p.status === 'CAPTURED').length} captured in recent log
              </CardContent>
            </Card>
          </div>

          <Card>
            <CardHeader>
              <CardTitle id="sa-plans-heading">Subscription Plans &amp; Quotas</CardTitle>
              <CardDescription>
                Adjust pricing, cadet/operator limits, and cloud storage allowances.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div
                tabIndex={0}
                role="region"
                aria-labelledby="sa-plans-heading"
                className="stacked-table-region overflow-x-auto"
              >
                <table className="stacked-table w-full min-w-[700px] border-collapse text-left text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 text-xs font-semibold uppercase tracking-wide text-slate-500">
                      <th className="py-3 pr-4">Plan</th>
                      <th className="py-3 pr-4">Price</th>
                      <th className="py-3 pr-4">Quotas (Cadets / Ops / Storage)</th>
                      <th className="py-3 pr-4">Subscribers</th>
                      <th className="py-3 pr-4">Status</th>
                      <th className="py-3 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {data.plans.map((plan) => (
                      <tr key={plan.id} className="hover:bg-slate-50/70">
                        <th scope="row" className="py-3 pr-4 font-medium text-slate-900">
                          <div>{plan.name}</div>
                          <span className="font-mono text-xs font-normal text-slate-500">
                            {plan.code}
                          </span>
                        </th>
                        <td data-label="Price" className="py-3 pr-4 text-slate-800">
                          {plan.priceInPaise === 0 ? 'Free' : formatInr(plan.priceInPaise)} /{' '}
                          {plan.billingCycleDays}d
                        </td>
                        <td data-label="Quotas" className="py-3 pr-4 text-xs text-slate-600">
                          {plan.maxCadets} cadets · {plan.maxOperators} ops · {plan.storageQuotaMb}{' '}
                          MB
                        </td>
                        <td data-label="Subscribers" className="py-3 pr-4 font-semibold text-slate-900">
                          {plan.activeSubscribers}
                        </td>
                        <td data-label="Status" className="py-3 pr-4">
                          <Badge variant={plan.isActive ? 'success' : 'neutral'}>
                            {plan.isActive ? 'ACTIVE' : 'DISABLED'}
                          </Badge>
                        </td>
                        <td data-label="Action" className="py-3 text-right">
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            onClick={() => openEditModal(plan)}
                          >
                            <Edit3 className="mr-1.5 h-3.5 w-3.5" />
                            Edit
                          </Button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </CardContent>
          </Card>

          <div className="grid gap-6 lg:grid-cols-2">
            <Card>
              <CardHeader>
                <div className="flex items-center gap-2">
                  <CreditCard className="h-5 w-5 text-slate-600" />
                  <CardTitle id="sa-payments-heading">Recent Payments</CardTitle>
                </div>
              </CardHeader>
              <CardContent>
                {data.payments.length === 0 ? (
                  <p className="py-6 text-center text-sm text-slate-500">
                    No payment transactions recorded yet.
                  </p>
                ) : (
                  <div
                    tabIndex={0}
                    role="region"
                    aria-labelledby="sa-payments-heading"
                    className="overflow-x-auto"
                  >
                    <table className="w-full min-w-[460px] border-collapse text-left text-sm">
                      <thead>
                        <tr className="border-b border-slate-200 text-xs font-semibold uppercase tracking-wide text-slate-500">
                          <th className="py-2.5 pr-4">Unit</th>
                          <th className="py-2.5 pr-4">Order</th>
                          <th className="py-2.5 pr-4">Amount</th>
                          <th className="py-2.5">Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {data.payments.map((pay) => (
                          <tr key={pay.id}>
                            <th scope="row" className="py-2.5 pr-4 font-medium text-slate-900">
                              {pay.unit.name}
                            </th>
                            <td className="py-2.5 pr-4 font-mono text-xs text-slate-600">
                              {pay.razorpayOrderId}
                            </td>
                            <td className="py-2.5 pr-4 font-medium text-slate-800">
                              {formatInr(pay.amountInPaise)}
                            </td>
                            <td className="py-2.5">
                              <Badge
                                variant={
                                  pay.status === 'CAPTURED'
                                    ? 'success'
                                    : pay.status === 'FAILED'
                                      ? 'danger'
                                      : 'warning'
                                }
                              >
                                {pay.status}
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

            <Card>
              <CardHeader>
                <div className="flex items-center gap-2">
                  <Receipt className="h-5 w-5 text-slate-600" />
                  <CardTitle id="sa-invoices-heading">Recent Invoices</CardTitle>
                </div>
              </CardHeader>
              <CardContent>
                {data.invoices.length === 0 ? (
                  <p className="py-6 text-center text-sm text-slate-500">
                    No invoices generated yet.
                  </p>
                ) : (
                  <div
                    tabIndex={0}
                    role="region"
                    aria-labelledby="sa-invoices-heading"
                    className="overflow-x-auto"
                  >
                    <table className="w-full min-w-[460px] border-collapse text-left text-sm">
                      <thead>
                        <tr className="border-b border-slate-200 text-xs font-semibold uppercase tracking-wide text-slate-500">
                          <th className="py-2.5 pr-4">Invoice #</th>
                          <th className="py-2.5 pr-4">Unit</th>
                          <th className="py-2.5 pr-4">Total</th>
                          <th className="py-2.5">Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {data.invoices.map((inv) => (
                          <tr key={inv.id}>
                            <th scope="row" className="py-2.5 pr-4 font-mono text-xs text-slate-900">
                              {inv.invoiceNumber}
                            </th>
                            <td className="py-2.5 pr-4 text-slate-700">{inv.unit.name}</td>
                            <td className="py-2.5 pr-4 font-medium text-slate-800">
                              {formatInr(inv.totalInPaise)}
                            </td>
                            <td className="py-2.5">
                              <Badge
                                variant={
                                  inv.status === 'PAID'
                                    ? 'success'
                                    : inv.status === 'VOID'
                                      ? 'danger'
                                      : 'warning'
                                }
                              >
                                {inv.status}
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
        </>
      )}

      <dialog
        ref={editDialogRef}
        aria-labelledby="edit-plan-title"
        className="w-full max-w-lg rounded-xl border border-slate-200 bg-white p-0 shadow-2xl backdrop:bg-slate-900/50 backdrop:backdrop-blur-xs"
      >
        <div className="p-6">
          <div className="flex items-start justify-between gap-4">
            <div>
              <h1 id="edit-plan-title" className="text-lg font-semibold text-slate-900">
                Edit Plan {editingPlan ? `(${editingPlan.code})` : ''}
              </h1>
              <p className="mt-1 text-xs text-slate-500">
                Changes apply immediately to new checkouts and quota checks.
              </p>
            </div>
            <button
              type="button"
              onClick={() => editDialogRef.current?.close()}
              aria-label="Close edit plan dialog"
              className="rounded-md p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          <form
            className="mt-4 space-y-4"
            onSubmit={handleSubmit((values) => {
              if (!editingPlan) return;
              updatePlanMutation.mutate({ planId: editingPlan.id, payload: values });
            })}
            noValidate
          >
            <div>
              <label htmlFor="plan-name" className="mb-1 block text-xs font-medium text-slate-700">
                Plan Name
              </label>
              <Input
                id="plan-name"
                autoFocus
                aria-invalid={errors.name ? 'true' : 'false'}
                {...register('name')}
              />
              {errors.name && <p className="mt-1 text-xs text-rose-600">{errors.name.message}</p>}
            </div>

            <div>
              <label htmlFor="plan-desc" className="mb-1 block text-xs font-medium text-slate-700">
                Description
              </label>
              <Input id="plan-desc" {...register('description')} />
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="plan-paise"
                  className="mb-1 block text-xs font-medium text-slate-700"
                >
                  Price in Paise ({formatInr(Number.isFinite(Number(watchedPaise)) ? Number(watchedPaise) : 0)})
                </label>
                <Input
                  id="plan-paise"
                  type="number"
                  min={0}
                  aria-invalid={errors.priceInPaise ? 'true' : 'false'}
                  {...register('priceInPaise')}
                />
                {errors.priceInPaise && (
                  <p className="mt-1 text-xs text-rose-600">{errors.priceInPaise.message}</p>
                )}
              </div>
              <div>
                <label
                  htmlFor="plan-cycle"
                  className="mb-1 block text-xs font-medium text-slate-700"
                >
                  Billing Cycle (Days)
                </label>
                <Input
                  id="plan-cycle"
                  type="number"
                  min={1}
                  aria-invalid={errors.billingCycleDays ? 'true' : 'false'}
                  {...register('billingCycleDays')}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div>
                <label
                  htmlFor="plan-cadets"
                  className="mb-1 block text-xs font-medium text-slate-700"
                >
                  Max Cadets
                </label>
                <Input id="plan-cadets" type="number" min={1} {...register('maxCadets')} />
              </div>
              <div>
                <label htmlFor="plan-ops" className="mb-1 block text-xs font-medium text-slate-700">
                  Max Operators
                </label>
                <Input id="plan-ops" type="number" min={0} {...register('maxOperators')} />
              </div>
              <div>
                <label
                  htmlFor="plan-storage"
                  className="mb-1 block text-xs font-medium text-slate-700"
                >
                  Storage (MB)
                </label>
                <Input id="plan-storage" type="number" min={1} {...register('storageQuotaMb')} />
              </div>
            </div>

            <label className="flex items-center gap-2 text-sm text-slate-700">
              <input type="checkbox" className="h-4 w-4 accent-slate-900" {...register('isActive')} />
              <span>Active and selectable by Unit Admins</span>
            </label>

            <div className="flex justify-end gap-3 border-t border-slate-200 pt-4">
              <Button
                type="button"
                variant="outline"
                onClick={() => editDialogRef.current?.close()}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={isSubmitting || updatePlanMutation.isPending}>
                {updatePlanMutation.isPending ? 'Saving...' : 'Save Plan Changes'}
              </Button>
            </div>
          </form>
        </div>
      </dialog>
    </div>
  );
}
