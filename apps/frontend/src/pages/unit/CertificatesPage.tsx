import { useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Award, Pencil, Plus, Search, Trash2, X } from 'lucide-react';
import { useAuth } from '@/hooks/useAuth';
import { apiRequest, ApiClientError } from '@/services/api';
import {
  CadetListResponse,
  CertificateCategory,
  CertificateItem,
  CertificateResult,
} from '@/types/operations';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { ExportButtons } from '@/components/ui/ExportButtons';
import { Input } from '@/components/ui/input';
import { TableSkeleton } from '@/components/ui/skeleton';

const certificateFormSchema = z
  .object({
    cadetId: z.string().min(1, 'Select a cadet.'),
    categoryOption: z.string().min(1, 'Select a category.'),
    customCategory: z.string().trim().max(80).optional(),
    examName: z.string().trim().min(2, 'Enter exam name.').max(140),
    examDate: z.string().optional(),
    certificateNumber: z.string().trim().max(80).optional(),
    result: z.enum(['PASSED', 'FAILED', 'PENDING', 'APPEARED']),
    issueDate: z.string().optional(),
    remarks: z.string().trim().max(500).optional(),
  })
  .superRefine((data, ctx) => {
    if (data.categoryOption === 'OTHER' && (!data.customCategory || data.customCategory.trim().length < 2)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['customCategory'],
        message: 'Enter a custom category name (at least 2 characters).',
      });
    }
  });

type CertificateFormValues = z.infer<typeof certificateFormSchema>;

const BUILTIN_CATEGORIES: Array<{ value: CertificateCategory; label: string }> = [
  { value: 'A_CERTIFICATE', label: 'A Certificate' },
  { value: 'B_CERTIFICATE', label: 'B Certificate' },
  { value: 'C_CERTIFICATE', label: 'C Certificate' },
];

function resultVariant(result: CertificateResult) {
  if (result === 'PASSED') return 'success';
  if (result === 'FAILED') return 'danger';
  if (result === 'APPEARED') return 'default';
  return 'warning';
}

function categoryLabel(category: CertificateCategory, customCategory?: string | null) {
  if (category === 'A_CERTIFICATE') return 'A Certificate';
  if (category === 'B_CERTIFICATE') return 'B Certificate';
  if (category === 'C_CERTIFICATE') return 'C Certificate';
  return customCategory?.trim() ? customCategory.trim() : 'Other';
}

