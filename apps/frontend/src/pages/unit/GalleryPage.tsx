import { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  CalendarDays,
  Check,
  ExternalLink,
  Eye,
  EyeOff,
  FolderPlus,
  Globe,
  Image as ImageIcon,
  Pencil,
  Plus,
  Search,
  Star,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { useAuth } from '@/hooks/useAuth';
import { apiRequest, ApiClientError } from '@/services/api';
import { WebsiteSettingsResponse } from '@/types/website';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { Input } from '@/components/ui/input';
import { CardGridSkeleton } from '@/components/ui/skeleton';

interface AdminGalleryImage {
  id: string;
  fileMetadataId: string;
  caption: string | null;
  isPublic: boolean;
  sortOrder: number;
  url: string | null;
}

interface AdminGalleryAlbum {
  id: string;
  slug: string | null;
  title: string;
  description: string | null;
  category: string;
  eventDate: string | null;
  coverImageFileId: string | null;
  coverUrl: string | null;
  isPublic: boolean;
  isFeatured: boolean;
  images: AdminGalleryImage[];
}

const PRESET_CATEGORIES = [
  'Parade',
  'Camps',
  'Training',
  'Events',
  'Social Service',
  'Awards',
];

const ALLOWED_IMAGE_MIMES = new Set(['image/png', 'image/jpeg', 'image/webp']);
const MAX_IMAGE_BYTES = 5 * 1024 * 1024;

function readAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () =>
      typeof reader.result === 'string' ? resolve(reader.result) : reject(new Error('Failed to read image'));
    reader.onerror = () => reject(new Error('Failed to read image'));
    reader.readAsDataURL(file);
  });
}

function isOutsideDialogBounds(dialog: HTMLDialogElement, clientX: number, clientY: number) {
  const rect = dialog.getBoundingClientRect();
  return (
    clientX < rect.left ||
    clientX > rect.right ||
    clientY < rect.top ||
    clientY > rect.bottom
  );
}

