import { useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import {
  Archive,
  Award,
  Camera,
  ClipboardCheck,
  Eye,
  Layers,
  Pencil,
  Phone,
  Plus,
  Search,
  Trash2,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { useAuth } from '@/hooks/useAuth';
import { apiRequest, ApiClientError, getApiBaseUrl } from '@/services/api';
import {
  BatchItem,
  CadetDetailResponse,
  CadetItem,
  CadetListResponse,
  CadetStatus,
} from '@/types/operations';
import { Badge } from '@/components/ui/badge';
import { CardGridSkeleton, TableSkeleton } from '@/components/ui/skeleton';
import { EmptyState } from '@/components/ui/empty-state';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { ExportButtons } from '@/components/ui/ExportButtons';
import { Input } from '@/components/ui/input';

const cadetFormSchema = z.object({
  registrationNumber: z
    .string()
    .trim()
    .min(3, 'Registration number must be at least 3 characters.')
    .max(40),
  fullName: z.string().trim().min(2, 'Enter cadet full name.').max(120),
  wing: z.enum(['ARMY', 'NAVAL', 'AIR']),
  division: z.string().trim().max(60).optional(),
  rank: z.string().trim().min(1, 'Enter cadet rank.').max(60),
  batchId: z.string().optional(),
  status: z.enum(['ACTIVE', 'ALUMNI', 'TRANSFERRED', 'INACTIVE']).optional(),
  gender: z.string().trim().max(30).optional(),
  email: z.string().trim().email('Enter a valid email address.').or(z.literal('')).optional(),
  contactNumber: z.string().trim().max(25).optional(),
  address: z.string().trim().max(400).optional(),
  collegeName: z.string().trim().max(160).optional(),
  bloodGroup: z.string().trim().max(12).optional(),
  guardianName: z.string().trim().max(120).optional(),
  guardianContact: z.string().trim().max(25).optional(),
  educationDetails: z.string().trim().max(250).optional(),
  remarks: z.string().trim().max(500).optional(),
});

const ALLOWED_PHOTO_TYPES = new Set(['image/png', 'image/jpeg', 'image/webp']);
const MAX_PHOTO_BYTES = 5 * 1024 * 1024;

function readFileAsBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('Failed to read image file'));
      }
    };
    reader.onerror = () => reject(new Error('Failed to read image file'));
    reader.readAsDataURL(file);
  });
}

function getCadetPhotoUrl(cadetId: string, photoFileId: string | null | undefined, version?: string): string | null {
  if (!photoFileId) return null;
  const base = `${getApiBaseUrl()}/cadets/${cadetId}/photo`;
  return version ? `${base}?v=${encodeURIComponent(version)}` : `${base}?f=${encodeURIComponent(photoFileId)}`;
}

type CadetFormValues = z.infer<typeof cadetFormSchema>;

const batchFormSchema = z.object({
  name: z.string().trim().min(2, 'Enter batch name.').max(120),
  academicYear: z.string().trim().min(4, 'Enter academic year (e.g., 2026-27).').max(20),
  division: z.string().trim().min(2, 'Enter division (e.g., Senior Division).').max(80),
  status: z.enum(['ACTIVE', 'ARCHIVED']).optional(),
});

type BatchFormValues = z.infer<typeof batchFormSchema>;

function statusBadgeVariant(status: CadetStatus) {
  if (status === 'ACTIVE') return 'success';
  if (status === 'ALUMNI') return 'default';
  if (status === 'TRANSFERRED') return 'warning';
  return 'neutral';
}

