import { useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  CheckCircle2,
  CreditCard,
  Download,
  HardDrive,
  Receipt,
  ShieldCheck,
  Sparkles,
  Users,
  X,
} from 'lucide-react';
import { apiRequest, ApiClientError, getApiBaseUrl } from '@/services/api';
import { useAuth } from '@/hooks/useAuth';
import { useToast } from '@/contexts/ToastContext';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { ExportButtons } from '@/components/ui/ExportButtons';
import { TableSkeleton } from '@/components/ui/skeleton';

interface SubscriptionPlanItem {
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
}

interface InvoiceItem {
  id: string;
  invoiceNumber: string;
  amountInPaise: number;
  taxInPaise: number;
  totalInPaise: number;
  status: 'DRAFT' | 'ISSUED' | 'PAID' | 'VOID';
  issuedAt: string;
  paidAt: string | null;
}

interface PaymentItem {
  id: string;
  razorpayOrderId: string;
  razorpayPaymentId: string | null;
  amountInPaise: number;
  currency: string;
  status: 'CREATED' | 'AUTHORIZED' | 'CAPTURED' | 'FAILED' | 'REFUNDED';
  paidAt: string | null;
  createdAt: string;
}

interface UnitBillingOverviewResponse {
  subscription: {
    id: string;
    status: 'TRIAL' | 'ACTIVE' | 'PAST_DUE' | 'CANCELLED' | 'EXPIRED';
    trialEndsAt: string | null;
    currentPeriodStart: string;
    currentPeriodEnd: string;
    plan: SubscriptionPlanItem;
  } | null;
  usage: {
    activeCadets: number;
    activeOperators: number;
    storageUsedBytes: number;
    storageUsedMb: number;
  };
  plans: SubscriptionPlanItem[];
  invoices: InvoiceItem[];
  payments: PaymentItem[];
  gatewayMode: 'razorpay' | 'sandbox';
}

interface CheckoutResponse {
  activatedImmediately: boolean;
  mode: 'free' | 'sandbox' | 'razorpay';
  invoice: InvoiceItem;
  order: {
    orderId: string;
    amountInPaise: number;
    currency: string;
    keyId: string;
    targetPlanId: string;
    planName: string;
  } | null;
}

interface RazorpayWindow extends Window {
  Razorpay?: new (options: {
    key: string;
    amount: number;
    currency: string;
    name: string;
    description: string;
    order_id: string;
    handler: (response: {
      razorpay_order_id: string;
      razorpay_payment_id: string;
      razorpay_signature: string;
    }) => void;
    theme?: { color: string };
  }) => { open: () => void };
}

function loadRazorpayCheckoutScript(): Promise<boolean> {
  if ((window as RazorpayWindow).Razorpay) return Promise.resolve(true);
  return new Promise((resolve) => {
    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.async = true;
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
}

function formatInr(paise: number): string {
  const rupees = paise / 100;
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: paise % 100 === 0 ? 0 : 2,
  }).format(rupees);
}

function subscriptionBadgeVariant(status?: string) {
  if (status === 'ACTIVE') return 'success';
  if (status === 'TRIAL') return 'warning';
  if (status === 'PAST_DUE' || status === 'CANCELLED' || status === 'EXPIRED') return 'danger';
  return 'neutral';
}

function invoiceBadgeVariant(status: InvoiceItem['status']) {
  if (status === 'PAID') return 'success';
  if (status === 'ISSUED') return 'warning';
  if (status === 'VOID') return 'danger';
  return 'neutral';
}

function UsageBar({
  label,
  current,
  limit,
  unitSuffix = '',
  icon: Icon,
}: {
  label: string;
  current: number;
  limit: number;
  unitSuffix?: string;
  icon: React.ComponentType<{ className?: string }>;
}) {
  const pct = limit > 0 ? Math.min(100, Math.round((current / limit) * 100)) : 0;
  const nearLimit = pct >= 85;

  return (
    <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-4">
      <div className="flex items-center justify-between gap-2 text-sm">
        <span className="flex items-center gap-2 font-medium text-slate-700">
          <Icon className="h-4 w-4 text-slate-500" />
          {label}
        </span>
        <span className="font-semibold text-slate-900">
          {current}
          {unitSuffix} / {limit}
          {unitSuffix}
        </span>
      </div>
      <div className="mt-2.5 h-2 w-full overflow-hidden rounded-full bg-slate-200">
        <div
          className={`h-full rounded-full transition-all ${
            nearLimit ? 'bg-amber-600' : 'bg-slate-900'
          }`}
          style={{ width: `${pct}%` }}
        />
      </div>
      <p className="mt-1.5 text-xs text-slate-500">{pct}% of plan quota used</p>
    </div>
  );
}

