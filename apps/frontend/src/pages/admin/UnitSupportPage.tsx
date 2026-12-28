import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { LifeBuoy, Send, X } from 'lucide-react';
import { apiRequest, ApiClientError } from '@/services/api';
import { useToast } from '@/contexts/ToastContext';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { Input } from '@/components/ui/input';
import { TableSkeleton } from '@/components/ui/skeleton';

type TicketPriority = 'LOW' | 'MEDIUM' | 'HIGH' | 'URGENT';
type TicketStatus = 'OPEN' | 'IN_PROGRESS' | 'RESOLVED' | 'CLOSED';

interface SupportTicketItem {
  id: string;
  subject: string;
  description: string;
  category: string;
  priority: TicketPriority;
  status: TicketStatus;
  createdAt: string;
  resolvedAt: string | null;
  createdBy: { fullName: string; email: string } | null;
  resolvedBy: { fullName: string } | null;
}

const ticketFormSchema = z.object({
  subject: z.string().trim().min(3, 'Enter a concise ticket subject (at least 3 characters).').max(160),
  category: z.enum(['GENERAL', 'BILLING', 'VERIFICATION', 'TECHNICAL', 'DATA_EXPORT']),
  priority: z.enum(['LOW', 'MEDIUM', 'HIGH', 'URGENT']),
  description: z
    .string()
    .trim()
    .min(10, 'Describe your issue or request in at least 10 characters.')
    .max(3000),
});

type TicketFormValues = z.infer<typeof ticketFormSchema>;

function priorityBadgeVariant(priority: TicketPriority) {
  if (priority === 'URGENT' || priority === 'HIGH') return 'danger';
  if (priority === 'MEDIUM') return 'warning';
  return 'neutral';
}

function statusBadgeVariant(status: TicketStatus) {
  if (status === 'RESOLVED' || status === 'CLOSED') return 'success';
  if (status === 'IN_PROGRESS') return 'warning';
  return 'neutral';
}

