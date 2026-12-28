import { useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Bell, Pencil, Pin, Plus, Search, Trash2, X } from 'lucide-react';
import { useAuth } from '@/hooks/useAuth';
import { apiRequest, ApiClientError } from '@/services/api';
import { BatchItem, NoticeItem, NoticeStatus } from '@/types/operations';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { ExportButtons } from '@/components/ui/ExportButtons';
import { Input } from '@/components/ui/input';
import { TableSkeleton } from '@/components/ui/skeleton';

const noticeFormSchema = z.object({
  title: z.string().trim().min(2, 'Enter notice title.').max(160),
  category: z.string().trim().min(2, 'Enter category.').max(60),
  content: z.string().trim().min(5, 'Enter notice content.').max(4000),
  targetBatchId: z.string().optional(),
  status: z.enum(['DRAFT', 'SCHEDULED', 'PUBLISHED', 'ARCHIVED']),
  isPinned: z.boolean().default(false),
  isPublic: z.boolean().default(false),
});

type NoticeFormValues = z.infer<typeof noticeFormSchema>;

function noticeStatusVariant(status: NoticeStatus) {
  if (status === 'PUBLISHED') return 'success';
  if (status === 'DRAFT') return 'warning';
  return 'neutral';
}

export function NoticesPage() {
  const { user, hasPermission } = useAuth();
  const queryClient = useQueryClient();
  const isAdmin = user?.role === 'ADMIN';
  const canViewBatches = isAdmin || hasPermission('batches.view');

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [editingNotice, setEditingNotice] = useState<NoticeItem | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(
    null,
  );

  const dialogRef = useRef<HTMLDialogElement>(null);

  const queryParams = new URLSearchParams();
  if (search.trim()) queryParams.set('search', search.trim());
  if (statusFilter) queryParams.set('status', statusFilter);

  const noticesQuery = useQuery({
    queryKey: ['notices', search, statusFilter],
    queryFn: () => apiRequest<NoticeItem[]>(`/notices?${queryParams.toString()}`),
  });

  const batchesQuery = useQuery({
    queryKey: ['batches'],
    queryFn: () => apiRequest<BatchItem[]>('/batches'),
    enabled: canViewBatches,
  });

  const form = useForm<NoticeFormValues>({
    resolver: zodResolver(noticeFormSchema),
    mode: 'onBlur',
    reValidateMode: 'onChange',
    defaultValues: {
      category: 'General',
      status: 'PUBLISHED',
      isPinned: false,
      isPublic: false,
    },
  });

  const invalidateNotices = () => {
    void queryClient.invalidateQueries({ queryKey: ['notices'] });
    void queryClient.invalidateQueries({ queryKey: ['dashboard-unit'] });
    void queryClient.invalidateQueries({ queryKey: ['dashboard-operator'] });
  };

  const saveMutation = useMutation({
    mutationFn: ({ id, values }: { id?: string; values: NoticeFormValues }) =>
      apiRequest<NoticeItem>(id ? `/notices/${id}` : '/notices', {
        method: id ? 'PATCH' : 'POST',
        body: JSON.stringify({
          title: values.title,
          category: values.category,
          content: values.content,
          targetBatchId: values.targetBatchId || null,
          status: values.status,
          isPinned: values.isPinned,
          isPublic: values.isPublic,
        }),
      }),
    onSuccess: (saved) => {
      invalidateNotices();
      dialogRef.current?.close();
      setEditingNotice(null);
      setFeedback({ type: 'success', message: `Saved notice "${saved.title}".` });
    },
    onError: (err) => {
      setFeedback({
        type: 'error',
        message: err instanceof ApiClientError ? err.message : 'Unable to save notice.',
      });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => apiRequest(`/notices/${id}`, { method: 'DELETE' }),
    onSuccess: () => {
      invalidateNotices();
      setFeedback({ type: 'success', message: 'Notice archived.' });
    },
    onError: (err) => {
      setFeedback({
        type: 'error',
        message: err instanceof ApiClientError ? err.message : 'Unable to delete notice.',
      });
    },
  });

  const openCreate = () => {
    setFeedback(null);
    setEditingNotice(null);
    form.reset({
      title: '',
      category: 'Parade',
      content: '',
      targetBatchId: '',
      status: 'PUBLISHED',
      isPinned: false,
      isPublic: false,
    });
    dialogRef.current?.showModal();
  };

  const openEdit = (n: NoticeItem) => {
    setFeedback(null);
    setEditingNotice(n);
    form.reset({
      title: n.title,
      category: n.category,
      content: n.content,
      targetBatchId: n.targetBatch?.id ?? '',
      status: n.status,
      isPinned: n.isPinned,
      isPublic: n.isPublic,
    });
    dialogRef.current?.showModal();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-bold text-navy-950">Notices &amp; Circulars</h1>
          <p className="text-sm text-slate-600">
            Publish unit orders, parade timings, and batch announcements.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <ExportButtons
            disabled={(noticesQuery.data?.length ?? 0) === 0}
            getOptions={() => ({
              fileName: 'ncc-unit-notices',
              title: 'NCC Unit Notices & Circulars',
              unitName: user?.unitName,
              sections: [
                {
                  sheetName: 'Notices',
                  heading: 'Published & Draft Notices',
                  columns: [
                    'Title',
                    'Category',
                    'Target Batch',
                    'Status',
                    'Pinned',
                    'Visibility',
                    'Date',
                    'Content',
                  ],
                  rows: (noticesQuery.data ?? []).map((n) => [
                    n.title,
                    n.category,
                    n.targetBatch ? `${n.targetBatch.name} (${n.targetBatch.academicYear})` : 'All Cadets',
                    n.status,
                    n.isPinned ? 'Yes' : 'No',
                    n.isPublic ? 'Public Portal' : 'Unit Internal',
                    new Date(n.createdAt).toLocaleDateString(),
                    n.content,
                  ]),
                },
              ],
            })}
          />
          {isAdmin ? (
            <Button type="button" onClick={openCreate}>
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>Publish Notice</span>
            </Button>
          ) : null}
        </div>
      </div>

      {feedback ? (
        <div
          role="status"
          aria-live="polite"
          className={`rounded-md border p-3 text-sm ${
            feedback.type === 'success'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
              : 'border-red-200 bg-red-50 text-red-800'
          }`}
        >
          {feedback.message}
        </div>
      ) : null}

      <Card>
        <CardContent className="pt-5">
          <search>
            <form
              onSubmit={(e) => e.preventDefault()}
              className="grid grid-cols-1 gap-3 sm:grid-cols-3"
            >
              <div className="sm:col-span-2">
                <label htmlFor="notice-search" className="mb-1 block text-xs font-medium text-slate-600">
                  Search Notices
                </label>
                <div className="relative">
                  <Search
                    className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400"
                    aria-hidden="true"
                  />
                  <Input
                    id="notice-search"
                    type="search"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Title or text..."
                    className="pl-9"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="notice-status-filter" className="mb-1 block text-xs font-medium text-slate-600">
                  Status
                </label>
                <select
                  id="notice-status-filter"
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                  className="h-10 w-full rounded-md border border-slate-300 bg-white px-3 text-sm text-slate-900"
                >
                  <option value="">All Statuses</option>
                  <option value="PUBLISHED">Published</option>
                  <option value="DRAFT">Draft</option>
                  <option value="ARCHIVED">Archived</option>
                </select>
              </div>
            </form>
          </search>
        </CardContent>
      </Card>

      {noticesQuery.isLoading ? (
        <Card>
          <CardContent className="p-6">
            <TableSkeleton rows={3} />
          </CardContent>
        </Card>
      ) : noticesQuery.isError ? (
        <p className="text-sm text-red-700">Failed to load notices.</p>
      ) : (noticesQuery.data?.length ?? 0) === 0 ? (
        <EmptyState
          icon={Bell}
          title="No notices posted yet"
          description="Publish unit circulars, parade orders, or public portal announcements."
          action={
            isAdmin ? (
              <Button type="button" onClick={openCreate}>
                <Plus className="h-4 w-4" aria-hidden="true" />
                <span>Publish First Notice</span>
              </Button>
            ) : undefined
          }
        />
      ) : (
        <div className="space-y-4">
          {noticesQuery.data?.map((n) => (
            <Card key={n.id}>
              <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                <div>
                  <CardTitle className="flex flex-wrap items-center gap-2 text-base">
                    <Bell className="h-4 w-4 text-navy-800" aria-hidden="true" />
                    <span>{n.title}</span>
                    {n.isPinned ? (
                      <Badge variant="warning">
                        <Pin className="h-3 w-3" aria-hidden="true" />
                        <span>Pinned</span>
                      </Badge>
                    ) : null}
                  </CardTitle>
                  <CardDescription>
                    {n.category} · {n.targetBatch ? n.targetBatch.name : 'All Unit Batches'} ·{' '}
                    {new Date(n.createdAt).toLocaleDateString()}
                  </CardDescription>
                </div>

                <div className="flex items-center gap-2">
                  <Badge variant={noticeStatusVariant(n.status)}>{n.status}</Badge>
                  {isAdmin ? (
                    <>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => openEdit(n)}
                      >
                        <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Edit</span>
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => deleteMutation.mutate(n.id)}
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Delete</span>
                      </Button>
                    </>
                  ) : null}
                </div>
              </CardHeader>
              <CardContent>
                <p className="whitespace-pre-line text-sm text-slate-700">{n.content}</p>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <dialog
        ref={dialogRef}
        aria-labelledby="notice-dialog-title"
        className="w-full max-w-lg rounded-lg border border-slate-200 bg-white p-0 shadow-xl backdrop:bg-slate-900/50"
      >
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
          <h1 id="notice-dialog-title" className="text-base font-semibold text-navy-950">
            {editingNotice ? `Edit Notice — ${editingNotice.title}` : 'Publish Unit Notice'}
          </h1>
          <button
            type="button"
            onClick={() => dialogRef.current?.close()}
            className="rounded p-1 text-slate-500 hover:bg-slate-100"
            aria-label="Close notice dialog"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <form
          method="POST"
          onSubmit={form.handleSubmit((values) =>
            saveMutation.mutate({ id: editingNotice?.id, values }),
          )}
          noValidate
          className="space-y-4 p-5"
        >
          <div>
            <label htmlFor="notice-title" className="mb-1 block text-sm font-medium text-slate-800">
              Title <span aria-hidden="true">*</span>
            </label>
            <Input id="notice-title" autoFocus required {...form.register('title')} />
            {form.formState.errors.title ? (
              <p className="mt-1 text-xs text-red-700">{form.formState.errors.title.message}</p>
            ) : null}
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label htmlFor="notice-cat" className="mb-1 block text-sm font-medium text-slate-800">
                Category <span aria-hidden="true">*</span>
              </label>
              <Input id="notice-cat" required {...form.register('category')} />
            </div>

            <div>
              <label htmlFor="notice-batch" className="mb-1 block text-sm font-medium text-slate-800">
                Target Batch
              </label>
              <select
                id="notice-batch"
                className="h-10 w-full rounded-md border border-slate-300 bg-white px-2.5 text-sm text-slate-900"
                {...form.register('targetBatchId')}
              >
                <option value="">All Batches</option>
                {(batchesQuery.data ?? []).map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="notice-status" className="mb-1 block text-sm font-medium text-slate-800">
                Status
              </label>
              <select
                id="notice-status"
                className="h-10 w-full rounded-md border border-slate-300 bg-white px-2.5 text-sm text-slate-900"
                {...form.register('status')}
              >
                <option value="PUBLISHED">Published</option>
                <option value="DRAFT">Draft</option>
                <option value="ARCHIVED">Archived</option>
              </select>
            </div>
          </div>

          <div>
            <label htmlFor="notice-content" className="mb-1 block text-sm font-medium text-slate-800">
              Content <span aria-hidden="true">*</span>
            </label>
            <textarea
              id="notice-content"
              rows={4}
              required
              className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
              {...form.register('content')}
            />
            {form.formState.errors.content ? (
              <p className="mt-1 text-xs text-red-700">{form.formState.errors.content.message}</p>
            ) : null}
          </div>

          <div className="flex flex-wrap gap-4">
            <label className="flex items-center gap-2 text-sm text-slate-800">
              <input type="checkbox" className="h-4 w-4 accent-navy-800" {...form.register('isPinned')} />
              <span>Pin to top</span>
            </label>
            <label className="flex items-center gap-2 text-sm text-slate-800">
              <input type="checkbox" className="h-4 w-4 accent-navy-800" {...form.register('isPublic')} />
              <span>Show on public portal</span>
            </label>
          </div>

          <div className="flex justify-end gap-2 border-t border-slate-100 pt-4">
            <Button type="button" variant="outline" onClick={() => dialogRef.current?.close()}>
              Cancel
            </Button>
            <Button type="submit" disabled={saveMutation.isPending}>
              {editingNotice ? 'Save Changes' : 'Publish Notice'}
            </Button>
          </div>
        </form>
      </dialog>
    </div>
  );
}