export function BillingPage() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const toast = useToast();
  const checkoutDialogRef = useRef<HTMLDialogElement>(null);

  const [pendingOrder, setPendingOrder] = useState<CheckoutResponse | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(
    null,
  );

  const overviewQuery = useQuery({
    queryKey: ['unit-billing-overview'],
    queryFn: () => apiRequest<UnitBillingOverviewResponse>('/billing/overview'),
  });

  const checkoutMutation = useMutation({
    mutationFn: (planId: string) =>
      apiRequest<CheckoutResponse>('/billing/checkout', {
        method: 'POST',
        body: JSON.stringify({ planId }),
      }),
    onSuccess: (data) => {
      void queryClient.invalidateQueries({ queryKey: ['unit-billing-overview'] });
      if (data.activatedImmediately) {
        const msg = `Plan updated cleanly and invoice ${data.invoice.invoiceNumber} recorded.`;
        setFeedback({ type: 'success', message: msg });
        toast.success(msg);
        return;
      }
      setPendingOrder(data);
      checkoutDialogRef.current?.showModal();
    },
    onError: (err) => {
      const msg = err instanceof ApiClientError ? err.message : 'Unable to initiate checkout.';
      setFeedback({ type: 'error', message: msg });
      toast.error(msg);
    },
  });

  const verifyMutation = useMutation({
    mutationFn: (payload: {
      razorpayOrderId: string;
      razorpayPaymentId: string;
      razorpaySignature: string;
    }) =>
      apiRequest('/billing/verify-payment', {
        method: 'POST',
        body: JSON.stringify(payload),
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['unit-billing-overview'] });
      checkoutDialogRef.current?.close();
      setPendingOrder(null);
      const msg = 'Payment verified and subscription activated for your unit.';
      setFeedback({ type: 'success', message: msg });
      toast.success(msg);
    },
    onError: (err) => {
      const msg = err instanceof ApiClientError ? err.message : 'Payment verification failed.';
      setFeedback({ type: 'error', message: msg });
      toast.error(msg);
    },
  });

  const data = overviewQuery.data;
  const activePlan = data?.subscription?.plan;

  const handleConfirmSandboxPayment = () => {
    if (!pendingOrder?.order) return;
    verifyMutation.mutate({
      razorpayOrderId: pendingOrder.order.orderId,
      razorpayPaymentId: `pay_sandbox_${Date.now()}`,
      razorpaySignature: 'sandbox_verified',
    });
  };

  const handleLaunchRazorpayCheckout = async () => {
    if (!pendingOrder?.order) return;
    const loaded = await loadRazorpayCheckoutScript();
    const RazorpayCtor = (window as RazorpayWindow).Razorpay;
    if (!loaded || !RazorpayCtor) {
      setFeedback({
        type: 'error',
        message: 'Unable to load Razorpay Checkout script. Please check your network connection.',
      });
      return;
    }

    checkoutDialogRef.current?.close();
    const instance = new RazorpayCtor({
      key: pendingOrder.order.keyId,
      amount: pendingOrder.order.amountInPaise,
      currency: pendingOrder.order.currency,
      name: 'NCC Management SaaS',
      description: `${pendingOrder.order.planName} (${pendingOrder.invoice.invoiceNumber})`,
      order_id: pendingOrder.order.orderId,
      theme: { color: '#0f172a' },
      handler: (response) => {
        verifyMutation.mutate({
          razorpayOrderId: response.razorpay_order_id,
          razorpayPaymentId: response.razorpay_payment_id,
          razorpaySignature: response.razorpay_signature,
        });
      },
    });
    instance.open();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Subscription &amp; Billing
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Track plan quotas, upgrade your NCC unit subscription, and download GST invoices.
          </p>
        </div>
        {data && (
          <Badge variant={data.gatewayMode === 'razorpay' ? 'success' : 'neutral'}>
            Gateway: {data.gatewayMode === 'razorpay' ? 'Razorpay Live/Test' : 'Dev Sandbox Mode'}
          </Badge>
        )}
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

      {overviewQuery.isLoading ? (
        <Card>
          <CardContent className="p-6">
            <TableSkeleton rows={4} />
          </CardContent>
        </Card>
      ) : overviewQuery.isError || !data ? (
        <Card>
          <CardContent className="py-10 text-center text-sm text-rose-600">
            Failed to load billing overview. Please refresh and try again.
          </CardContent>
        </Card>
      ) : (
        <>
          <Card>
            <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <div className="flex items-center gap-2.5">
                  <CardTitle>{activePlan ? activePlan.name : 'No Active Plan'}</CardTitle>
                  <Badge variant={subscriptionBadgeVariant(data.subscription?.status)}>
                    {data.subscription?.status ?? 'UNASSIGNED'}
                  </Badge>
                </div>
                <CardDescription className="mt-1">
                  {data.subscription
                    ? `Current cycle ends ${new Date(data.subscription.currentPeriodEnd).toLocaleDateString('en-IN')}`
                    : 'Choose a plan below to activate your subscription.'}
                </CardDescription>
              </div>
              {activePlan && (
                <div className="text-left sm:text-right">
                  <p className="text-2xl font-bold text-slate-900">
                    {formatInr(activePlan.priceInPaise)}
                  </p>
                  <p className="text-xs text-slate-500">
                    per {activePlan.billingCycleDays} days (excl. 18% GST)
                  </p>
                </div>
              )}
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                <UsageBar
                  label="Active Cadets"
                  current={data.usage.activeCadets}
                  limit={activePlan?.maxCadets ?? 0}
                  icon={Users}
                />
                <UsageBar
                  label="Operators"
                  current={data.usage.activeOperators}
                  limit={activePlan?.maxOperators ?? 0}
                  icon={ShieldCheck}
                />
                <UsageBar
                  label="Storage Quota"
                  current={data.usage.storageUsedMb}
                  limit={activePlan?.storageQuotaMb ?? 0}
                  unitSuffix=" MB"
                  icon={HardDrive}
                />
              </div>
            </CardContent>
          </Card>

          <section aria-labelledby="plans-heading" className="space-y-4">
            <div>
              <h2 id="plans-heading" className="text-lg font-semibold text-slate-900">
                Available Plans
              </h2>
              <p className="text-sm text-slate-600">
                Select a tier matching your unit strength and storage needs.
              </p>
            </div>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
              {data.plans.map((plan) => {
                const isCurrent = activePlan?.id === plan.id;
                return (
                  <Card
                    key={plan.id}
                    className={
                      isCurrent ? 'border-slate-900 ring-1 ring-slate-900' : 'border-slate-200'
                    }
                  >
                    <CardHeader>
                      <div className="flex items-center justify-between gap-2">
                        <CardTitle className="text-base">{plan.name}</CardTitle>
                        {isCurrent && <Badge variant="success">Current</Badge>}
                      </div>
                      <CardDescription>{plan.description || plan.code}</CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-4">
                      <div>
                        <span className="text-2xl font-bold text-slate-900">
                          {plan.priceInPaise === 0 ? 'Free' : formatInr(plan.priceInPaise)}
                        </span>
                        {plan.priceInPaise > 0 && (
                          <span className="text-xs text-slate-500">
                            {' '}
                            / {plan.billingCycleDays} days
                          </span>
                        )}
                      </div>
                      <ul className="space-y-1.5 text-sm text-slate-600">
                        <li className="flex items-center gap-2">
                          <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                          Up to {plan.maxCadets} active cadets
                        </li>
                        <li className="flex items-center gap-2">
                          <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                          Up to {plan.maxOperators} operators
                        </li>
                        <li className="flex items-center gap-2">
                          <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                          {plan.storageQuotaMb} MB cloud storage
                        </li>
                      </ul>
                      <Button
                        type="button"
                        variant={isCurrent ? 'outline' : 'default'}
                        className="w-full"
                        disabled={checkoutMutation.isPending}
                        onClick={() => checkoutMutation.mutate(plan.id)}
                      >
                        <Sparkles className="mr-2 h-4 w-4" />
                        {isCurrent ? 'Renew Current Plan' : `Select ${plan.name}`}
                      </Button>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          </section>

          <Card>
            <CardHeader className="flex flex-row flex-wrap items-start justify-between gap-3">
              <div>
                <div className="flex items-center gap-2">
                  <Receipt className="h-5 w-5 text-slate-600" />
                  <CardTitle id="invoices-heading">Invoices &amp; Tax Receipts</CardTitle>
                </div>
                <CardDescription>
                  Download GST-ready PDF invoices generated for your unit subscription payments.
                </CardDescription>
              </div>
              <ExportButtons
                disabled={data.invoices.length === 0 && data.payments.length === 0}
                pdfLabel="Statement PDF"
                excelLabel="Statement Excel"
                getOptions={() => ({
                  fileName: 'ncc-billing-statement',
                  title: 'NCC Unit Billing & Invoices Statement',
                  unitName: user?.unitName,
                  sections: [
                    {
                      sheetName: 'Invoices',
                      heading: 'Invoices & Tax Receipts',
                      columns: ['Invoice #', 'Status', 'Base (INR)', 'GST 18% (INR)', 'Total (INR)', 'Issued Date'],
                      rows: data.invoices.map((inv) => [
                        inv.invoiceNumber,
                        inv.status,
                        (inv.amountInPaise / 100).toFixed(2),
                        (inv.taxInPaise / 100).toFixed(2),
                        (inv.totalInPaise / 100).toFixed(2),
                        new Date(inv.issuedAt).toLocaleDateString('en-IN'),
                      ]),
                    },
                    {
                      sheetName: 'Payments',
                      heading: 'Payment Attempts',
                      columns: ['Order ID', 'Payment ID', 'Amount (INR)', 'Status', 'Date'],
                      rows: data.payments.map((pay) => [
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
            </CardHeader>
            <CardContent>
              {data.invoices.length === 0 ? (
                <p className="py-6 text-center text-sm text-slate-500">
                  No invoices have been issued for this unit yet.
                </p>
              ) : (
                <div
                  tabIndex={0}
                  role="region"
                  aria-labelledby="invoices-heading"
                  className="stacked-table-region overflow-x-auto"
                >
                  <table className="stacked-table w-full min-w-[640px] border-collapse text-left text-sm">
                    <thead>
                      <tr className="border-b border-slate-200 text-xs font-semibold uppercase tracking-wide text-slate-500">
                        <th className="py-3 pr-4">Invoice #</th>
                        <th className="py-3 pr-4">Status</th>
                        <th className="py-3 pr-4">Base</th>
                        <th className="py-3 pr-4">GST (18%)</th>
                        <th className="py-3 pr-4">Total</th>
                        <th className="py-3 pr-4">Issued</th>
                        <th className="py-3 text-right">PDF</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {data.invoices.map((inv) => (
                        <tr key={inv.id} className="hover:bg-slate-50/70">
                          <th scope="row" className="py-3 pr-4 font-medium text-slate-900">
                            {inv.invoiceNumber}
                          </th>
                          <td data-label="Status" className="py-3 pr-4">
                            <Badge variant={invoiceBadgeVariant(inv.status)}>{inv.status}</Badge>
                          </td>
                          <td data-label="Base" className="py-3 pr-4 text-slate-700">{formatInr(inv.amountInPaise)}</td>
                          <td data-label="GST (18%)" className="py-3 pr-4 text-slate-700">{formatInr(inv.taxInPaise)}</td>
                          <td data-label="Total" className="py-3 pr-4 font-semibold text-slate-900">
                            {formatInr(inv.totalInPaise)}
                          </td>
                          <td data-label="Issued" className="py-3 pr-4 text-slate-600">
                            {new Date(inv.issuedAt).toLocaleDateString('en-IN')}
                          </td>
                          <td data-label="PDF" className="py-3 text-right">
                            <a
                              href={`${getApiBaseUrl()}/billing/invoices/${inv.id}/download`}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                            >
                              <Download className="h-3.5 w-3.5" />
                              Download PDF
                            </a>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </CardContent>
          </Card>

          {data.payments.length > 0 && (
            <Card>
              <CardHeader>
                <div className="flex items-center gap-2">
                  <CreditCard className="h-5 w-5 text-slate-600" />
                  <CardTitle id="payments-heading">Payment Attempts</CardTitle>
                </div>
              </CardHeader>
              <CardContent>
                <div
                  tabIndex={0}
                  role="region"
                  aria-labelledby="payments-heading"
                  className="stacked-table-region overflow-x-auto"
                >
                  <table className="stacked-table w-full min-w-[540px] border-collapse text-left text-sm">
                    <thead>
                      <tr className="border-b border-slate-200 text-xs font-semibold uppercase tracking-wide text-slate-500">
                        <th className="py-2.5 pr-4">Order ID</th>
                        <th className="py-2.5 pr-4">Payment ID</th>
                        <th className="py-2.5 pr-4">Amount</th>
                        <th className="py-2.5 pr-4">Status</th>
                        <th className="py-2.5">Date</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {data.payments.map((pay) => (
                        <tr key={pay.id}>
                          <th scope="row" className="py-2.5 pr-4 font-mono text-xs text-slate-800">
                            {pay.razorpayOrderId}
                          </th>
                          <td data-label="Payment ID" className="py-2.5 pr-4 font-mono text-xs text-slate-600">
                            {pay.razorpayPaymentId || '—'}
                          </td>
                          <td data-label="Amount" className="py-2.5 pr-4 font-medium text-slate-900">
                            {formatInr(pay.amountInPaise)}
                          </td>
                          <td data-label="Status" className="py-2.5 pr-4">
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
                          <td data-label="Date" className="py-2.5 text-slate-600">
                            {new Date(pay.paidAt || pay.createdAt).toLocaleDateString('en-IN')}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </CardContent>
            </Card>
          )}
        </>
      )}

      <dialog
        ref={checkoutDialogRef}
        aria-labelledby="checkout-dialog-title"
        className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-0 shadow-2xl backdrop:bg-slate-900/50 backdrop:backdrop-blur-xs"
      >
        <div className="p-6">
          <div className="flex items-start justify-between gap-4">
            <div>
              <h1 id="checkout-dialog-title" className="text-lg font-semibold text-slate-900">
                Complete Plan Checkout
              </h1>
              <p className="mt-1 text-sm text-slate-600">
                {pendingOrder?.mode === 'sandbox'
                  ? 'Razorpay keys are not configured in this environment. You can complete this order in Dev Sandbox Mode.'
                  : 'Verify your Razorpay order payment below.'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => checkoutDialogRef.current?.close()}
              aria-label="Close checkout dialog"
              className="rounded-md p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          {pendingOrder?.order && (
            <dl className="mt-4 space-y-2 rounded-lg border border-slate-200 bg-slate-50 p-4 text-sm">
              <div className="flex justify-between">
                <dt className="text-slate-600">Plan</dt>
                <dd className="font-medium text-slate-900">{pendingOrder.order.planName}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-slate-600">Invoice</dt>
                <dd className="font-mono text-xs text-slate-800">
                  {pendingOrder.invoice.invoiceNumber}
                </dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-slate-600">Order ID</dt>
                <dd className="font-mono text-xs text-slate-800">{pendingOrder.order.orderId}</dd>
              </div>
              <div className="flex justify-between border-t border-slate-200 pt-2">
                <dt className="font-medium text-slate-700">Payable Total (incl. 18% GST)</dt>
                <dd className="font-bold text-slate-900">
                  {formatInr(pendingOrder.order.amountInPaise)}
                </dd>
              </div>
            </dl>
          )}

          <div className="mt-6 flex justify-end gap-3">
            <Button
              type="button"
              variant="outline"
              autoFocus
              onClick={() => checkoutDialogRef.current?.close()}
            >
              Cancel
            </Button>
            {pendingOrder?.mode === 'sandbox' && (
              <Button
                type="button"
                disabled={verifyMutation.isPending}
                onClick={handleConfirmSandboxPayment}
              >
                {verifyMutation.isPending ? 'Verifying...' : 'Confirm Sandbox Payment'}
              </Button>
            )}
            {pendingOrder?.mode === 'razorpay' && (
              <Button
                type="button"
                disabled={verifyMutation.isPending}
                onClick={() => void handleLaunchRazorpayCheckout()}
              >
                {verifyMutation.isPending ? 'Verifying...' : 'Pay via Razorpay'}
              </Button>
            )}
          </div>
        </div>
      </dialog>
    </div>
  );
}
