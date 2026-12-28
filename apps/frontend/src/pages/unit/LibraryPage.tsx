import { useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { BookOpen, Download, Search, Trash2, Upload, X } from 'lucide-react';
import { useAuth } from '@/hooks/useAuth';
import { apiRequest, ApiClientError, getApiBaseUrl } from '@/services/api';
import { StudyMaterialItem } from '@/types/operations';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';

const uploadSchema = z.object({
  title: z.string().trim().min(2, 'Enter material title.').max(140),
  category: z.string().trim().min(2, 'Enter category (e.g., Drill, Weapon Training).').max(80),
  wing: z.enum(['', 'ARMY', 'NAVAL', 'AIR']).optional(),
  certificateLevel: z
    .enum(['', 'A_CERTIFICATE', 'B_CERTIFICATE', 'C_CERTIFICATE', 'OTHER'])
    .optional(),
  description: z.string().trim().max(600).optional(),
  isPublic: z.boolean().default(false),
});

type UploadFormValues = z.infer<typeof uploadSchema>;

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function readFileAsBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('Failed to read file'));
      }
    };
    reader.onerror = () => reject(new Error('Failed to read file'));
    reader.readAsDataURL(file);
  });
}

export function LibraryPage() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const isAdmin = user?.role === 'ADMIN';

  const [search, setSearch] = useState('');
  const [wingFilter, setWingFilter] = useState('');
  const [certFilter, setCertFilter] = useState('');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(
    null,
  );

  const uploadDialogRef = useRef<HTMLDialogElement>(null);

  const queryParams = new URLSearchParams();
  if (search.trim()) queryParams.set('search', search.trim());
  if (wingFilter) queryParams.set('wing', wingFilter);
  if (certFilter) queryParams.set('certificateLevel', certFilter);

  const libraryQuery = useQuery({
    queryKey: ['study-library', search, wingFilter, certFilter],
    queryFn: () => apiRequest<StudyMaterialItem[]>(`/library?${queryParams.toString()}`),
  });

  const form = useForm<UploadFormValues>({
    resolver: zodResolver(uploadSchema),
    mode: 'onBlur',
    reValidateMode: 'onChange',
    defaultValues: {
      wing: '',
      certificateLevel: '',
      isPublic: false,
    },
  });

  const uploadMutation = useMutation({
    mutationFn: async (values: UploadFormValues) => {
      if (!selectedFile) {
        throw new Error('Select a file to upload.');
      }
      if (selectedFile.size > 5 * 1024 * 1024) {
        throw new Error('File must be 5 MB or smaller.');
      }
      const contentBase64 = await readFileAsBase64(selectedFile);
      return apiRequest<StudyMaterialItem>('/library', {
        method: 'POST',
        body: JSON.stringify({
          title: values.title,
          category: values.category,
          wing: values.wing || null,
          certificateLevel: values.certificateLevel || null,
          description: values.description || undefined,
          isPublic: values.isPublic,
          fileName: selectedFile.name,
          mimeType: selectedFile.type || 'application/octet-stream',
          contentBase64,
        }),
      });
    },
    onSuccess: (created) => {
      void queryClient.invalidateQueries({ queryKey: ['study-library'] });
      uploadDialogRef.current?.close();
      form.reset();
      setSelectedFile(null);
      setFileError(null);
      setFeedback({ type: 'success', message: `Uploaded "${created.title}".` });
    },
    onError: (err) => {
      setFeedback({
        type: 'error',
        message:
          err instanceof ApiClientError
            ? err.message
            : err instanceof Error
              ? err.message
              : 'Unable to upload material.',
      });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => apiRequest(`/library/${id}`, { method: 'DELETE' }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['study-library'] });
      setFeedback({ type: 'success', message: 'Study material removed.' });
    },
    onError: (err) => {
      setFeedback({
        type: 'error',
        message: err instanceof ApiClientError ? err.message : 'Unable to delete material.',
      });
    },
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-bold text-navy-950">Study Library</h1>
          <p className="text-sm text-slate-600">
            Access NCC syllabus handbooks, drill notes, and exam preparation guides.
          </p>
        </div>

        {isAdmin ? (
          <Button
            type="button"
            onClick={() => {
              setFeedback(null);
              setFileError(null);
              setSelectedFile(null);
              form.reset({ wing: '', certificateLevel: '', isPublic: false });
              uploadDialogRef.current?.showModal();
            }}
          >
            <Upload className="h-4 w-4" aria-hidden="true" />
            <span>Upload Material</span>
          </Button>
        ) : null}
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
                <label htmlFor="lib-search" className="mb-1 block text-xs font-medium text-slate-600">
                  Search Materials
                </label>
                <div className="relative">
                  <Search
                    className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400"
                    aria-hidden="true"
                  />
                  <Input
                    id="lib-search"
                    type="search"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Title or topic..."
                    className="pl-9"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="lib-wing" className="mb-1 block text-xs font-medium text-slate-600">
                  Wing
                </label>
                <select
                  id="lib-wing"
                  value={wingFilter}
                  onChange={(e) => setWingFilter(e.target.value)}
                  className="h-10 w-full rounded-md border border-slate-300 bg-white px-3 text-sm text-slate-900"
                >
                  <option value="">All Wings</option>
                  <option value="ARMY">Army</option>
                  <option value="NAVAL">Naval</option>
                  <option value="AIR">Air</option>
                </select>
              </div>

              <div>
                <label htmlFor="lib-cert" className="mb-1 block text-xs font-medium text-slate-600">
                  Certificate Level
                </label>
                <select
                  id="lib-cert"
                  value={certFilter}
                  onChange={(e) => setCertFilter(e.target.value)}
                  className="h-10 w-full rounded-md border border-slate-300 bg-white px-3 text-sm text-slate-900"
                >
                  <option value="">All Levels</option>
                  <option value="A_CERTIFICATE">A Certificate</option>
                  <option value="B_CERTIFICATE">B Certificate</option>
                  <option value="C_CERTIFICATE">C Certificate</option>
                  <option value="OTHER">General</option>
                </select>
              </div>
            </form>
          </search>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle id="library-table-title" className="flex items-center gap-2">
            <BookOpen className="h-5 w-5 text-navy-800" aria-hidden="true" />
            <span>Training Documents &amp; Handbooks</span>
          </CardTitle>
          <CardDescription>Files stored securely per unit quota</CardDescription>
        </CardHeader>
        <CardContent>
          {libraryQuery.isLoading ? (
            <p className="text-sm text-slate-600">Loading study materials...</p>
          ) : libraryQuery.isError ? (
            <p className="text-sm text-red-700">Failed to load study materials.</p>
          ) : (libraryQuery.data?.length ?? 0) === 0 ? (
            <p className="text-sm text-slate-500">No study materials uploaded yet.</p>
          ) : (
            <div
              tabIndex={0}
              role="region"
              aria-labelledby="library-table-title"
              className="stacked-table-region overflow-x-auto"
            >
              <table className="stacked-table w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 text-xs uppercase text-slate-500">
                    <th scope="col" className="py-2.5 pr-4">Document</th>
                    <th scope="col" className="py-2.5 pr-4">Category / Scope</th>
                    <th scope="col" className="py-2.5 pr-4">File</th>
                    <th scope="col" className="py-2.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {libraryQuery.data?.map((item) => (
                    <tr key={item.id}>
                      <th scope="row" className="py-3 pr-4 font-medium text-slate-900">
                        <div>{item.title}</div>
                        {item.description ? (
                          <div className="max-w-[14rem] truncate text-xs font-normal text-slate-500 sm:max-w-md">
                            {item.description}
                          </div>
                        ) : null}
                      </th>
                      <td data-label="Category" className="py-3 pr-4">
                        <div className="flex flex-wrap justify-end gap-1.5 sm:justify-start">
                          <Badge variant="default">{item.category}</Badge>
                          {item.wing ? <Badge variant="neutral">{item.wing}</Badge> : null}
                          {item.certificateLevel ? (
                            <Badge variant="neutral">{item.certificateLevel}</Badge>
                          ) : null}
                        </div>
                      </td>
                      <td data-label="File" className="py-3 pr-4 text-xs text-slate-600">
                        <div className="text-right sm:text-left">
                          <div>{item.file.originalName}</div>
                          <div>{formatBytes(item.file.sizeBytes)}</div>
                        </div>
                      </td>
                      <td data-label="Actions" className="py-3 text-right">
                        <div className="flex flex-wrap justify-end gap-2">
                          <a
                            href={`${getApiBaseUrl()}/library/${item.id}/download`}
                            className="inline-flex h-9 items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 text-sm font-medium text-slate-800 hover:bg-slate-50"
                          >
                            <Download className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Download</span>
                          </a>
                          {isAdmin ? (
                            <Button
                              type="button"
                              size="sm"
                              variant="outline"
                              onClick={() => deleteMutation.mutate(item.id)}
                            >
                              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                              <span>Delete</span>
                            </Button>
                          ) : null}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      <dialog
        ref={uploadDialogRef}
        aria-labelledby="upload-lib-title"
        className="w-full max-w-lg rounded-lg border border-slate-200 bg-white p-0 shadow-xl backdrop:bg-slate-900/50"
      >
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
          <h1 id="upload-lib-title" className="text-base font-semibold text-navy-950">
            Upload Study Material
          </h1>
          <button
            type="button"
            onClick={() => uploadDialogRef.current?.close()}
            className="rounded p-1 text-slate-500 hover:bg-slate-100"
            aria-label="Close upload dialog"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <form
          method="POST"
          onSubmit={form.handleSubmit((values) => {
            if (!selectedFile) {
              setFileError('Select a PDF, image, or text file (max 5 MB).');
              return;
            }
            uploadMutation.mutate(values);
          })}
          noValidate
          className="space-y-4 p-5"
        >
          <div>
            <label htmlFor="lib-title" className="mb-1 block text-sm font-medium text-slate-800">
              Title <span aria-hidden="true">*</span>
            </label>
            <Input id="lib-title" autoFocus required {...form.register('title')} />
            {form.formState.errors.title ? (
              <p className="mt-1 text-xs text-red-700">{form.formState.errors.title.message}</p>
            ) : null}
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="lib-cat" className="mb-1 block text-sm font-medium text-slate-800">
                Category <span aria-hidden="true">*</span>
              </label>
              <Input
                id="lib-cat"
                placeholder="Drill, Map Reading, Weapon Training..."
                required
                {...form.register('category')}
              />
            </div>

            <div>
              <label htmlFor="lib-upload-wing" className="mb-1 block text-sm font-medium text-slate-800">
                Wing
              </label>
              <select
                id="lib-upload-wing"
                className="h-10 w-full rounded-md border border-slate-300 bg-white px-3 text-sm text-slate-900"
                {...form.register('wing')}
              >
                <option value="">All Wings</option>
                <option value="ARMY">Army</option>
                <option value="NAVAL">Naval</option>
                <option value="AIR">Air</option>
              </select>
            </div>
          </div>

          <div>
            <label htmlFor="lib-file" className="mb-1 block text-sm font-medium text-slate-800">
              File (PDF, PNG, JPEG, WEBP, TXT — max 5 MB) <span aria-hidden="true">*</span>
            </label>
            <input
              id="lib-file"
              type="file"
              accept=".pdf,.png,.jpg,.jpeg,.webp,.txt"
              onChange={(e) => {
                setFileError(null);
                const f = e.target.files?.[0] ?? null;
                if (f && f.size > 5 * 1024 * 1024) {
                  setFileError('File exceeds 5 MB limit.');
                  setSelectedFile(null);
                  return;
                }
                setSelectedFile(f);
              }}
              className="block w-full text-sm text-slate-700 file:mr-3 file:rounded-md file:border file:border-slate-300 file:bg-slate-50 file:px-3 file:py-1.5 file:text-sm file:font-medium"
            />
            {fileError ? <p className="mt-1 text-xs text-red-700">{fileError}</p> : null}
          </div>

          <div>
            <label htmlFor="lib-desc" className="mb-1 block text-sm font-medium text-slate-800">
              Description
            </label>
            <textarea
              id="lib-desc"
              rows={2}
              className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
              {...form.register('description')}
            />
          </div>

          <div className="flex justify-end gap-2 border-t border-slate-100 pt-4">
            <Button type="button" variant="outline" onClick={() => uploadDialogRef.current?.close()}>
              Cancel
            </Button>
            <Button type="submit" disabled={uploadMutation.isPending}>
              {uploadMutation.isPending ? 'Uploading...' : 'Upload'}
            </Button>
          </div>
        </form>
      </dialog>
    </div>
  );
}