export function GalleryPage() {
  const { user, hasPermission } = useAuth();
  const queryClient = useQueryClient();

  const isAdmin = user?.role === 'ADMIN';
  const canUpload = isAdmin || hasPermission('gallery.upload');

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'published' | 'draft'>('all');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(
    null,
  );

  // Album create/edit modal state
  const [editingAlbum, setEditingAlbum] = useState<AdminGalleryAlbum | null>(null);
  const [albumTitle, setAlbumTitle] = useState('');
  const [albumCategory, setAlbumCategory] = useState('Events');
  const [albumEventDate, setAlbumEventDate] = useState('');
  const [albumDescription, setAlbumDescription] = useState('');
  const [albumIsPublic, setAlbumIsPublic] = useState(true);
  const [albumIsFeatured, setAlbumIsFeatured] = useState(false);
  const [albumDialogError, setAlbumDialogError] = useState<string | null>(null);

  // Delete confirmation & caption edit state
  const [deleteTargetAlbum, setDeleteTargetAlbum] = useState<AdminGalleryAlbum | null>(null);
  const [editingImage, setEditingImage] = useState<AdminGalleryImage | null>(null);
  const [imageCaptionDraft, setImageCaptionDraft] = useState('');
  const [previewPhoto, setPreviewPhoto] = useState<{ url: string; caption: string | null } | null>(
    null,
  );
  const [uploadingAlbumId, setUploadingAlbumId] = useState<string | null>(null);

  const albumDialogRef = useRef<HTMLDialogElement>(null);
  const deleteDialogRef = useRef<HTMLDialogElement>(null);
  const captionDialogRef = useRef<HTMLDialogElement>(null);
  const previewDialogRef = useRef<HTMLDialogElement>(null);
  const pointerDownOutsidePreview = useRef(false);

  const galleryQuery = useQuery({
    queryKey: ['website-gallery'],
    queryFn: () => apiRequest<AdminGalleryAlbum[]>('/website/gallery'),
  });

  const websiteSettingsQuery = useQuery({
    queryKey: ['website-settings'],
    queryFn: () => apiRequest<WebsiteSettingsResponse>('/website/settings'),
    enabled: isAdmin,
  });

  const invalidateGallery = () => {
    void queryClient.invalidateQueries({ queryKey: ['website-gallery'] });
    void queryClient.invalidateQueries({ queryKey: ['website-settings'] });
    void queryClient.invalidateQueries({ queryKey: ['public-gallery'] });
    void queryClient.invalidateQueries({ queryKey: ['public-gallery-album'] });
    void queryClient.invalidateQueries({ queryKey: ['public-unit-portal'] });
  };

  const saveAlbumMutation = useMutation({
    mutationFn: () => {
      const payload = {
        title: albumTitle.trim(),
        category: albumCategory.trim() || 'Events',
        description: albumDescription.trim() || null,
        eventDate: albumEventDate || null,
        ...(isAdmin ? { isPublic: albumIsPublic, isFeatured: albumIsFeatured } : {}),
      };

      return apiRequest<AdminGalleryAlbum>(
        editingAlbum
          ? `/website/gallery/albums/${editingAlbum.id}`
          : '/website/gallery/albums',
        {
          method: editingAlbum ? 'PATCH' : 'POST',
          body: JSON.stringify(payload),
        },
      );
    },
    onSuccess: (saved) => {
      invalidateGallery();
      albumDialogRef.current?.close();
      setEditingAlbum(null);
      setAlbumDialogError(null);
      setFeedback({
        type: 'success',
        message: editingAlbum
          ? `Updated album "${saved.title}".`
          : `Created album "${saved.title}".`,
      });
    },
    onError: (err) => {
      const msg = err instanceof ApiClientError ? err.message : 'Unable to save album.';
      setAlbumDialogError(msg);
      setFeedback({ type: 'error', message: msg });
    },
  });

  const updateAlbumQuickMutation = useMutation({
    mutationFn: ({
      id,
      patch,
    }: {
      id: string;
      patch: { isPublic?: boolean; isFeatured?: boolean; coverImageFileId?: string | null };
    }) =>
      apiRequest<AdminGalleryAlbum>(`/website/gallery/albums/${id}`, {
        method: 'PATCH',
        body: JSON.stringify(patch),
      }),
    onSuccess: (updated, vars) => {
      invalidateGallery();
      if (vars.patch.isPublic !== undefined) {
        setFeedback({
          type: 'success',
          message: updated.isPublic
            ? `Published "${updated.title}" to your unit's public website.`
            : `Moved "${updated.title}" back to draft (hidden from public website).`,
        });
      } else if (vars.patch.coverImageFileId !== undefined) {
        setFeedback({
          type: 'success',
          message: `Updated cover photo for "${updated.title}".`,
        });
      } else if (vars.patch.isFeatured !== undefined) {
        setFeedback({
          type: 'success',
          message: updated.isFeatured
            ? `Marked "${updated.title}" as featured.`
            : `Removed featured status from "${updated.title}".`,
        });
      }
    },
    onError: (err) => {
      setFeedback({
        type: 'error',
        message: err instanceof ApiClientError ? err.message : 'Unable to update album.',
      });
    },
  });

  const deleteAlbumMutation = useMutation({
    mutationFn: (id: string) =>
      apiRequest<{ deleted: boolean }>(`/website/gallery/albums/${id}`, { method: 'DELETE' }),
    onSuccess: () => {
      invalidateGallery();
      deleteDialogRef.current?.close();
      setDeleteTargetAlbum(null);
      setFeedback({ type: 'success', message: 'Album deleted from unit gallery.' });
    },
    onError: (err) => {
      setFeedback({
        type: 'error',
        message: err instanceof ApiClientError ? err.message : 'Unable to delete album.',
      });
    },
  });

  const uploadPhotosMutation = useMutation({
    mutationFn: async ({ albumId, files }: { albumId: string; files: FileList }) => {
      const list = Array.from(files);
      for (const file of list) {
        if (!ALLOWED_IMAGE_MIMES.has(file.type)) {
          throw new Error(`Unsupported image type for "${file.name}". Use PNG, JPG, or WEBP.`);
        }
        if (file.size > MAX_IMAGE_BYTES) {
          throw new Error(`"${file.name}" exceeds the 5 MB per-photo limit.`);
        }
      }

      setUploadingAlbumId(albumId);
      try {
        for (const file of list) {
          const contentBase64 = await readAsDataUrl(file);
          const cleanCaption = file.name.replace(/\.[^.]+$/, '').replace(/[-_]+/g, ' ');
          await apiRequest(`/website/gallery/albums/${albumId}/images`, {
            method: 'POST',
            body: JSON.stringify({
              fileName: file.name,
              mimeType: file.type || 'image/jpeg',
              contentBase64,
              caption: cleanCaption,
              isPublic: true,
            }),
          });
        }
        return list.length;
      } finally {
        setUploadingAlbumId(null);
      }
    },
    onSuccess: (count) => {
      invalidateGallery();
      setFeedback({
        type: 'success',
        message: `Uploaded ${count} ${count === 1 ? 'photo' : 'photos'} to the album.`,
      });
    },
    onError: (err) => {
      setFeedback({
        type: 'error',
        message:
          err instanceof ApiClientError
            ? err.message
            : err instanceof Error
              ? err.message
              : 'Unable to upload photos.',
      });
    },
  });

  const updateImageMutation = useMutation({
    mutationFn: ({
      imageId,
      patch,
    }: {
      imageId: string;
      patch: { caption?: string | null; isPublic?: boolean };
    }) =>
      apiRequest(`/website/gallery/images/${imageId}`, {
        method: 'PATCH',
        body: JSON.stringify(patch),
      }),
    onSuccess: () => {
      invalidateGallery();
      captionDialogRef.current?.close();
      setEditingImage(null);
      setFeedback({ type: 'success', message: 'Photo updated.' });
    },
    onError: (err) => {
      setFeedback({
        type: 'error',
        message: err instanceof ApiClientError ? err.message : 'Unable to update photo.',
      });
    },
  });

  const deleteImageMutation = useMutation({
    mutationFn: (imageId: string) =>
      apiRequest(`/website/gallery/images/${imageId}`, { method: 'DELETE' }),
    onSuccess: () => {
      invalidateGallery();
      setFeedback({ type: 'success', message: 'Photo removed from album.' });
    },
    onError: (err) => {
      setFeedback({
        type: 'error',
        message: err instanceof ApiClientError ? err.message : 'Unable to delete photo.',
      });
    },
  });

  const openCreateAlbum = () => {
    setFeedback(null);
    setAlbumDialogError(null);
    setEditingAlbum(null);
    setAlbumTitle('');
    setAlbumCategory('Events');
    setAlbumEventDate(new Date().toISOString().slice(0, 10));
    setAlbumDescription('');
    setAlbumIsPublic(true);
    setAlbumIsFeatured(false);
    albumDialogRef.current?.showModal();
  };

  const openEditAlbum = (album: AdminGalleryAlbum) => {
    setFeedback(null);
    setAlbumDialogError(null);
    setEditingAlbum(album);
    setAlbumTitle(album.title);
    setAlbumCategory(album.category);
    setAlbumEventDate(album.eventDate ? album.eventDate.slice(0, 10) : '');
    setAlbumDescription(album.description ?? '');
    setAlbumIsPublic(album.isPublic);
    setAlbumIsFeatured(album.isFeatured);
    albumDialogRef.current?.showModal();
  };

  const openCaptionEditor = (img: AdminGalleryImage) => {
    setEditingImage(img);
    setImageCaptionDraft(img.caption ?? '');
    captionDialogRef.current?.showModal();
  };

  const albums = galleryQuery.data ?? [];
  const totalPhotos = albums.reduce((sum, a) => sum + a.images.length, 0);
  const publishedCount = albums.filter((a) => a.isPublic).length;
  const draftCount = albums.length - publishedCount;

  const availableCategories = Array.from(
    new Set([...PRESET_CATEGORIES, ...albums.map((a) => a.category).filter(Boolean)]),
  );

  const filteredAlbums = albums.filter((album) => {
    if (statusFilter === 'published' && !album.isPublic) return false;
    if (statusFilter === 'draft' && album.isPublic) return false;
    if (categoryFilter && album.category.toLowerCase() !== categoryFilter.toLowerCase()) return false;
    if (search.trim()) {
      const q = search.trim().toLowerCase();
      const matchTitle = album.title.toLowerCase().includes(q);
      const matchCat = album.category.toLowerCase().includes(q);
      const matchDesc = (album.description ?? '').toLowerCase().includes(q);
      if (!matchTitle && !matchCat && !matchDesc) return false;
    }
    return true;
  });

  const unitSlug = websiteSettingsQuery.data?.unit?.slug ?? user?.unitSlug ?? null;
  const websiteStatus = websiteSettingsQuery.data?.status;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-bold text-navy-950">Unit Photo Gallery</h1>
          <p className="text-sm text-slate-600">
            Manage albums and photographs for {user?.unitName ?? 'your NCC unit'}. Publishing an
            album updates your unit&apos;s public gallery automatically.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {unitSlug ? (
            <Link
              to={`/u/${unitSlug}/gallery`}
              target="_blank"
              rel="noreferrer"
              className="inline-flex h-10 items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 text-sm font-medium text-slate-800 transition-colors hover:bg-slate-50"
            >
              <ExternalLink className="h-4 w-4 text-slate-500" aria-hidden="true" />
              <span>View Public Gallery</span>
            </Link>
          ) : null}
          {canUpload ? (
            <Button type="button" onClick={openCreateAlbum}>
              <FolderPlus className="h-4 w-4" aria-hidden="true" />
              <span>Create Album</span>
            </Button>
          ) : null}
        </div>
      </div>

      {/* Portal status callout */}
      {isAdmin && websiteStatus && websiteStatus !== 'PUBLISHED' ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50/80 px-4 py-3 text-sm text-amber-950">
          <div className="flex items-center gap-2.5">
            <Globe className="h-4 w-4 shrink-0 text-amber-700" aria-hidden="true" />
            <span>
              Your unit&apos;s public website is currently <strong>{websiteStatus}</strong>. Published
              albums will become visible to visitors once your website is published.
            </span>
          </div>
          <Link to="/admin/website">
            <Button type="button" size="sm" variant="outline">
              Open Website Portal
            </Button>
          </Link>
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

      {/* Summary metrics */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Card>
          <CardContent className="p-4">
            <p className="text-xs font-medium text-slate-500">Total Albums</p>
            <p className="mt-1 text-2xl font-bold tabular-nums text-navy-950">{albums.length}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs font-medium text-slate-500">Published Albums</p>
            <p className="mt-1 text-2xl font-bold tabular-nums text-emerald-700">
              {publishedCount}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs font-medium text-slate-500">Draft Albums</p>
            <p className="mt-1 text-2xl font-bold tabular-nums text-slate-700">{draftCount}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs font-medium text-slate-500">Total Photos</p>
            <p className="mt-1 text-2xl font-bold tabular-nums text-[#d94e14]">{totalPhotos}</p>
          </CardContent>
        </Card>
      </div>

      {/* Filters */}
      <Card>
        <CardContent className="pt-5">
          <search>
            <form
              onSubmit={(e) => e.preventDefault()}
              className="grid grid-cols-1 gap-3 sm:grid-cols-4"
            >
              <div className="sm:col-span-2">
                <label htmlFor="gal-search" className="mb-1 block text-xs font-medium text-slate-600">
                  Search Albums
                </label>
                <div className="relative">
                  <Search
                    className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400"
                    aria-hidden="true"
                  />
                  <Input
                    id="gal-search"
                    type="search"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Album title, category, or description..."
                    className="pl-9"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="gal-status" className="mb-1 block text-xs font-medium text-slate-600">
                  Visibility
                </label>
                <select
                  id="gal-status"
                  value={statusFilter}
                  onChange={(e) =>
                    setStatusFilter(e.target.value as 'all' | 'published' | 'draft')
                  }
                  className="h-10 w-full rounded-md border border-slate-300 bg-white px-3 text-sm text-slate-900"
                >
                  <option value="all">All Albums</option>
                  <option value="published">Published on Website</option>
                  <option value="draft">Drafts Only</option>
                </select>
              </div>

              <div>
                <label htmlFor="gal-cat" className="mb-1 block text-xs font-medium text-slate-600">
                  Category
                </label>
                <select
                  id="gal-cat"
                  value={categoryFilter}
                  onChange={(e) => setCategoryFilter(e.target.value)}
                  className="h-10 w-full rounded-md border border-slate-300 bg-white px-3 text-sm text-slate-900"
                >
                  <option value="">All Categories</option>
                  {availableCategories.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </div>
            </form>
          </search>
        </CardContent>
      </Card>

      {/* Albums list */}
      {galleryQuery.isLoading ? (
        <CardGridSkeleton cards={4} />
      ) : galleryQuery.isError ? (
        <Card>
          <CardContent className="p-6 text-sm text-red-700">
            Unable to load unit gallery albums.
          </CardContent>
        </Card>
      ) : filteredAlbums.length === 0 ? (
        <EmptyState
          icon={ImageIcon}
          title={albums.length === 0 ? 'No gallery albums yet' : 'No matching albums'}
          description={
            albums.length === 0
              ? 'Create your first photo album to showcase parades, camps, and unit achievements.'
              : 'Try clearing your search or category filter.'
          }
          action={
            canUpload && albums.length === 0 ? (
              <Button type="button" onClick={openCreateAlbum}>
                <FolderPlus className="h-4 w-4" aria-hidden="true" />
                <span>Create First Album</span>
              </Button>
            ) : undefined
          }
        />
      ) : (
        <div className="space-y-5">
          {filteredAlbums.map((album) => {
            const isUploadingThis = uploadingAlbumId === album.id;
            return (
              <Card key={album.id} className="overflow-hidden">
                <CardHeader className="flex flex-col gap-4 border-b border-slate-100 bg-slate-50/60 sm:flex-row sm:items-start sm:justify-between">
                  <div className="flex min-w-0 items-start gap-4">
                    {album.coverUrl ? (
                      <img
                        src={album.coverUrl}
                        alt={`${album.title} cover`}
                        className="h-16 w-24 shrink-0 rounded-lg border border-slate-200 object-cover bg-white"
                      />
                    ) : (
                      <div className="flex h-16 w-24 shrink-0 items-center justify-center rounded-lg border border-dashed border-slate-300 bg-white text-slate-400">
                        <ImageIcon className="h-6 w-6" aria-hidden="true" />
                      </div>
                    )}
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <CardTitle className="text-base">{album.title}</CardTitle>
                        <Badge variant="default">{album.category}</Badge>
                        <Badge variant={album.isPublic ? 'success' : 'neutral'}>
                          {album.isPublic ? 'Published' : 'Draft'}
                        </Badge>
                        {album.isFeatured ? (
                          <Badge variant="warning">Featured</Badge>
                        ) : null}
                      </div>
                      <CardDescription className="flex flex-wrap items-center gap-3 text-xs">
                        <span>{album.images.length} photos</span>
                        {album.eventDate ? (
                          <span className="inline-flex items-center gap-1">
                            <CalendarDays className="h-3.5 w-3.5" aria-hidden="true" />
                            {new Date(album.eventDate).toLocaleDateString()}
                          </span>
                        ) : null}
                      </CardDescription>
                      {album.description ? (
                        <p className="text-xs text-slate-600">{album.description}</p>
                      ) : null}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {isAdmin ? (
                      <>
                        <Button
                          type="button"
                          size="sm"
                          variant={album.isPublic ? 'outline' : 'default'}
                          disabled={updateAlbumQuickMutation.isPending}
                          onClick={() =>
                            updateAlbumQuickMutation.mutate({
                              id: album.id,
                              patch: { isPublic: !album.isPublic },
                            })
                          }
                        >
                          {album.isPublic ? (
                            <>
                              <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
                              <span>Unpublish</span>
                            </>
                          ) : (
                            <>
                              <Globe className="h-3.5 w-3.5" aria-hidden="true" />
                              <span>Publish</span>
                            </>
                          )}
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          disabled={updateAlbumQuickMutation.isPending}
                          onClick={() =>
                            updateAlbumQuickMutation.mutate({
                              id: album.id,
                              patch: { isFeatured: !album.isFeatured },
                            })
                          }
                          title={album.isFeatured ? 'Unfeature album' : 'Feature album'}
                        >
                          <Star
                            className={`h-3.5 w-3.5 ${album.isFeatured ? 'fill-amber-400 text-amber-500' : ''}`}
                            aria-hidden="true"
                          />
                          <span>{album.isFeatured ? 'Featured' : 'Feature'}</span>
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          onClick={() => openEditAlbum(album)}
                        >
                          <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Edit</span>
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          onClick={() => {
                            setDeleteTargetAlbum(album);
                            deleteDialogRef.current?.showModal();
                          }}
                        >
                          <Trash2 className="h-3.5 w-3.5 text-rose-600" aria-hidden="true" />
                          <span>Delete</span>
                        </Button>
                      </>
                    ) : null}

                    {canUpload ? (
                      <label className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-xl bg-[#d94e14] px-3 text-xs font-semibold text-white transition-colors hover:bg-[#c2410c]">
                        <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>{isUploadingThis ? 'Uploading...' : 'Upload Photos'}</span>
                        <input
                          type="file"
                          multiple
                          accept="image/png,image/jpeg,image/webp"
                          disabled={isUploadingThis}
                          className="hidden"
                          onChange={(e) => {
                            if (e.target.files?.length) {
                              uploadPhotosMutation.mutate({
                                albumId: album.id,
                                files: e.target.files,
                              });
                              e.target.value = '';
                            }
                          }}
                        />
                      </label>
                    ) : null}
                  </div>
                </CardHeader>

                <CardContent className="pt-4">
                  {album.images.length === 0 ? (
                    <div className="rounded-lg border border-dashed border-slate-200 bg-slate-50/50 p-6 text-center text-sm text-slate-500">
                      No photos in this album yet. Use <strong>Upload Photos</strong> to add PNG,
                      JPG, or WEBP images (up to 5 MB each).
                    </div>
                  ) : (
                    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
                      {album.images.map((img) => {
                        const isCover = album.coverImageFileId === img.fileMetadataId;
                        return (
                          <article
                            key={img.id}
                            className="group flex flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xs"
                          >
                            <div className="relative aspect-[4/3] overflow-hidden bg-slate-100">
                              {img.url ? (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setPreviewPhoto({ url: img.url!, caption: img.caption });
                                    previewDialogRef.current?.showModal();
                                  }}
                                  className="block h-full w-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#ea580c]"
                                  aria-label={`Preview ${img.caption || album.title}`}
                                >
                                  <img
                                    src={img.url}
                                    alt={img.caption || album.title}
                                    loading="lazy"
                                    className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                                  />
                                </button>
                              ) : null}
                              <div className="pointer-events-none absolute left-2 top-2 flex flex-wrap gap-1">
                                {isCover ? (
                                  <Badge variant="warning" className="shadow-xs">
                                    Cover
                                  </Badge>
                                ) : null}
                                {!img.isPublic ? (
                                  <Badge variant="neutral" className="shadow-xs">
                                    Hidden
                                  </Badge>
                                ) : null}
                              </div>
                            </div>

                            <div className="flex flex-1 flex-col justify-between gap-2 p-2.5">
                              <p className="line-clamp-1 text-xs font-medium text-slate-700">
                                {img.caption || 'Untitled photo'}
                              </p>

                              {isAdmin ? (
                                <div className="flex flex-wrap items-center justify-between gap-1 border-t border-slate-100 pt-2">
                                  <div className="flex items-center gap-1">
                                    {!isCover ? (
                                      <button
                                        type="button"
                                        onClick={() =>
                                          updateAlbumQuickMutation.mutate({
                                            id: album.id,
                                            patch: { coverImageFileId: img.fileMetadataId },
                                          })
                                        }
                                        className="rounded px-1.5 py-0.5 text-[11px] font-medium text-slate-600 hover:bg-slate-100 hover:text-navy-950"
                                        title="Set as album cover"
                                      >
                                        Set Cover
                                      </button>
                                    ) : (
                                      <span className="inline-flex items-center gap-0.5 px-1 text-[11px] font-semibold text-amber-700">
                                        <Check className="h-3 w-3" aria-hidden="true" />
                                        Cover
                                      </span>
                                    )}
                                  </div>
                                  <div className="flex items-center gap-1">
                                    <button
                                      type="button"
                                      onClick={() =>
                                        updateImageMutation.mutate({
                                          imageId: img.id,
                                          patch: { isPublic: !img.isPublic },
                                        })
                                      }
                                      className="rounded p-1 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
                                      aria-label={
                                        img.isPublic
                                          ? 'Hide photo from public portal'
                                          : 'Show photo on public portal'
                                      }
                                      title={img.isPublic ? 'Public' : 'Hidden'}
                                    >
                                      {img.isPublic ? (
                                        <Eye className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
                                      ) : (
                                        <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
                                      )}
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => openCaptionEditor(img)}
                                      className="rounded p-1 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
                                      aria-label="Edit photo caption"
                                    >
                                      <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => deleteImageMutation.mutate(img.id)}
                                      className="rounded p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                                      aria-label="Delete photo"
                                    >
                                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                                    </button>
                                  </div>
                                </div>
                              ) : null}
                            </div>
                          </article>
                        );
                      })}
                    </div>
                  )}
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {/* Create / Edit Album Dialog */}
      <dialog
        ref={albumDialogRef}
        aria-labelledby="album-dialog-title"
        className="w-full max-w-lg rounded-xl border border-slate-200 bg-white p-0 shadow-xl backdrop:bg-slate-900/55"
      >
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
          <h1 id="album-dialog-title" className="text-base font-semibold text-navy-950">
            {editingAlbum ? `Edit Album — ${editingAlbum.title}` : 'Create Photo Album'}
          </h1>
          <button
            type="button"
            onClick={() => albumDialogRef.current?.close()}
            className="rounded p-1 text-slate-500 hover:bg-slate-100"
            aria-label="Close album form"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <form
          method="POST"
          onSubmit={(e) => {
            e.preventDefault();
            if (albumTitle.trim().length < 2) {
              setAlbumDialogError('Enter an album title (at least 2 characters).');
              return;
            }
            if (albumCategory.trim().length < 2) {
              setAlbumDialogError('Enter an album category.');
              return;
            }
            setAlbumDialogError(null);
            saveAlbumMutation.mutate();
          }}
          noValidate
          className="space-y-4 p-5"
        >
          {albumDialogError ? (
            <div role="alert" className="rounded-md border border-red-200 bg-red-50 p-3 text-xs text-red-800">
              {albumDialogError}
            </div>
          ) : null}

          <div>
            <label htmlFor="album-title" className="mb-1 block text-sm font-medium text-slate-800">
              Album Title <span aria-hidden="true">*</span>
            </label>
            <Input
              id="album-title"
              autoFocus
              required
              placeholder="e.g., Republic Day Ceremonial Parade 2026"
              value={albumTitle}
              onChange={(e) => setAlbumTitle(e.target.value)}
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="album-category" className="mb-1 block text-sm font-medium text-slate-800">
                Category <span aria-hidden="true">*</span>
              </label>
              <Input
                id="album-category"
                list="album-category-presets"
                required
                placeholder="Parade, Camps, Events..."
                value={albumCategory}
                onChange={(e) => setAlbumCategory(e.target.value)}
              />
              <datalist id="album-category-presets">
                {PRESET_CATEGORIES.map((c) => (
                  <option key={c} value={c} />
                ))}
              </datalist>
            </div>

            <div>
              <label htmlFor="album-date" className="mb-1 block text-sm font-medium text-slate-800">
                Event Date
              </label>
              <Input
                id="album-date"
                type="date"
                value={albumEventDate}
                onChange={(e) => setAlbumEventDate(e.target.value)}
              />
            </div>
          </div>

          <div>
            <label htmlFor="album-desc" className="mb-1 block text-sm font-medium text-slate-800">
              Description
            </label>
            <textarea
              id="album-desc"
              rows={3}
              placeholder="Brief summary of the parade, camp, or celebration..."
              className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-navy-600"
              value={albumDescription}
              onChange={(e) => setAlbumDescription(e.target.value)}
            />
          </div>

          {isAdmin ? (
            <div className="space-y-2 rounded-lg border border-slate-200 bg-slate-50/70 p-3">
              <label className="flex items-center gap-2 text-sm font-medium text-slate-800">
                <input
                  type="checkbox"
                  checked={albumIsPublic}
                  onChange={(e) => setAlbumIsPublic(e.target.checked)}
                  className="h-4 w-4 accent-[#d94e14]"
                />
                <span>Publish on Unit Public Website</span>
              </label>
              <label className="flex items-center gap-2 text-sm text-slate-700">
                <input
                  type="checkbox"
                  checked={albumIsFeatured}
                  onChange={(e) => setAlbumIsFeatured(e.target.checked)}
                  className="h-4 w-4 accent-[#d94e14]"
                />
                <span>Feature in Gallery Highlights</span>
              </label>
            </div>
          ) : null}

          <div className="flex justify-end gap-2 border-t border-slate-100 pt-4">
            <Button type="button" variant="outline" onClick={() => albumDialogRef.current?.close()}>
              Cancel
            </Button>
            <Button type="submit" disabled={saveAlbumMutation.isPending}>
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>{editingAlbum ? 'Save Changes' : 'Create Album'}</span>
            </Button>
          </div>
        </form>
      </dialog>

      {/* Edit Photo Caption Dialog */}
      <dialog
        ref={captionDialogRef}
        aria-labelledby="caption-dialog-title"
        className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-0 shadow-xl backdrop:bg-slate-900/55"
      >
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
          <h1 id="caption-dialog-title" className="text-base font-semibold text-navy-950">
            Edit Photo Caption
          </h1>
          <button
            type="button"
            onClick={() => captionDialogRef.current?.close()}
            className="rounded p-1 text-slate-500 hover:bg-slate-100"
            aria-label="Close caption dialog"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!editingImage) return;
            updateImageMutation.mutate({
              imageId: editingImage.id,
              patch: { caption: imageCaptionDraft.trim() || null },
            });
          }}
          className="space-y-4 p-5"
        >
          <div>
            <label htmlFor="photo-caption-input" className="mb-1 block text-sm font-medium text-slate-800">
              Caption
            </label>
            <Input
              id="photo-caption-input"
              autoFocus
              value={imageCaptionDraft}
              onChange={(e) => setImageCaptionDraft(e.target.value)}
              placeholder="Describe what is happening in this photograph..."
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => captionDialogRef.current?.close()}>
              Cancel
            </Button>
            <Button type="submit" disabled={updateImageMutation.isPending}>
              Save Caption
            </Button>
          </div>
        </form>
      </dialog>

      {/* Delete Album Confirmation Dialog */}
      <dialog
        ref={deleteDialogRef}
        aria-labelledby="delete-album-title"
        className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-0 shadow-xl backdrop:bg-slate-900/55"
      >
        <div className="p-5">
          <h1 id="delete-album-title" className="text-base font-semibold text-navy-950">
            Delete Photo Album?
          </h1>
          <p className="mt-2 text-sm text-slate-600">
            {deleteTargetAlbum
              ? `This will remove "${deleteTargetAlbum.title}" from both the admin console and your unit's public gallery.`
              : ''}
          </p>
          <div className="mt-5 flex justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              autoFocus
              onClick={() => deleteDialogRef.current?.close()}
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="destructive"
              disabled={deleteAlbumMutation.isPending}
              onClick={() => {
                if (deleteTargetAlbum) deleteAlbumMutation.mutate(deleteTargetAlbum.id);
              }}
            >
              Delete Album
            </Button>
          </div>
        </div>
      </dialog>

      {/* Photo Preview Lightbox */}
      <dialog
        ref={previewDialogRef}
        {...({ closedby: 'any' } as Record<string, string>)}
        aria-label="Photo preview"
        className="max-h-[92dvh] w-[calc(100dvw-1.5rem)] max-w-4xl rounded-xl border border-slate-700 bg-slate-950 p-3 text-white shadow-2xl backdrop:bg-black/80 sm:w-full"
        onPointerDown={(e) => {
          pointerDownOutsidePreview.current =
            previewDialogRef.current !== null &&
            isOutsideDialogBounds(previewDialogRef.current, e.clientX, e.clientY);
        }}
        onPointerUp={(e) => {
          if (
            pointerDownOutsidePreview.current &&
            previewDialogRef.current &&
            isOutsideDialogBounds(previewDialogRef.current, e.clientX, e.clientY)
          ) {
            previewDialogRef.current.close();
          }
          pointerDownOutsidePreview.current = false;
        }}
      >
        <div className="flex items-center justify-between pb-2">
          <p className="truncate text-sm font-medium text-slate-200">
            {previewPhoto?.caption || 'Photo Preview'}
          </p>
          <button
            type="button"
            autoFocus
            onClick={() => previewDialogRef.current?.close()}
            className="rounded-lg p-1.5 text-slate-200 hover:bg-slate-800"
            aria-label="Close photo preview"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>
        {previewPhoto ? (
          <img
            src={previewPhoto.url}
            alt={previewPhoto.caption || 'Gallery photo preview'}
            className="max-h-[78dvh] w-full rounded-lg object-contain"
          />
        ) : null}
      </dialog>
    </div>
  );
}