export function CertificatesPage() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const isAdmin = user?.role === 'ADMIN';

  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [resultFilter, setResultFilter] = useState('');
  const [editingCert, setEditingCert] = useState<CertificateItem | null>(null);
  const [newCategoryName, setNewCategoryName] = useState('');
  const [categoryActionError, setCategoryActionError] = useState<string | null>(null);
  const [dialogError, setDialogError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(
    null,
  );

  const dialogRef = useRef<HTMLDialogElement>(null);

  const queryParams = new URLSearchParams();
  if (search.trim()) queryParams.set('search', search.trim());
  if (categoryFilter.startsWith('CUSTOM:')) {
    queryParams.set('category', 'OTHER');
    queryParams.set('customCategory', categoryFilter.slice(7));
  } else if (categoryFilter) {
    queryParams.set('category', categoryFilter);
  }
  if (resultFilter) queryParams.set('result', resultFilter);

  const certsQuery = useQuery({
    queryKey: ['certificates', search, categoryFilter, resultFilter],
    queryFn: () => apiRequest<CertificateItem[]>(`/certificates?${queryParams.toString()}`),
  });

  const categoriesQuery = useQuery({
    queryKey: ['certificate-categories'],
    queryFn: () => apiRequest<string[]>('/certificates/categories'),
  });

  const cadetsQuery = useQuery({
    queryKey: ['cadets-for-certificates'],
    queryFn: () => apiRequest<CadetListResponse>('/cadets?pageSize=100'),
    enabled: isAdmin,
  });

  const form = useForm<CertificateFormValues>({
    resolver: zodResolver(certificateFormSchema),
    mode: 'onBlur',
    reValidateMode: 'onChange',
    defaultValues: {
      cadetId: '',
      categoryOption: 'C_CERTIFICATE',
      customCategory: '',
      examName: '',
      examDate: '',
      certificateNumber: '',
      result: 'PENDING',
      issueDate: '',
      remarks: '',
    },
  });

  const selectedCategoryOption = form.watch('categoryOption');
  const customCategoryOptions = categoriesQuery.data ?? [];

  const invalidateCerts = () => {
    void queryClient.invalidateQueries({ queryKey: ['certificates'] });
    void queryClient.invalidateQueries({ queryKey: ['dashboard-unit'] });
  };

  const addCategoryMutation = useMutation({
    mutationFn: (name: string) =>
      apiRequest<string[]>('/certificates/categories', {
        method: 'POST',
        body: JSON.stringify({ name }),
      }),
    onSuccess: (updatedList, addedName) => {
      queryClient.setQueryData(['certificate-categories'], updatedList);
      const matched =
        updatedList.find((c) => c.toLowerCase() === addedName.trim().toLowerCase()) ??
        addedName.trim();
      form.setValue('categoryOption', `CUSTOM:${matched}`, { shouldValidate: true });
      form.setValue('customCategory', '');
      setNewCategoryName('');
      setCategoryActionError(null);
    },
    onError: (err) => {
      setCategoryActionError(
        err instanceof ApiClientError ? err.message : 'Unable to add category option.',
      );
    },
  });

  const removeCategoryMutation = useMutation({
    mutationFn: (name: string) =>
      apiRequest<string[]>('/certificates/categories', {
        method: 'DELETE',
        body: JSON.stringify({ name }),
      }),
    onSuccess: (updatedList, removedName) => {
      queryClient.setQueryData(['certificate-categories'], updatedList);
      if (selectedCategoryOption === `CUSTOM:${removedName}`) {
        form.setValue('categoryOption', '', { shouldValidate: true });
      }
      if (categoryFilter === `CUSTOM:${removedName}`) {
        setCategoryFilter('');
      }
      setCategoryActionError(null);
    },
    onError: (err) => {
      setCategoryActionError(
        err instanceof ApiClientError ? err.message : 'Unable to remove category option.',
      );
    },
  });

  const saveMutation = useMutation({
    mutationFn: ({ id, values }: { id?: string; values: CertificateFormValues }) => {
      const isCustomPreset = values.categoryOption.startsWith('CUSTOM:');
      const resolvedCategory: CertificateCategory = isCustomPreset
        ? 'OTHER'
        : (values.categoryOption as CertificateCategory);
      const resolvedCustomCategory = isCustomPreset
        ? values.categoryOption.slice(7)
        : resolvedCategory === 'OTHER'
          ? values.customCategory?.trim() || undefined
          : undefined;

      const bodyPayload = id
        ? {
            category: resolvedCategory,
            customCategory: resolvedCustomCategory ?? null,
            examName: values.examName,
            examDate: values.examDate || null,
            certificateNumber: values.certificateNumber || null,
            result: values.result,
            issueDate: values.issueDate || null,
            remarks: values.remarks || null,
          }
        : {
            cadetId: values.cadetId,
            category: resolvedCategory,
            ...(resolvedCustomCategory ? { customCategory: resolvedCustomCategory } : {}),
            examName: values.examName,
            ...(values.examDate ? { examDate: values.examDate } : {}),
            ...(values.certificateNumber ? { certificateNumber: values.certificateNumber } : {}),
            result: values.result,
            ...(values.issueDate ? { issueDate: values.issueDate } : {}),
            ...(values.remarks ? { remarks: values.remarks } : {}),
          };

      return apiRequest<CertificateItem>(id ? `/certificates/${id}` : '/certificates', {
        method: id ? 'PATCH' : 'POST',
        body: JSON.stringify(bodyPayload),
      });
    },
    onSuccess: () => {
      invalidateCerts();
      dialogRef.current?.close();
      setEditingCert(null);
      setDialogError(null);
      setCategoryActionError(null);
      setFeedback({ type: 'success', message: 'Certificate record saved.' });
    },
    onError: (err) => {
      const msg =
        err instanceof ApiClientError ? err.message : 'Unable to save certificate record.';
      setDialogError(msg);
      setFeedback({ type: 'error', message: msg });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => apiRequest(`/certificates/${id}`, { method: 'DELETE' }),
    onSuccess: () => {
      invalidateCerts();
      setFeedback({ type: 'success', message: 'Certificate record deleted.' });
    },
    onError: (err) => {
      setFeedback({
        type: 'error',
        message: err instanceof ApiClientError ? err.message : 'Unable to delete certificate record.',
      });
    },
  });

  const openCreate = () => {
    setFeedback(null);
    setDialogError(null);
    setCategoryActionError(null);
    setNewCategoryName('');
    setEditingCert(null);
    form.reset({
      cadetId: cadetsQuery.data?.items[0]?.id ?? '',
      categoryOption: 'C_CERTIFICATE',
      customCategory: '',
      examName: '',
      examDate: '',
      certificateNumber: '',
      result: 'PENDING',
      issueDate: '',
      remarks: '',
    });
    dialogRef.current?.showModal();
  };

  const openEdit = (cert: CertificateItem) => {
    setFeedback(null);
    setDialogError(null);
    setCategoryActionError(null);
    setNewCategoryName('');
    setEditingCert(cert);
    const matchingCustom =
      cert.category === 'OTHER' && cert.customCategory
        ? customCategoryOptions.find(
            (c) => c.toLowerCase() === cert.customCategory!.trim().toLowerCase(),
          )
        : undefined;
    const categoryOption =
      cert.category === 'OTHER' && matchingCustom
        ? `CUSTOM:${matchingCustom}`
        : cert.category;

    form.reset({
      cadetId: cert.cadetId,
      categoryOption,
      customCategory: matchingCustom ? '' : cert.customCategory ?? '',
      examName: cert.examName,
      examDate: cert.examDate ? cert.examDate.slice(0, 10) : '',
      certificateNumber: cert.certificateNumber ?? '',
      result: cert.result,
      issueDate: cert.issueDate ? cert.issueDate.slice(0, 10) : '',
      remarks: cert.remarks ?? '',
    });
    dialogRef.current?.showModal();
  };

  const handleAddCategoryOption = () => {
    const trimmed = newCategoryName.trim();
    if (trimmed.length < 2) {
      setCategoryActionError('Enter a category name (at least 2 characters).');
      return;
    }
    setCategoryActionError(null);
    addCategoryMutation.mutate(trimmed);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-bold text-navy-950">Certificate Records</h1>
          <p className="text-sm text-slate-600">
            Track NCC A, B, and C Certificate examinations, results, and issued certificate numbers.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <ExportButtons
            disabled={(certsQuery.data?.length ?? 0) === 0}
            getOptions={() => ({
              fileName: 'ncc-certificate-records',
              title: 'NCC Certificate Examination Ledger',
              unitName: user?.unitName,
              sections: [
                {
                  sheetName: 'Certificates',
                  heading: 'Examination & Certificate Records',
                  columns: [
                    'Reg. No.',
                    'Cadet Name',
                    'Rank',
                    'Wing',
                    'Category',
                    'Exam Name',
                    'Exam Date',
                    'Certificate Number',
                    'Result',
                    'Issue Date',
                    'Remarks',
                  ],
                  rows: (certsQuery.data ?? []).map((c) => [
                    c.cadet.registrationNumber,
                    c.cadet.fullName,
                    c.cadet.rank,
                    c.cadet.wing,
                    categoryLabel(c.category, c.customCategory),
                    c.examName,
                    c.examDate ? new Date(c.examDate).toLocaleDateString() : '—',
                    c.certificateNumber ?? '—',
                    c.result,
                    c.issueDate ? new Date(c.issueDate).toLocaleDateString() : '—',
                    c.remarks ?? '—',
                  ]),
                },
              ],
            })}
          />
          {isAdmin ? (
            <Button type="button" onClick={openCreate}>
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>Add Certificate Record</span>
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
              <div>
                <label htmlFor="cert-search" className="mb-1 block text-xs font-medium text-slate-600">
                  Search Records
                </label>
                <div className="relative">
                  <Search
                    className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400"
                    aria-hidden="true"
                  />
                  <Input
                    id="cert-search"
                    type="search"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Cadet, exam, or certificate no..."
                    className="pl-9"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="cert-category-filter" className="mb-1 block text-xs font-medium text-slate-600">
                  Certificate Level
                </label>
                <select
                  id="cert-category-filter"
                  value={categoryFilter}
                  onChange={(e) => setCategoryFilter(e.target.value)}
                  className="h-10 w-full rounded-md border border-slate-300 bg-white px-3 text-sm text-slate-900"
                >
                  <option value="">All Levels</option>
                  {BUILTIN_CATEGORIES.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                  {customCategoryOptions.map((cat) => (
                    <option key={cat} value={`CUSTOM:${cat}`}>
                      {cat}
                    </option>
                  ))}
                  <option value="OTHER">Other</option>
                </select>
              </div>

              <div>
                <label htmlFor="cert-result-filter" className="mb-1 block text-xs font-medium text-slate-600">
                  Result
                </label>
                <select
                  id="cert-result-filter"
                  value={resultFilter}
                  onChange={(e) => setResultFilter(e.target.value)}
                  className="h-10 w-full rounded-md border border-slate-300 bg-white px-3 text-sm text-slate-900"
                >
                  <option value="">All Results</option>
                  <option value="PASSED">Passed</option>
                  <option value="APPEARED">Appeared</option>
                  <option value="PENDING">Pending</option>
                  <option value="FAILED">Failed</option>
                </select>
              </div>
            </form>
          </search>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle id="certificates-table-title" className="flex items-center gap-2">
            <Award className="h-5 w-5 text-navy-800" aria-hidden="true" />
            <span>Examination &amp; Certificate Ledger</span>
          </CardTitle>
          <CardDescription>
            Official unit certificate records scoped to your NCC unit
          </CardDescription>
        </CardHeader>
        <CardContent>
          {certsQuery.isLoading ? (
            <TableSkeleton rows={4} />
          ) : certsQuery.isError ? (
            <p className="text-sm text-red-700">Failed to load certificate records.</p>
          ) : (certsQuery.data?.length ?? 0) === 0 ? (
            <EmptyState
              icon={Award}
              title="No certificate records yet"
              description="Record A, B, or C certificate exam appearances and issued certificates."
            />
          ) : (
            <div
              tabIndex={0}
              role="region"
              aria-labelledby="certificates-table-title"
              className="stacked-table-region overflow-x-auto"
            >
              <table className="stacked-table w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 text-xs uppercase text-slate-500">
                    <th scope="col" className="py-2.5 pr-4">Cadet</th>
                    <th scope="col" className="py-2.5 pr-4">Category</th>
                    <th scope="col" className="py-2.5 pr-4">Exam</th>
                    <th scope="col" className="py-2.5 pr-4">Cert. Number</th>
                    <th scope="col" className="py-2.5 pr-4">Result</th>
                    {isAdmin ? <th scope="col" className="py-2.5 text-right">Actions</th> : null}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {certsQuery.data?.map((cert) => (
                    <tr key={cert.id}>
                      <th scope="row" className="py-3 pr-4 font-medium text-slate-900">
                        <div>{cert.cadet.fullName}</div>
                        <div className="text-xs font-normal text-slate-500">
                          {cert.cadet.registrationNumber} · {cert.cadet.rank}
                        </div>
                      </th>
                      <td data-label="Category" className="py-3 pr-4 text-slate-700">
                        {categoryLabel(cert.category, cert.customCategory)}
                      </td>
                      <td data-label="Exam" className="py-3 pr-4">
                        <div className="text-right sm:text-left">
                          <div className="text-slate-900">{cert.examName}</div>
                          {cert.examDate ? (
                            <div className="text-xs text-slate-500">
                              {new Date(cert.examDate).toLocaleDateString()}
                            </div>
                          ) : null}
                        </div>
                      </td>
                      <td data-label="Cert. Number" className="py-3 pr-4 font-mono text-xs text-slate-700">
                        {cert.certificateNumber || '—'}
                      </td>
                      <td data-label="Result" className="py-3 pr-4">
                        <Badge variant={resultVariant(cert.result)}>{cert.result}</Badge>
                      </td>
                      {isAdmin ? (
                        <td data-label="Actions" className="py-3 text-right">
                          <div className="flex flex-wrap justify-end gap-2">
                            <Button
                              type="button"
                              size="sm"
                              variant="outline"
                              onClick={() => openEdit(cert)}
                            >
                              <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                              <span>Edit</span>
                            </Button>
                            <Button
                              type="button"
                              size="sm"
                              variant="outline"
                              onClick={() => deleteMutation.mutate(cert.id)}
                            >
                              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                              <span>Delete</span>
                            </Button>
                          </div>
                        </td>
                      ) : null}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Create / Edit Certificate Dialog */}
      <dialog
        ref={dialogRef}
        aria-labelledby="cert-dialog-title"
        className="w-full max-w-lg rounded-lg border border-slate-200 bg-white p-0 shadow-xl backdrop:bg-slate-900/50"
      >
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
          <h1 id="cert-dialog-title" className="text-base font-semibold text-navy-950">
            {editingCert ? 'Edit Certificate Record' : 'Add Certificate Record'}
          </h1>
          <button
            type="button"
            onClick={() => dialogRef.current?.close()}
            className="rounded p-1 text-slate-500 hover:bg-slate-100"
            aria-label="Close certificate form"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <form
          method="POST"
          onSubmit={form.handleSubmit((values) =>
            saveMutation.mutate({ id: editingCert?.id, values }),
          )}
          noValidate
          className="max-h-[82vh] space-y-4 overflow-y-auto p-5"
        >
          {dialogError ? (
            <div role="alert" className="rounded-md border border-red-200 bg-red-50 p-3 text-xs text-red-800">
              {dialogError}
            </div>
          ) : null}

          {!editingCert ? (
            <div>
              <label htmlFor="cert-cadet" className="mb-1 block text-sm font-medium text-slate-800">
                Cadet <span aria-hidden="true">*</span>
              </label>
              <select
                id="cert-cadet"
                autoFocus
                required
                aria-invalid={form.formState.errors.cadetId ? 'true' : 'false'}
                className="h-10 w-full rounded-md border border-slate-300 bg-white px-3 text-sm text-slate-900"
                {...form.register('cadetId')}
              >
                <option value="">Select cadet...</option>
                {(cadetsQuery.data?.items ?? []).map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.fullName} ({c.registrationNumber})
                  </option>
                ))}
              </select>
              {form.formState.errors.cadetId ? (
                <p className="mt-1 text-xs text-red-700">{form.formState.errors.cadetId.message}</p>
              ) : null}
            </div>
          ) : null}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="cert-category" className="mb-1 block text-sm font-medium text-slate-800">
                Category <span aria-hidden="true">*</span>
              </label>
              <select
                id="cert-category"
                required
                aria-invalid={form.formState.errors.categoryOption ? 'true' : 'false'}
                className="h-10 w-full rounded-md border border-slate-300 bg-white px-3 text-sm text-slate-900"
                {...form.register('categoryOption')}
              >
                <option value="">Select category...</option>
                {BUILTIN_CATEGORIES.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
                {customCategoryOptions.map((cat) => (
                  <option key={cat} value={`CUSTOM:${cat}`}>
                    {cat}
                  </option>
                ))}
                <option value="OTHER">Other (Custom)</option>
              </select>
              {form.formState.errors.categoryOption ? (
                <p className="mt-1 text-xs text-red-700">
                  {form.formState.errors.categoryOption.message}
                </p>
              ) : null}
            </div>

            <div>
              <label htmlFor="cert-result" className="mb-1 block text-sm font-medium text-slate-800">
                Result <span aria-hidden="true">*</span>
              </label>
              <select
                id="cert-result"
                className="h-10 w-full rounded-md border border-slate-300 bg-white px-3 text-sm text-slate-900"
                {...form.register('result')}
              >
                <option value="PENDING">Pending</option>
                <option value="APPEARED">Appeared</option>
                <option value="PASSED">Passed</option>
                <option value="FAILED">Failed</option>
              </select>
            </div>
          </div>

          {selectedCategoryOption === 'OTHER' ? (
            <div>
              <label htmlFor="cert-custom-category" className="mb-1 block text-sm font-medium text-slate-800">
                Custom Category Name <span aria-hidden="true">*</span>
              </label>
              <Input
                id="cert-custom-category"
                placeholder="e.g., RDC Merit Certificate"
                required
                aria-invalid={form.formState.errors.customCategory ? 'true' : 'false'}
                {...form.register('customCategory')}
              />
              {form.formState.errors.customCategory ? (
                <p className="mt-1 text-xs text-red-700">
                  {form.formState.errors.customCategory.message}
                </p>
              ) : null}
            </div>
          ) : null}

          <div className="rounded-lg border border-slate-200 bg-slate-50/80 p-3">
            <p className="mb-2 text-xs font-semibold text-slate-700">
              Add or Remove Category Options
            </p>
            <div className="flex flex-wrap gap-2">
              <Input
                id="cert-new-category-input"
                value={newCategoryName}
                onChange={(e) => {
                  setNewCategoryName(e.target.value);
                  if (categoryActionError) setCategoryActionError(null);
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleAddCategoryOption();
                  }
                }}
                placeholder="New category option (e.g., RDC Merit)"
                className="h-9 flex-1 bg-white text-xs"
              />
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={addCategoryMutation.isPending}
                onClick={handleAddCategoryOption}
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Add Option</span>
              </Button>
            </div>
            {categoryActionError ? (
              <p className="mt-1.5 text-xs text-red-700">{categoryActionError}</p>
            ) : null}
            {customCategoryOptions.length > 0 ? (
              <div className="mt-2.5 flex flex-wrap gap-1.5">
                {customCategoryOptions.map((cat) => (
                  <span
                    key={cat}
                    className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700"
                  >
                    <span>{cat}</span>
                    <button
                      type="button"
                      disabled={removeCategoryMutation.isPending}
                      onClick={() => removeCategoryMutation.mutate(cat)}
                      className="rounded-full p-0.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                      aria-label={`Remove category option ${cat}`}
                    >
                      <X className="h-3 w-3" aria-hidden="true" />
                    </button>
                  </span>
                ))}
              </div>
            ) : (
              <p className="mt-2 text-[11px] text-slate-500">
                Built-in A, B, and C Certificate options are always available. Add custom options above.
              </p>
            )}
          </div>

          <div>
            <label htmlFor="cert-exam-name" className="mb-1 block text-sm font-medium text-slate-800">
              Exam Name <span aria-hidden="true">*</span>
            </label>
            <Input
              id="cert-exam-name"
              placeholder="e.g., NCC C Certificate Exam 2026"
              required
              aria-invalid={form.formState.errors.examName ? 'true' : 'false'}
              {...form.register('examName')}
            />
            {form.formState.errors.examName ? (
              <p className="mt-1 text-xs text-red-700">{form.formState.errors.examName.message}</p>
            ) : null}
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label htmlFor="cert-number" className="mb-1 block text-sm font-medium text-slate-800">
                Certificate Number
              </label>
              <Input id="cert-number" placeholder="Optional" {...form.register('certificateNumber')} />
            </div>

            <div>
              <label htmlFor="cert-exam-date" className="mb-1 block text-sm font-medium text-slate-800">
                Exam Date
              </label>
              <Input id="cert-exam-date" type="date" {...form.register('examDate')} />
            </div>

            <div>
              <label htmlFor="cert-issue-date" className="mb-1 block text-sm font-medium text-slate-800">
                Issue Date
              </label>
              <Input id="cert-issue-date" type="date" {...form.register('issueDate')} />
            </div>
          </div>

          <div>
            <label htmlFor="cert-remarks" className="mb-1 block text-sm font-medium text-slate-800">
              Remarks
            </label>
            <Input id="cert-remarks" placeholder="Optional notes" {...form.register('remarks')} />
          </div>

          <div className="flex justify-end gap-2 border-t border-slate-100 pt-4">
            <Button type="button" variant="outline" onClick={() => dialogRef.current?.close()}>
              Cancel
            </Button>
            <Button type="submit" disabled={saveMutation.isPending}>
              {editingCert ? 'Save Changes' : 'Save Record'}
            </Button>
          </div>
        </form>
      </dialog>
    </div>
  );
}