export function UnitSupportPage() {
  const queryClient = useQueryClient();
  const toast = useToast();
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(
    null,
  );

  const ticketsQuery = useQuery({
    queryKey: ['unit-support-tickets'],
    queryFn: () => apiRequest<SupportTicketItem[]>('/support/tickets'),
  });

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<TicketFormValues>({
    resolver: zodResolver(ticketFormSchema),
    mode: 'onBlur',
    defaultValues: {
      category: 'GENERAL',
      priority: 'MEDIUM',
    },
  });

  const createMutation = useMutation({
    mutationFn: (payload: TicketFormValues) =>
      apiRequest<SupportTicketItem>('/support/tickets', {
        method: 'POST',
        body: JSON.stringify(payload),
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['unit-support-tickets'] });
      reset({ subject: '', description: '', category: 'GENERAL', priority: 'MEDIUM' });
      const msg = 'Support ticket submitted. Our platform support team has received it.';
      setFeedback({ type: 'success', message: msg });
      toast.success(msg);
    },
    onError: (err) => {
      const msg = err instanceof ApiClientError ? err.message : 'Unable to submit support ticket.';
      setFeedback({ type: 'error', message: msg });
      toast.error(msg);
    },
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">Help &amp; Support</h1>
        <p className="mt-1 text-sm text-slate-600">
          Raise billing, verification, or technical support requests for your NCC unit.
        </p>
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

      <div className="grid gap-6 lg:grid-cols-12">
        <Card className="lg:col-span-5">
          <CardHeader>
            <div className="flex items-center gap-2">
              <LifeBuoy className="h-5 w-5 text-slate-600" />
              <CardTitle id="new-ticket-heading">Raise Support Ticket</CardTitle>
            </div>
            <CardDescription>
              Provide clear context so Super Admin support can resolve your request quickly.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form
              aria-labelledby="new-ticket-heading"
              onSubmit={handleSubmit((values) => createMutation.mutate(values))}
              className="space-y-4"
              noValidate
            >
              <div>
                <label
                  htmlFor="ticket-subject"
                  className="mb-1.5 block text-sm font-medium text-slate-700"
                >
                  Subject <span aria-hidden="true">*</span>
                </label>
                <Input
                  id="ticket-subject"
                  type="text"
                  required
                  aria-invalid={errors.subject ? 'true' : 'false'}
                  aria-describedby={errors.subject ? 'ticket-subject-error' : undefined}
                  {...register('subject')}
                />
                {errors.subject && (
                  <p id="ticket-subject-error" className="mt-1 text-xs text-rose-600">
                    {errors.subject.message}
                  </p>
                )}
              </div>

              <fieldset>
                <legend className="mb-1.5 text-sm font-medium text-slate-700">Category</legend>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                  {(
                    [
                      ['GENERAL', 'General'],
                      ['BILLING', 'Billing'],
                      ['VERIFICATION', 'Verification'],
                      ['TECHNICAL', 'Technical'],
                      ['DATA_EXPORT', 'Data Export'],
                    ] as const
                  ).map(([value, label]) => (
                    <label
                      key={value}
                      className="flex cursor-pointer items-center gap-2 rounded-md border border-slate-200 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 has-[:checked]:border-slate-900 has-[:checked]:bg-slate-900/5"
                    >
                      <input
                        type="radio"
                        value={value}
                        className="accent-slate-900"
                        {...register('category')}
                      />
                      <span>{label}</span>
                    </label>
                  ))}
                </div>
              </fieldset>

              <fieldset>
                <legend className="mb-1.5 text-sm font-medium text-slate-700">Priority</legend>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                  {(['LOW', 'MEDIUM', 'HIGH', 'URGENT'] as const).map((level) => (
                    <label
                      key={level}
                      className="flex cursor-pointer items-center gap-2 rounded-md border border-slate-200 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 has-[:checked]:border-slate-900 has-[:checked]:bg-slate-900/5"
                    >
                      <input
                        type="radio"
                        value={level}
                        className="accent-slate-900"
                        {...register('priority')}
                      />
                      <span>{level}</span>
                    </label>
                  ))}
                </div>
              </fieldset>

              <div>
                <label
                  htmlFor="ticket-description"
                  className="mb-1.5 block text-sm font-medium text-slate-700"
                >
                  Description <span aria-hidden="true">*</span>
                </label>
                <textarea
                  id="ticket-description"
                  rows={4}
                  required
                  aria-invalid={errors.description ? 'true' : 'false'}
                  aria-describedby={errors.description ? 'ticket-description-error' : undefined}
                  className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 shadow-xs focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900"
                  {...register('description')}
                />
                {errors.description && (
                  <p id="ticket-description-error" className="mt-1 text-xs text-rose-600">
                    {errors.description.message}
                  </p>
                )}
              </div>

              <Button
                type="submit"
                className="w-full"
                disabled={isSubmitting || createMutation.isPending}
              >
                <Send className="mr-2 h-4 w-4" />
                {createMutation.isPending ? 'Submitting...' : 'Submit Support Ticket'}
              </Button>
            </form>
          </CardContent>
        </Card>

        <Card className="lg:col-span-7">
          <CardHeader>
            <CardTitle id="unit-tickets-heading">Your Unit Tickets</CardTitle>
            <CardDescription>
              Live status updates for support requests raised by your unit administrators.
            </CardDescription>
          </CardHeader>
          <CardContent>
            {ticketsQuery.isLoading ? (
              <TableSkeleton rows={4} />
            ) : ticketsQuery.isError ? (
              <p className="py-8 text-center text-sm text-rose-600">
                Could not load your support tickets.
              </p>
            ) : !ticketsQuery.data || ticketsQuery.data.length === 0 ? (
              <EmptyState
                icon={LifeBuoy}
                title="No support tickets yet"
                description="Use the form on this page whenever your unit needs billing, verification, or technical help."
              />
            ) : (
              <div
                tabIndex={0}
                role="region"
                aria-labelledby="unit-tickets-heading"
                className="stacked-table-region overflow-x-auto"
              >
                <table className="stacked-table w-full min-w-[580px] border-collapse text-left text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 text-xs font-semibold uppercase tracking-wide text-slate-500">
                      <th className="py-3 pr-4">Subject</th>
                      <th className="py-3 pr-4">Category</th>
                      <th className="py-3 pr-4">Priority</th>
                      <th className="py-3 pr-4">Status</th>
                      <th className="py-3">Submitted</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {ticketsQuery.data.map((ticket) => (
                      <tr key={ticket.id} className="align-top hover:bg-slate-50/70">
                        <th scope="row" className="py-3 pr-4 font-medium text-slate-900">
                          <div>{ticket.subject}</div>
                          <p className="mt-1 line-clamp-2 text-xs font-normal text-slate-500">
                            {ticket.description}
                          </p>
                        </th>
                        <td data-label="Category" className="py-3 pr-4 text-xs font-medium text-slate-700">
                          {ticket.category}
                        </td>
                        <td data-label="Priority" className="py-3 pr-4">
                          <Badge variant={priorityBadgeVariant(ticket.priority)}>
                            {ticket.priority}
                          </Badge>
                        </td>
                        <td data-label="Status" className="py-3 pr-4">
                          <Badge variant={statusBadgeVariant(ticket.status)}>{ticket.status}</Badge>
                        </td>
                        <td data-label="Submitted" className="py-3 text-xs text-slate-600">
                          {new Date(ticket.createdAt).toLocaleDateString('en-IN')}
                          {ticket.resolvedAt && (
                            <div className="mt-0.5 text-[11px] text-emerald-700">
                              Resolved {new Date(ticket.resolvedAt).toLocaleDateString('en-IN')}
                            </div>
                          )}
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
    </div>
  );
}