function getInitials(fullName: string): string {
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'NC';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function CadetsPage() {
  const { user, hasPermission } = useAuth();
  const queryClient = useQueryClient();

  const isAdmin = user?.role === 'ADMIN';
  const canViewBatches = isAdmin || hasPermission('batches.view');
  const canCreateCadet = isAdmin || hasPermission('cadets.create');
  const canUpdateCadet = isAdmin || hasPermission('cadets.update');

  const [activeTab, setActiveTab] = useState<'cadets' | 'batches'>('cadets');
  const [search, setSearch] = useState('');
  const [batchFilter, setBatchFilter] = useState('');
  const [wingFilter, setWingFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [page, setPage] = useState(1);

  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(
    null,
  );
  const [editingCadet, setEditingCadet] = useState<CadetItem | null>(null);
  const [detailCadetId, setDetailCadetId] = useState<string | null>(null);
  const [archiveTarget, setArchiveTarget] = useState<CadetItem | null>(null);
  const [editingBatch, setEditingBatch] = useState<BatchItem | null>(null);
  const [passportFile, setPassportFile] = useState<File | null>(null);
  const [passportPreview, setPassportPreview] = useState<string | null>(null);
  const [removeExistingPhoto, setRemoveExistingPhoto] = useState(false);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const [dialogError, setDialogError] = useState<string | null>(null);

  const cadetDialogRef = useRef<HTMLDialogElement>(null);
  const passportInputRef = useRef<HTMLInputElement>(null);
  const detailDialogRef = useRef<HTMLDialogElement>(null);
  const archiveDialogRef = useRef<HTMLDialogElement>(null);
  const batchDialogRef = useRef<HTMLDialogElement>(null);

  const cadetParams = new URLSearchParams();
  if (search.trim()) cadetParams.set('search', search.trim());
  if (batchFilter) cadetParams.set('batchId', batchFilter);
  if (wingFilter) cadetParams.set('wing', wingFilter);
  if (statusFilter) cadetParams.set('status', statusFilter);
  cadetParams.set('page', String(page));
  cadetParams.set('pageSize', '15');

  const cadetsQuery = useQuery({
    queryKey: ['cadets', search, batchFilter, wingFilter, statusFilter, page],
    queryFn: () => apiRequest<CadetListResponse>(`/cadets?${cadetParams.toString()}`),
  });

  const batchesQuery = useQuery({
    queryKey: ['batches'],
    queryFn: () => apiRequest<BatchItem[]>('/batches'),
    enabled: canViewBatches,
  });

  const detailQuery = useQuery({
    queryKey: ['cadet-detail', detailCadetId],
    queryFn: () => apiRequest<CadetDetailResponse>(`/cadets/${detailCadetId}`),
    enabled: Boolean(detailCadetId),
  });

  const cadetForm = useForm<CadetFormValues>({
    resolver: zodResolver(cadetFormSchema),
    mode: 'onBlur',
    reValidateMode: 'onChange',
    defaultValues: {
      wing: 'ARMY',
      rank: 'Cadet',
      status: 'ACTIVE',
    },
  });

  const batchForm = useForm<BatchFormValues>({
    resolver: zodResolver(batchFormSchema),
    mode: 'onBlur',
    reValidateMode: 'onChange',
    defaultValues: {
      academicYear: '2026-27',
      division: 'Senior Division',
      status: 'ACTIVE',
    },
  });

  const invalidateCadetQueries = () => {
    void queryClient.invalidateQueries({ queryKey: ['cadets'] });
    void queryClient.invalidateQueries({ queryKey: ['batches'] });
    void queryClient.invalidateQueries({ queryKey: ['cadet-detail'] });
    void queryClient.invalidateQueries({ queryKey: ['dashboard-unit'] });
    void queryClient.invalidateQueries({ queryKey: ['dashboard-operator'] });
  };

  const createCadetMutation = useMutation({
    mutationFn: async (values: CadetFormValues) => {
      let passportPhoto:
        | { fileName: string; mimeType: string; contentBase64: string }
        | undefined;
      if (passportFile) {
        const contentBase64 = await readFileAsBase64(passportFile);
        passportPhoto = {
          fileName: passportFile.name,
          mimeType: passportFile.type || 'image/jpeg',
          contentBase64,
        };
      }
      return apiRequest<CadetItem>('/cadets', {
        method: 'POST',
        body: JSON.stringify({
          registrationNumber: values.registrationNumber,
          fullName: values.fullName,
          wing: values.wing,
          division: values.division || undefined,
          rank: values.rank,
          batchId: values.batchId || null,
          gender: values.gender || undefined,
          email: values.email || undefined,
          contactNumber: values.contactNumber || undefined,
          address: values.address || undefined,
          collegeName: values.collegeName || undefined,
          bloodGroup: values.bloodGroup || undefined,
          guardianName: values.guardianName || undefined,
          guardianContact: values.guardianContact || undefined,
          educationDetails: values.educationDetails || undefined,
          remarks: values.remarks || undefined,
          ...(passportPhoto ? { passportPhoto } : {}),
        }),
      });
    },
    onSuccess: (created) => {
      invalidateCadetQueries();
      cadetDialogRef.current?.close();
      cadetForm.reset();
      setPassportFile(null);
      setPassportPreview(null);
      setRemoveExistingPhoto(false);
      setPhotoError(null);
      setDialogError(null);
      setFeedback({ type: 'success', message: `Enrolled cadet ${created.fullName}.` });
    },
    onError: (err) => {
      const msg = err instanceof ApiClientError ? err.message : 'Unable to enroll cadet.';
      setDialogError(msg);
      setFeedback({ type: 'error', message: msg });
    },
  });

  const updateCadetMutation = useMutation({
    mutationFn: async ({ id, values }: { id: string; values: CadetFormValues }) => {
      let passportPhoto:
        | { fileName: string; mimeType: string; contentBase64: string }
        | undefined;
      if (passportFile) {
        const contentBase64 = await readFileAsBase64(passportFile);
        passportPhoto = {
          fileName: passportFile.name,
          mimeType: passportFile.type || 'image/jpeg',
          contentBase64,
        };
      }
      return apiRequest<CadetItem>(`/cadets/${id}`, {
        method: 'PATCH',
        body: JSON.stringify({
          fullName: values.fullName,
          wing: values.wing,
          division: values.division || null,
          rank: values.rank,
          status: values.status,
          batchId: values.batchId ? values.batchId : null,
          gender: values.gender || null,
          email: values.email || null,
          contactNumber: values.contactNumber || null,
          address: values.address || null,
          collegeName: values.collegeName || null,
          bloodGroup: values.bloodGroup || null,
          guardianName: values.guardianName || null,
          guardianContact: values.guardianContact || null,
          educationDetails: values.educationDetails || null,
          remarks: values.remarks || null,
          ...(passportPhoto ? { passportPhoto } : {}),
          ...(removeExistingPhoto && !passportPhoto ? { removePhoto: true } : {}),
        }),
      });
    },
    onSuccess: (updated) => {
      invalidateCadetQueries();
      cadetDialogRef.current?.close();
      setEditingCadet(null);
      setPassportFile(null);
      setPassportPreview(null);
      setRemoveExistingPhoto(false);
      setPhotoError(null);
      setDialogError(null);
      setFeedback({ type: 'success', message: `Updated cadet ${updated.fullName}.` });
    },
    onError: (err) => {
      const msg = err instanceof ApiClientError ? err.message : 'Unable to update cadet.';
      setDialogError(msg);
      setFeedback({ type: 'error', message: msg });
    },
  });

  const archiveCadetMutation = useMutation({
    mutationFn: (id: string) => apiRequest<{ deleted: boolean }>(`/cadets/${id}`, { method: 'DELETE' }),
    onSuccess: () => {
      invalidateCadetQueries();
      archiveDialogRef.current?.close();
      setArchiveTarget(null);
      setFeedback({ type: 'success', message: 'Cadet record archived.' });
    },
    onError: (err) => {
      setFeedback({
        type: 'error',
        message: err instanceof ApiClientError ? err.message : 'Unable to archive cadet.',
      });
    },
  });

  const saveBatchMutation = useMutation({
    mutationFn: ({ id, values }: { id?: string; values: BatchFormValues }) =>
      apiRequest<BatchItem>(id ? `/batches/${id}` : '/batches', {
        method: id ? 'PATCH' : 'POST',
        body: JSON.stringify(values),
      }),
    onSuccess: (batch) => {
      invalidateCadetQueries();
      batchDialogRef.current?.close();
      setEditingBatch(null);
      batchForm.reset();
      setFeedback({ type: 'success', message: `Saved batch "${batch.name}".` });
    },
    onError: (err) => {
      setFeedback({
        type: 'error',
        message: err instanceof ApiClientError ? err.message : 'Unable to save batch.',
      });
    },
  });

  const deleteBatchMutation = useMutation({
    mutationFn: (id: string) => apiRequest<{ deleted: boolean }>(`/batches/${id}`, { method: 'DELETE' }),
    onSuccess: () => {
      invalidateCadetQueries();
      setFeedback({ type: 'success', message: 'Batch deleted.' });
    },
    onError: (err) => {
      setFeedback({
        type: 'error',
        message: err instanceof ApiClientError ? err.message : 'Unable to delete batch.',
      });
    },
  });

  const openCreateCadet = () => {
    setFeedback(null);
    setDialogError(null);
    setPhotoError(null);
    setEditingCadet(null);
    setPassportFile(null);
    setPassportPreview(null);
    setRemoveExistingPhoto(false);
    if (passportInputRef.current) passportInputRef.current.value = '';
    cadetForm.reset({
      registrationNumber: '',
      fullName: '',
      wing: 'ARMY',
      division: 'Senior Division',
      rank: 'Cadet',
      batchId: batchesQuery.data?.[0]?.id ?? '',
      status: 'ACTIVE',
      gender: '',
      email: '',
      contactNumber: '',
      address: '',
      collegeName: '',
      bloodGroup: '',
      guardianName: '',
      guardianContact: '',
      educationDetails: '',
      remarks: '',
    });
    cadetDialogRef.current?.showModal();
  };

  const openEditCadet = (cadet: CadetItem) => {
    setFeedback(null);
    setDialogError(null);
    setPhotoError(null);
    setEditingCadet(cadet);
    setPassportFile(null);
    setPassportPreview(getCadetPhotoUrl(cadet.id, cadet.photoFileId, cadet.updatedAt));
    setRemoveExistingPhoto(false);
    if (passportInputRef.current) passportInputRef.current.value = '';
    cadetForm.reset({
      registrationNumber: cadet.registrationNumber,
      fullName: cadet.fullName,
      wing: cadet.wing,
      division: cadet.division ?? '',
      rank: cadet.rank,
      batchId: cadet.enrollment?.batchId ?? '',
      status: cadet.status,
      gender: cadet.gender ?? '',
      email: cadet.email ?? '',
      contactNumber: cadet.contactNumber ?? '',
      address: cadet.address ?? '',
      collegeName: cadet.collegeName ?? '',
      bloodGroup: cadet.bloodGroup ?? '',
      guardianName: cadet.guardianName ?? '',
      guardianContact: cadet.guardianContact ?? '',
      educationDetails: cadet.educationDetails ?? '',
      remarks: cadet.remarks ?? '',
    });
    cadetDialogRef.current?.showModal();
  };

  const handlePassportFileChange = (file: File | null) => {
    setPhotoError(null);
    if (!file) {
      setPassportFile(null);
      return;
    }
    if (!ALLOWED_PHOTO_TYPES.has(file.type)) {
      setPhotoError('Please choose a PNG, JPG, or WEBP passport image.');
      if (passportInputRef.current) passportInputRef.current.value = '';
      return;
    }
    if (file.size > MAX_PHOTO_BYTES) {
      setPhotoError('Passport image must be 5 MB or smaller.');
      if (passportInputRef.current) passportInputRef.current.value = '';
      return;
    }
    setPassportFile(file);
    setRemoveExistingPhoto(false);
    void readFileAsBase64(file)
      .then((dataUrl) => setPassportPreview(dataUrl))
      .catch(() => setPhotoError('Unable to preview selected image.'));
  };

  const clearPassportPhoto = () => {
    setPassportFile(null);
    setPassportPreview(null);
    setPhotoError(null);
    if (editingCadet?.photoFileId) {
      setRemoveExistingPhoto(true);
    }
    if (passportInputRef.current) passportInputRef.current.value = '';
  };

  const openCadetDetail = (cadetId: string) => {
    setDetailCadetId(cadetId);
    detailDialogRef.current?.showModal();
  };

  const openCreateBatch = () => {
    setFeedback(null);
    setEditingBatch(null);
    batchForm.reset({
      name: '',
      academicYear: '2026-27',
      division: 'Senior Division',
      status: 'ACTIVE',
    });
    batchDialogRef.current?.showModal();
  };

  const openEditBatch = (batch: BatchItem) => {
    setFeedback(null);
    setEditingBatch(batch);
    batchForm.reset({
      name: batch.name,
      academicYear: batch.academicYear,
      division: batch.division,
      status: batch.status,
    });
    batchDialogRef.current?.showModal();
  };

  const onCadetSubmit = (values: CadetFormValues) => {
    if (editingCadet) {
      updateCadetMutation.mutate({ id: editingCadet.id, values });
    } else {
      createCadetMutation.mutate(values);
    }
  };

  const onBatchSubmit = (values: BatchFormValues) => {
    saveBatchMutation.mutate({ id: editingBatch?.id, values });
  };

  const activeBatches = (batchesQuery.data ?? []).filter((b) => b.status === 'ACTIVE');

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-bold text-navy-950">Cadet &amp; Batch Management</h1>
          <p className="text-sm text-slate-600">
            Maintain cadet enrollments, ranks, batch transfers, and attendance standing.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {activeTab === 'cadets' ? (
            <ExportButtons
              disabled={(cadetsQuery.data?.items.length ?? 0) === 0}
              getOptions={() => ({
                fileName: 'ncc-cadets-roster',
                title: 'NCC Cadet Roster',
                unitName: user?.unitName,
                subtitle: `Showing ${cadetsQuery.data?.items.length ?? 0} of ${cadetsQuery.data?.total ?? 0} cadets`,
                sections: [
                  {
                    sheetName: 'Cadets Roster',
                    heading: 'Enrolled Cadets',
                    columns: [
                      'Reg. No.',
                      'Full Name',
                      'Rank',
                      'Wing',
                      'Division',
                      'Batch',
                      'Status',
                      'College Name',
                      'Phone',
                      'Email',
                      'Address',
                      'Attendance %',
                    ],
                    rows: (cadetsQuery.data?.items ?? []).map((c) => [
                      c.registrationNumber,
                      c.fullName,
                      c.rank,
                      c.wing,
                      c.division ?? '—',
                      c.enrollment?.batchName ?? 'Unassigned',
                      c.status,
                      c.collegeName ?? '—',
                      c.contactNumber ?? '—',
                      c.email ?? '—',
                      c.address ?? '—',
                      c.attendanceSummary.attendancePct !== null
                        ? `${c.attendanceSummary.attendancePct}% (${c.attendanceSummary.attendedCount}/${c.attendanceSummary.totalSessions})`
                        : '—',
                    ]),
                  },
                ],
              })}
            />
          ) : (
            <ExportButtons
              disabled={(batchesQuery.data?.length ?? 0) === 0}
              getOptions={() => ({
                fileName: 'ncc-unit-batches',
                title: 'NCC Unit Batches',
                unitName: user?.unitName,
                sections: [
                  {
                    sheetName: 'Batches',
                    heading: 'Unit Batches',
                    columns: [
                      'Batch Name',
                      'Academic Year',
                      'Division',
                      'Active Cadets',
                      'Parades',
                      'Status',
                    ],
                    rows: (batchesQuery.data ?? []).map((b) => [
                      b.name,
                      b.academicYear,
                      b.division,
                      b.activeCadetCount,
                      b.paradeSessionCount,
                      b.status,
                    ]),
                  },
                ],
              })}
            />
          )}
          {isAdmin && activeTab === 'batches' ? (
            <Button type="button" onClick={openCreateBatch}>
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>Create Batch</span>
            </Button>
          ) : null}
          {canCreateCadet && activeTab === 'cadets' ? (
            <Button type="button" onClick={openCreateCadet}>
              <UserPlus className="h-4 w-4" aria-hidden="true" />
              <span>Enroll Cadet</span>
            </Button>
          ) : null}
        </div>
      </div>

      {canViewBatches ? (
        <div
          role="tablist"
          aria-label="Cadet management sections"
          className="flex gap-6 overflow-x-auto border-b border-slate-200"
        >
          <button
            type="button"
            role="tab"
            id="tab-cadets"
            aria-selected={activeTab === 'cadets'}
            onClick={() => setActiveTab('cadets')}
            className={`relative flex shrink-0 items-center gap-2 whitespace-nowrap pb-3 text-sm font-medium transition-colors ${
              activeTab === 'cadets'
                ? 'border-b-2 border-[#ea580c] font-semibold text-[#d94e14]'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Users className="h-4 w-4" aria-hidden="true" />
            <span>Cadets Roster</span>
          </button>
          <button
            type="button"
            role="tab"
            id="tab-batches"
            aria-selected={activeTab === 'batches'}
            onClick={() => setActiveTab('batches')}
            className={`relative flex shrink-0 items-center gap-2 whitespace-nowrap pb-3 text-sm font-medium transition-colors ${
              activeTab === 'batches'
                ? 'border-b-2 border-[#ea580c] font-semibold text-[#d94e14]'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Layers className="h-4 w-4" aria-hidden="true" />
            <span>Batches</span>
          </button>
        </div>
      ) : null}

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

      {activeTab === 'cadets' ? (
        <div role="tabpanel" aria-labelledby="tab-cadets" className="space-y-4">
          <Card>
            <CardContent className="pt-5">
              <search>
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    setPage(1);
                  }}
                  className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5"
                >
                  <div className="lg:col-span-2">
                    <label htmlFor="cadet-search" className="mb-1 block text-xs font-medium text-slate-600">
                      Search Cadet
                    </label>
                    <div className="relative">
                      <Search
                        className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400"
                        aria-hidden="true"
                      />
                      <Input
                        id="cadet-search"
                        type="search"
                        value={search}
                        onChange={(e) => {
                          setSearch(e.target.value);
                          setPage(1);
                        }}
                        placeholder="Name, reg. number, or rank..."
                        className="pl-9"
                      />
                    </div>
                  </div>

                  {canViewBatches ? (
                    <div>
                      <label htmlFor="cadet-batch-filter" className="mb-1 block text-xs font-medium text-slate-600">
                        Batch
                      </label>
                      <select
                        id="cadet-batch-filter"
                        value={batchFilter}
                        onChange={(e) => {
                          setBatchFilter(e.target.value);
                          setPage(1);
                        }}
                        className="h-10 w-full rounded-md border border-slate-300 bg-white px-3 text-sm text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-navy-600"
                      >
                        <option value="">All Batches</option>
                        {(batchesQuery.data ?? []).map((batch) => (
                          <option key={batch.id} value={batch.id}>
                            {batch.name} ({batch.academicYear})
                          </option>
                        ))}
                      </select>
                    </div>
                  ) : null}

                  <div>
                    <label htmlFor="cadet-wing-filter" className="mb-1 block text-xs font-medium text-slate-600">
                      Wing
                    </label>
                    <select
                      id="cadet-wing-filter"
                      value={wingFilter}
                      onChange={(e) => {
                        setWingFilter(e.target.value);
                        setPage(1);
                      }}
                      className="h-10 w-full rounded-md border border-slate-300 bg-white px-3 text-sm text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-navy-600"
                    >
                      <option value="">All Wings</option>
                      <option value="ARMY">Army</option>
                      <option value="NAVAL">Naval</option>
                      <option value="AIR">Air</option>
                    </select>
                  </div>

                  <div>
                    <label htmlFor="cadet-status-filter" className="mb-1 block text-xs font-medium text-slate-600">
                      Status
                    </label>
                    <select
                      id="cadet-status-filter"
                      value={statusFilter}
                      onChange={(e) => {
                        setStatusFilter(e.target.value);
                        setPage(1);
                      }}
                      className="h-10 w-full rounded-md border border-slate-300 bg-white px-3 text-sm text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-navy-600"
                    >
                      <option value="">All Statuses</option>
                      <option value="ACTIVE">Active</option>
                      <option value="ALUMNI">Alumni</option>
                      <option value="TRANSFERRED">Transferred</option>
                      <option value="INACTIVE">Inactive</option>
                    </select>
                  </div>
                </form>
              </search>
            </CardContent>
          </Card>

          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 id="cadets-roster-heading" className="text-base font-semibold text-navy-950">
                  Enrolled Cadets
                </h2>
                <p className="text-xs text-slate-600">
                  {cadetsQuery.data
                    ? `Showing ${cadetsQuery.data.items.length} of ${cadetsQuery.data.total} cadets`
                    : 'Unit cadet records'}
                </p>
              </div>
            </div>

            {cadetsQuery.isLoading ? (
              <CardGridSkeleton cards={6} />
            ) : cadetsQuery.isError ? (
              <Card>
                <CardContent className="p-6 text-sm text-red-700">Failed to load cadets.</CardContent>
              </Card>
            ) : (cadetsQuery.data?.items.length ?? 0) === 0 ? (
              <EmptyState
                icon={Users}
                title="No matching cadets"
                description="Enroll a cadet or clear your search and batch filters."
                action={
                  canCreateCadet ? (
                    <Button type="button" onClick={openCreateCadet}>
                      <UserPlus className="h-4 w-4" aria-hidden="true" />
                      <span>Enroll First Cadet</span>
                    </Button>
                  ) : undefined
                }
              />
            ) : (
              <>
                <div
                  role="region"
                  aria-labelledby="cadets-roster-heading"
                  className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3"
                >
                  {cadetsQuery.data?.items.map((cadet) => {
                    const pct = cadet.attendanceSummary.attendancePct;
                    return (
                      <Card key={cadet.id} className="flex flex-col justify-between transition-shadow hover:shadow-md">
                        <CardContent className="space-y-4 p-5">
                          <div className="flex items-start justify-between gap-3">
                            <div className="flex min-w-0 items-center gap-3">
                              {cadet.photoFileId ? (
                                <img
                                  src={getCadetPhotoUrl(cadet.id, cadet.photoFileId, cadet.updatedAt) ?? ''}
                                  alt={`${cadet.fullName} passport photo`}
                                  className="h-11 w-11 shrink-0 rounded-full border border-slate-200 object-cover"
                                />
                              ) : (
                                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-orange-200 bg-orange-50 text-sm font-bold text-[#d94e14]">
                                  {getInitials(cadet.fullName)}
                                </div>
                              )}
                              <div className="min-w-0">
                                <h3 className="truncate text-base font-semibold text-navy-950">
                                  {cadet.fullName}
                                </h3>
                                <p className="truncate text-xs font-medium text-slate-600">
                                  {cadet.rank}
                                  {cadet.collegeName ? ` · ${cadet.collegeName}` : ''}
                                </p>
                              </div>
                            </div>
                            <Badge variant={statusBadgeVariant(cadet.status)}>{cadet.status}</Badge>
                          </div>

                          <div className="flex flex-wrap items-center gap-1.5">
                            <Badge variant="default">{cadet.wing}</Badge>
                            <Badge variant="neutral">
                              {cadet.enrollment?.batchName ?? 'Unassigned'}
                            </Badge>
                            {cadet.division ? (
                              <Badge variant="neutral">{cadet.division}</Badge>
                            ) : null}
                          </div>

                          <dl className="space-y-1.5 rounded-md border border-slate-100 bg-slate-50 p-3 text-xs">
                            <div className="flex items-center justify-between gap-2">
                              <dt className="flex items-center gap-1 text-slate-500">
                                <Award className="h-3.5 w-3.5" aria-hidden="true" />
                                <span>Reg. No.</span>
                              </dt>
                              <dd className="font-mono font-medium text-slate-800">
                                {cadet.registrationNumber}
                              </dd>
                            </div>
                            {cadet.contactNumber ? (
                              <div className="flex items-center justify-between gap-2">
                                <dt className="flex items-center gap-1 text-slate-500">
                                  <Phone className="h-3.5 w-3.5" aria-hidden="true" />
                                  <span>Phone</span>
                                </dt>
                                <dd className="text-slate-700">{cadet.contactNumber}</dd>
                              </div>
                            ) : null}
                            <div className="space-y-1 pt-0.5">
                              <div className="flex items-center justify-between gap-2">
                                <dt className="flex items-center gap-1 text-slate-500">
                                  <ClipboardCheck className="h-3.5 w-3.5" aria-hidden="true" />
                                  <span>Attendance</span>
                                </dt>
                                <dd className="font-medium text-slate-800">
                                  {pct === null
                                    ? 'No parades yet'
                                    : `${pct}% (${cadet.attendanceSummary.attendedCount}/${cadet.attendanceSummary.totalSessions})`}
                                </dd>
                              </div>
                              {pct !== null ? (
                                <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-200">
                                  <div
                                    className={`h-full rounded-full ${
                                      pct >= 75
                                        ? 'bg-emerald-600'
                                        : pct >= 50
                                          ? 'bg-amber-500'
                                          : 'bg-red-600'
                                    }`}
                                    style={{ width: `${Math.min(100, Math.max(0, pct))}%` }}
                                  />
                                </div>
                              ) : null}
                            </div>
                          </dl>
                        </CardContent>

                        <div className="flex flex-wrap items-center justify-end gap-2 border-t border-slate-100 px-5 py-3">
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            onClick={() => openCadetDetail(cadet.id)}
                          >
                            <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>View</span>
                          </Button>
                          {canUpdateCadet ? (
                            <Button
                              type="button"
                              size="sm"
                              variant="outline"
                              onClick={() => openEditCadet(cadet)}
                            >
                              <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                              <span>Edit</span>
                            </Button>
                          ) : null}
                          {isAdmin ? (
                            <Button
                              type="button"
                              size="sm"
                              variant="outline"
                              onClick={() => {
                                setArchiveTarget(cadet);
                                archiveDialogRef.current?.showModal();
                              }}
                            >
                              <Archive className="h-3.5 w-3.5" aria-hidden="true" />
                              <span>Archive</span>
                            </Button>
                          ) : null}
                        </div>
                      </Card>
                    );
                  })}
                </div>

                {cadetsQuery.data && cadetsQuery.data.totalPages > 1 ? (
                  <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-3 text-sm">
                    <span className="text-slate-600">
                      Page {cadetsQuery.data.page} of {cadetsQuery.data.totalPages}
                    </span>
                    <div className="flex gap-2">
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        disabled={page <= 1}
                        onClick={() => setPage((p) => Math.max(1, p - 1))}
                      >
                        Previous
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        disabled={page >= cadetsQuery.data.totalPages}
                        onClick={() => setPage((p) => p + 1)}
                      >
                        Next
                      </Button>
                    </div>
                  </div>
                ) : null}
              </>
            )}
          </div>
        </div>
      ) : (
        <div role="tabpanel" aria-labelledby="tab-batches">
          <Card>
            <CardHeader>
              <CardTitle id="batches-table-title">Unit Batches</CardTitle>
              <CardDescription>
                Organize cadets by training year and division. Operators can be scoped to specific batches.
              </CardDescription>
            </CardHeader>
            <CardContent>
              {batchesQuery.isLoading ? (
                <TableSkeleton rows={4} />
              ) : batchesQuery.isError ? (
                <p className="text-sm text-red-700">Failed to load batches.</p>
              ) : (batchesQuery.data?.length ?? 0) === 0 ? (
                <EmptyState
                  icon={Layers}
                  title="No batches created yet"
                  description="Create your first academic year division batch to enroll cadets."
                />
              ) : (
                <div
                  tabIndex={0}
                  role="region"
                  aria-labelledby="batches-table-title"
                  className="stacked-table-region overflow-x-auto"
                >
                  <table className="stacked-table w-full text-left text-sm">
                    <thead>
                      <tr className="border-b border-slate-200 text-xs uppercase text-slate-500">
                        <th scope="col" className="py-2.5 pr-4">Batch Name</th>
                        <th scope="col" className="py-2.5 pr-4">Academic Year</th>
                        <th scope="col" className="py-2.5 pr-4">Division</th>
                        <th scope="col" className="py-2.5 pr-4">Active Cadets</th>
                        <th scope="col" className="py-2.5 pr-4">Parades</th>
                        <th scope="col" className="py-2.5 pr-4">Status</th>
                        {isAdmin ? <th scope="col" className="py-2.5 text-right">Actions</th> : null}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {batchesQuery.data?.map((batch) => (
                        <tr key={batch.id}>
                          <th scope="row" className="py-3 pr-4 font-medium text-slate-900">
                            {batch.name}
                          </th>
                          <td data-label="Year" className="py-3 pr-4 text-slate-700">{batch.academicYear}</td>
                          <td data-label="Division" className="py-3 pr-4 text-slate-700">{batch.division}</td>
                          <td data-label="Cadets" className="py-3 pr-4 text-slate-700">{batch.activeCadetCount}</td>
                          <td data-label="Parades" className="py-3 pr-4 text-slate-700">{batch.paradeSessionCount}</td>
                          <td data-label="Status" className="py-3 pr-4">
                            <Badge variant={batch.status === 'ACTIVE' ? 'success' : 'neutral'}>
                              {batch.status}
                            </Badge>
                          </td>
                          {isAdmin ? (
                            <td data-label="Actions" className="py-3 text-right">
                              <div className="flex flex-wrap justify-end gap-2">
                                <Button
                                  type="button"
                                  size="sm"
                                  variant="outline"
                                  onClick={() => openEditBatch(batch)}
                                >
                                  <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                                  <span>Edit</span>
                                </Button>
                                <Button
                                  type="button"
                                  size="sm"
                                  variant="outline"
                                  disabled={batch.activeCadetCount > 0 || deleteBatchMutation.isPending}
                                  title={
                                    batch.activeCadetCount > 0
                                      ? 'Transfer or archive active cadets first'
                                      : 'Delete batch'
                                  }
                                  onClick={() => deleteBatchMutation.mutate(batch.id)}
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
        </div>
      )}

      {/* Enroll / Edit Cadet Dialog */}
      <dialog
        ref={cadetDialogRef}
        aria-labelledby="cadet-dialog-title"
        className="w-full max-w-2xl rounded-lg border border-slate-200 bg-white p-0 shadow-xl backdrop:bg-slate-900/50"
      >
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
          <h1 id="cadet-dialog-title" className="text-base font-semibold text-navy-950">
            {editingCadet ? `Edit Cadet — ${editingCadet.fullName}` : 'Enroll New Cadet'}
          </h1>
          <button
            type="button"
            onClick={() => cadetDialogRef.current?.close()}
            className="rounded p-1 text-slate-500 hover:bg-slate-100"
            aria-label="Close cadet form"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <form method="POST" onSubmit={cadetForm.handleSubmit(onCadetSubmit)} noValidate className="max-h-[82vh] space-y-4 overflow-y-auto p-5">
          {dialogError ? (
            <div role="alert" className="rounded-md border border-red-200 bg-red-50 p-3 text-xs text-red-800">
              {dialogError}
            </div>
          ) : null}

          <div className="flex flex-wrap items-center gap-4 rounded-lg border border-slate-200 bg-slate-50/80 p-3.5">
            {passportPreview ? (
              <img
                src={passportPreview}
                alt="Cadet passport preview"
                className="h-20 w-16 shrink-0 rounded-md border border-slate-300 object-cover bg-white"
              />
            ) : (
              <div className="flex h-20 w-16 shrink-0 flex-col items-center justify-center rounded-md border border-dashed border-slate-300 bg-white text-[11px] text-slate-400">
                <Camera className="mb-1 h-4 w-4" aria-hidden="true" />
                <span>Photo</span>
              </div>
            )}
            <div className="min-w-0 flex-1 space-y-1.5">
              <label htmlFor="cadet-passport-photo" className="block text-sm font-medium text-slate-800">
                Passport Size Image
              </label>
              <div className="flex flex-wrap items-center gap-2">
                <input
                  ref={passportInputRef}
                  id="cadet-passport-photo"
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  onChange={(e) => handlePassportFileChange(e.target.files?.[0] ?? null)}
                  className="block w-full max-w-xs text-xs text-slate-600 file:mr-2.5 file:rounded-md file:border file:border-slate-300 file:bg-white file:px-2.5 file:py-1.5 file:text-xs file:font-medium file:text-slate-700 hover:file:bg-slate-50"
                />
                {passportPreview ? (
                  <Button type="button" size="sm" variant="outline" onClick={clearPassportPhoto}>
                    Remove
                  </Button>
                ) : null}
              </div>
              <p className="text-[11px] text-slate-500">PNG, JPG, or WEBP up to 5 MB.</p>
              {photoError ? <p className="text-xs text-red-700">{photoError}</p> : null}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="cadet-reg" className="mb-1 block text-sm font-medium text-slate-800">
                Registration Number <span aria-hidden="true">*</span>
              </label>
              <Input
                id="cadet-reg"
                autoFocus={!editingCadet}
                disabled={Boolean(editingCadet)}
                autoCapitalize="characters"
                spellCheck={false}
                required
                aria-invalid={cadetForm.formState.errors.registrationNumber ? 'true' : 'false'}
                aria-describedby={cadetForm.formState.errors.registrationNumber ? 'cadet-reg-err' : undefined}
                {...cadetForm.register('registrationNumber')}
              />
              {cadetForm.formState.errors.registrationNumber ? (
                <p id="cadet-reg-err" className="mt-1 text-xs text-red-700">
                  {cadetForm.formState.errors.registrationNumber.message}
                </p>
              ) : null}
            </div>

            <div>
              <label htmlFor="cadet-name" className="mb-1 block text-sm font-medium text-slate-800">
                Full Name <span aria-hidden="true">*</span>
              </label>
              <Input
                id="cadet-name"
                autoFocus={Boolean(editingCadet)}
                required
                aria-invalid={cadetForm.formState.errors.fullName ? 'true' : 'false'}
                aria-describedby={cadetForm.formState.errors.fullName ? 'cadet-name-err' : undefined}
                {...cadetForm.register('fullName')}
              />
              {cadetForm.formState.errors.fullName ? (
                <p id="cadet-name-err" className="mt-1 text-xs text-red-700">
                  {cadetForm.formState.errors.fullName.message}
                </p>
              ) : null}
            </div>

            <div>
              <label htmlFor="cadet-wing" className="mb-1 block text-sm font-medium text-slate-800">
                NCC Wing <span aria-hidden="true">*</span>
              </label>
              <select
                id="cadet-wing"
                className="h-10 w-full rounded-md border border-slate-300 bg-white px-3 text-sm text-slate-900"
                {...cadetForm.register('wing')}
              >
                <option value="ARMY">Army</option>
                <option value="NAVAL">Naval</option>
                <option value="AIR">Air</option>
              </select>
            </div>

            <div>
              <label htmlFor="cadet-rank" className="mb-1 block text-sm font-medium text-slate-800">
                Rank <span aria-hidden="true">*</span>
              </label>
              <Input id="cadet-rank" required {...cadetForm.register('rank')} />
            </div>

            <div>
              <label htmlFor="cadet-division" className="mb-1 block text-sm font-medium text-slate-800">
                Division
              </label>
              <Input id="cadet-division" placeholder="Senior Division / Senior Wing" {...cadetForm.register('division')} />
            </div>

            <div>
              <label htmlFor="cadet-batch" className="mb-1 block text-sm font-medium text-slate-800">
                Assigned Batch
              </label>
              <select
                id="cadet-batch"
                className="h-10 w-full rounded-md border border-slate-300 bg-white px-3 text-sm text-slate-900"
                {...cadetForm.register('batchId')}
              >
                <option value="">Unassigned</option>
                {activeBatches.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name} ({b.academicYear})
                  </option>
                ))}
              </select>
            </div>

            {editingCadet ? (
              <div>
                <label htmlFor="cadet-status" className="mb-1 block text-sm font-medium text-slate-800">
                  Cadet Status
                </label>
                <select
                  id="cadet-status"
                  className="h-10 w-full rounded-md border border-slate-300 bg-white px-3 text-sm text-slate-900"
                  {...cadetForm.register('status')}
                >
                  <option value="ACTIVE">Active</option>
                  <option value="ALUMNI">Alumni</option>
                  <option value="TRANSFERRED">Transferred</option>
                  <option value="INACTIVE">Inactive</option>
                </select>
              </div>
            ) : null}

            <div>
              <label htmlFor="cadet-phone" className="mb-1 block text-sm font-medium text-slate-800">
                Contact Number
              </label>
              <Input id="cadet-phone" type="tel" autoComplete="tel" {...cadetForm.register('contactNumber')} />
            </div>

            <div>
              <label htmlFor="cadet-email" className="mb-1 block text-sm font-medium text-slate-800">
                Email
              </label>
              <Input
                id="cadet-email"
                type="email"
                autoComplete="email"
                aria-invalid={cadetForm.formState.errors.email ? 'true' : 'false'}
                {...cadetForm.register('email')}
              />
              {cadetForm.formState.errors.email ? (
                <p className="mt-1 text-xs text-red-700">{cadetForm.formState.errors.email.message}</p>
              ) : null}
            </div>

            <div>
              <label htmlFor="cadet-blood" className="mb-1 block text-sm font-medium text-slate-800">
                Blood Group
              </label>
              <Input id="cadet-blood" placeholder="O+, A+, etc." {...cadetForm.register('bloodGroup')} />
            </div>

            <div>
              <label htmlFor="cadet-guardian" className="mb-1 block text-sm font-medium text-slate-800">
                Guardian Name
              </label>
              <Input id="cadet-guardian" {...cadetForm.register('guardianName')} />
            </div>

            <div>
              <label htmlFor="cadet-guardian-phone" className="mb-1 block text-sm font-medium text-slate-800">
                Guardian Contact
              </label>
              <Input id="cadet-guardian-phone" type="tel" {...cadetForm.register('guardianContact')} />
            </div>

            <div className="sm:col-span-2">
              <label htmlFor="cadet-college" className="mb-1 block text-sm font-medium text-slate-800">
                College Name
              </label>
              <Input
                id="cadet-college"
                placeholder="e.g., Model Institute of Technology, Pune"
                {...cadetForm.register('collegeName')}
              />
              {cadetForm.formState.errors.collegeName ? (
                <p className="mt-1 text-xs text-red-700">{cadetForm.formState.errors.collegeName.message}</p>
              ) : null}
            </div>

            <div className="sm:col-span-2">
              <label htmlFor="cadet-address" className="mb-1 block text-sm font-medium text-slate-800">
                Address
              </label>
              <textarea
                id="cadet-address"
                rows={2}
                placeholder="Residential address with city and PIN code"
                className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-navy-600"
                {...cadetForm.register('address')}
              />
              {cadetForm.formState.errors.address ? (
                <p className="mt-1 text-xs text-red-700">{cadetForm.formState.errors.address.message}</p>
              ) : null}
            </div>
          </div>

          <div className="flex justify-end gap-2 border-t border-slate-100 pt-4">
            <Button type="button" variant="outline" onClick={() => cadetDialogRef.current?.close()}>
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={createCadetMutation.isPending || updateCadetMutation.isPending}
            >
              {editingCadet ? 'Save Changes' : 'Enroll Cadet'}
            </Button>
          </div>
        </form>
      </dialog>

      {/* Cadet Detail Dialog */}
      <dialog
        ref={detailDialogRef}
        aria-labelledby="cadet-detail-title"
        className="w-full max-w-2xl rounded-lg border border-slate-200 bg-white p-0 shadow-xl backdrop:bg-slate-900/50"
      >
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
          <h1 id="cadet-detail-title" className="text-base font-semibold text-navy-950">
            Cadet Profile
          </h1>
          <button
            type="button"
            onClick={() => detailDialogRef.current?.close()}
            className="rounded p-1 text-slate-500 hover:bg-slate-100"
            aria-label="Close cadet profile"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="space-y-4 p-5 text-sm">
          {detailQuery.isLoading ? (
            <p className="text-slate-600">Loading profile...</p>
          ) : detailQuery.isError || !detailQuery.data ? (
            <p className="text-red-700">Unable to load cadet profile.</p>
          ) : (
            <>
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-3">
                <div className="flex items-center gap-3">
                  {detailQuery.data.photoFileId ? (
                    <img
                      src={getCadetPhotoUrl(detailQuery.data.id, detailQuery.data.photoFileId, detailQuery.data.updatedAt) ?? ''}
                      alt={`${detailQuery.data.fullName} passport photo`}
                      className="h-16 w-14 shrink-0 rounded-md border border-slate-200 object-cover"
                    />
                  ) : null}
                  <div>
                    <h2 className="text-lg font-bold text-navy-950">{detailQuery.data.fullName}</h2>
                    <p className="font-mono text-xs text-slate-600">
                      {detailQuery.data.registrationNumber} · {detailQuery.data.rank}
                    </p>
                  </div>
                </div>
                <Badge variant={statusBadgeVariant(detailQuery.data.status)}>
                  {detailQuery.data.status}
                </Badge>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <span className="text-xs font-medium text-slate-500">Wing / Division</span>
                  <p className="text-slate-900">
                    {detailQuery.data.wing} {detailQuery.data.division ? `· ${detailQuery.data.division}` : ''}
                  </p>
                </div>
                <div>
                  <span className="text-xs font-medium text-slate-500">College Name</span>
                  <p className="text-slate-900">{detailQuery.data.collegeName || '—'}</p>
                </div>
                <div>
                  <span className="text-xs font-medium text-slate-500">Contact</span>
                  <p className="text-slate-900">
                    {detailQuery.data.contactNumber || '—'} {detailQuery.data.email ? `· ${detailQuery.data.email}` : ''}
                  </p>
                </div>
                <div>
                  <span className="text-xs font-medium text-slate-500">Guardian</span>
                  <p className="text-slate-900">
                    {detailQuery.data.guardianName || '—'}{' '}
                    {detailQuery.data.guardianContact ? `(${detailQuery.data.guardianContact})` : ''}
                  </p>
                </div>
                <div>
                  <span className="text-xs font-medium text-slate-500">Blood Group</span>
                  <p className="text-slate-900">{detailQuery.data.bloodGroup || '—'}</p>
                </div>
                <div className="sm:col-span-2">
                  <span className="text-xs font-medium text-slate-500">Address</span>
                  <p className="text-slate-900">{detailQuery.data.address || '—'}</p>
                </div>
              </div>

              <div>
                <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Batch Enrollment History
                </h3>
                <ul className="space-y-1.5">
                  {detailQuery.data.enrollments.map((enr) => (
                    <li
                      key={enr.id}
                      className="flex items-center justify-between rounded-md border border-slate-100 bg-slate-50 px-3 py-2"
                    >
                      <span>
                        {enr.batch ? `${enr.batch.name} (${enr.batch.academicYear})` : 'Unit Enrollment'}
                      </span>
                      <Badge variant={enr.status === 'ACTIVE' ? 'success' : 'neutral'}>
                        {enr.status}
                      </Badge>
                    </li>
                  ))}
                </ul>
              </div>

              <div>
                <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Recent Parade Attendance
                </h3>
                {detailQuery.data.recentAttendance.length === 0 ? (
                  <p className="text-slate-500">No parade attendance marked yet.</p>
                ) : (
                  <ul className="space-y-1.5">
                    {detailQuery.data.recentAttendance.map((att) => (
                      <li
                        key={att.id}
                        className="flex items-center justify-between rounded-md border border-slate-100 px-3 py-2"
                      >
                        <div>
                          <p className="font-medium text-slate-900">{att.paradeSession.title}</p>
                          <p className="text-xs text-slate-500">
                            {new Date(att.paradeSession.sessionDate).toLocaleDateString()}
                          </p>
                        </div>
                        <Badge
                          variant={
                            att.status === 'PRESENT'
                              ? 'success'
                              : att.status === 'ABSENT'
                                ? 'danger'
                                : 'warning'
                          }
                        >
                          {att.status}
                        </Badge>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </>
          )}
        </div>
      </dialog>

      {/* Archive Cadet Confirmation Dialog */}
      <dialog
        ref={archiveDialogRef}
        aria-labelledby="archive-cadet-title"
        className="w-full max-w-md rounded-lg border border-slate-200 bg-white p-0 shadow-xl backdrop:bg-slate-900/50"
      >
        <div className="p-5">
          <h1 id="archive-cadet-title" className="text-base font-semibold text-navy-950">
            Archive Cadet Record?
          </h1>
          <p className="mt-2 text-sm text-slate-600">
            {archiveTarget
              ? `This will mark ${archiveTarget.fullName} (${archiveTarget.registrationNumber}) as inactive and close their active batch enrollment.`
              : ''}
          </p>
          <div className="mt-5 flex justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              autoFocus
              onClick={() => archiveDialogRef.current?.close()}
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="destructive"
              disabled={archiveCadetMutation.isPending}
              onClick={() => {
                if (archiveTarget) archiveCadetMutation.mutate(archiveTarget.id);
              }}
            >
              Archive Cadet
            </Button>
          </div>
        </div>
      </dialog>

      {/* Create / Edit Batch Dialog */}
      <dialog
        ref={batchDialogRef}
        aria-labelledby="batch-dialog-title"
        className="w-full max-w-md rounded-lg border border-slate-200 bg-white p-0 shadow-xl backdrop:bg-slate-900/50"
      >
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
          <h1 id="batch-dialog-title" className="text-base font-semibold text-navy-950">
            {editingBatch ? `Edit Batch — ${editingBatch.name}` : 'Create Unit Batch'}
          </h1>
          <button
            type="button"
            onClick={() => batchDialogRef.current?.close()}
            className="rounded p-1 text-slate-500 hover:bg-slate-100"
            aria-label="Close batch form"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <form method="POST" onSubmit={batchForm.handleSubmit(onBatchSubmit)} noValidate className="space-y-4 p-5">
          <div>
            <label htmlFor="batch-name" className="mb-1 block text-sm font-medium text-slate-800">
              Batch Name <span aria-hidden="true">*</span>
            </label>
            <Input
              id="batch-name"
              autoFocus
              placeholder="e.g., SD Army Alpha"
              required
              aria-invalid={batchForm.formState.errors.name ? 'true' : 'false'}
              {...batchForm.register('name')}
            />
            {batchForm.formState.errors.name ? (
              <p className="mt-1 text-xs text-red-700">{batchForm.formState.errors.name.message}</p>
            ) : null}
          </div>

          <div>
            <label htmlFor="batch-year" className="mb-1 block text-sm font-medium text-slate-800">
              Academic Year <span aria-hidden="true">*</span>
            </label>
            <Input
              id="batch-year"
              placeholder="e.g., 2026-27"
              required
              aria-invalid={batchForm.formState.errors.academicYear ? 'true' : 'false'}
              {...batchForm.register('academicYear')}
            />
            {batchForm.formState.errors.academicYear ? (
              <p className="mt-1 text-xs text-red-700">{batchForm.formState.errors.academicYear.message}</p>
            ) : null}
          </div>

          <div>
            <label htmlFor="batch-division" className="mb-1 block text-sm font-medium text-slate-800">
              Division <span aria-hidden="true">*</span>
            </label>
            <Input
              id="batch-division"
              placeholder="e.g., Senior Division"
              required
              aria-invalid={batchForm.formState.errors.division ? 'true' : 'false'}
              {...batchForm.register('division')}
            />
            {batchForm.formState.errors.division ? (
              <p className="mt-1 text-xs text-red-700">{batchForm.formState.errors.division.message}</p>
            ) : null}
          </div>

          {editingBatch ? (
            <div>
              <label htmlFor="batch-status" className="mb-1 block text-sm font-medium text-slate-800">
                Status
              </label>
              <select
                id="batch-status"
                className="h-10 w-full rounded-md border border-slate-300 bg-white px-3 text-sm text-slate-900"
                {...batchForm.register('status')}
              >
                <option value="ACTIVE">Active</option>
                <option value="ARCHIVED">Archived</option>
              </select>
            </div>
          ) : null}

          <div className="flex justify-end gap-2 border-t border-slate-100 pt-4">
            <Button type="button" variant="outline" onClick={() => batchDialogRef.current?.close()}>
              Cancel
            </Button>
            <Button type="submit" disabled={saveBatchMutation.isPending}>
              {editingBatch ? 'Save Batch' : 'Create Batch'}
            </Button>
          </div>
        </form>
      </dialog>
    </div>
  );
}
