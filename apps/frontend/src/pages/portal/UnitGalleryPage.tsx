import { useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  ArrowLeft,
  ArrowRight,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Images,
  Image as ImageIcon,
  Maximize2,
  X,
} from 'lucide-react';
import { useUnitPortal } from '@/layouts/UnitPortalLayout';
import { apiRequest } from '@/services/api';
import { PublicGalleryAlbumSummary } from '@/types/website';
import { UnitPageHeader } from '@/components/portal/UnitPageHeader';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { CardGridSkeleton } from '@/components/ui/skeleton';

interface GalleryListResponse {
  items: PublicGalleryAlbumSummary[];
  categories?: string[];
  total: number;
  page: number;
  totalPages: number;
}

interface AlbumDetailResponse {
  album: {
    id: string;
    slug: string;
    title: string;
    description: string | null;
    category: string;
    eventDate: string | null;
    images: Array<{ id: string; caption: string | null; url: string | null }>;
  };
}

const DEFAULT_CATEGORIES = ['Camps', 'Parade', 'Training', 'Events', 'Social Service', 'Awards'];

function isOutsideDialogBounds(dialog: HTMLDialogElement, clientX: number, clientY: number) {
  const rect = dialog.getBoundingClientRect();
  return (
    clientX < rect.left ||
    clientX > rect.right ||
    clientY < rect.top ||
    clientY > rect.bottom
  );
}

export function UnitGalleryPage() {
  const { albumSlug } = useParams();
  const { slug } = useUnitPortal();
  const [category, setCategory] = useState('');
  const [page, setPage] = useState(1);
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);
  const lightboxRef = useRef<HTMLDialogElement>(null);
  const pointerDownOutside = useRef(false);

  const listParams = new URLSearchParams();
  if (category) listParams.set('category', category);
  listParams.set('page', String(page));
  listParams.set('pageSize', '9');

  const albumsQuery = useQuery({
    queryKey: ['public-gallery', slug, category, page],
    queryFn: () =>
      apiRequest<GalleryListResponse>(`/public/units/${slug}/gallery?${listParams.toString()}`),
    enabled: !albumSlug,
  });

  const albumDetailQuery = useQuery({
    queryKey: ['public-gallery-album', slug, albumSlug],
    queryFn: () => apiRequest<AlbumDetailResponse>(`/public/units/${slug}/gallery/${albumSlug}`),
    enabled: Boolean(albumSlug),
  });

  const album = albumDetailQuery.data?.album;
  const albumImages = (album?.images ?? []).filter(
    (img): img is { id: string; caption: string | null; url: string } => Boolean(img.url),
  );

  const activeLightboxImage =
    lightboxIndex !== null && albumImages[lightboxIndex] ? albumImages[lightboxIndex] : null;

  const openLightbox = (index: number) => {
    setLightboxIndex(index);
    lightboxRef.current?.showModal();
  };

  const showPrevImage = () => {
    if (albumImages.length <= 1 || lightboxIndex === null) return;
    setLightboxIndex((lightboxIndex - 1 + albumImages.length) % albumImages.length);
  };

  const showNextImage = () => {
    if (albumImages.length <= 1 || lightboxIndex === null) return;
    setLightboxIndex((lightboxIndex + 1) % albumImages.length);
  };

  useEffect(() => {
    if (lightboxIndex === null || albumImages.length <= 1) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        setLightboxIndex((prev) =>
          prev === null ? null : (prev - 1 + albumImages.length) % albumImages.length,
        );
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        setLightboxIndex((prev) =>
          prev === null ? null : (prev + 1) % albumImages.length,
        );
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [lightboxIndex, albumImages.length]);

  if (albumSlug) {
    return (
      <div>
        <UnitPageHeader
          eyebrow={album?.category || 'Photo Album'}
          title={album?.title || 'Album Gallery'}
          description={album?.description || 'Curated visual highlights from our NCC unit.'}
          actions={
            <Link
              to={`/u/${slug}/gallery`}
              className="inline-flex h-10 items-center gap-2 rounded-full border border-slate-300 bg-white px-4 text-sm font-medium text-slate-800 shadow-2xs transition-colors hover:bg-slate-50"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              <span>All Albums</span>
            </Link>
          }
        />

        <div className="mx-auto max-w-6xl space-y-6 px-4 py-10 sm:px-6">
          {albumDetailQuery.isLoading ? (
            <CardGridSkeleton cards={6} />
          ) : !album ? (
            <EmptyState
              icon={ImageIcon}
              title="Album Not Found"
              description="This album may have been unpublished or removed by the unit administrator."
              action={
                <Link to={`/u/${slug}/gallery`}>
                  <Button variant="outline">Back to Gallery</Button>
                </Link>
              }
            />
          ) : (
            <>
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white px-5 py-3.5 shadow-2xs">
                <div className="flex flex-wrap items-center gap-2.5 text-sm text-slate-600">
                  <Badge variant="default">{album.category}</Badge>
                  <span className="inline-flex items-center gap-1.5 font-medium text-navy-950">
                    <Images className="h-4 w-4 text-[#d94e14]" aria-hidden="true" />
                    {albumImages.length} {albumImages.length === 1 ? 'Photograph' : 'Photographs'}
                  </span>
                  {album.eventDate ? (
                    <span className="inline-flex items-center gap-1.5 text-xs text-slate-500">
                      <CalendarDays className="h-3.5 w-3.5" aria-hidden="true" />
                      {new Date(album.eventDate).toLocaleDateString()}
                    </span>
                  ) : null}
                </div>
                <p className="text-xs text-slate-500">Click any photograph to view full screen</p>
              </div>

              {albumImages.length === 0 ? (
                <EmptyState
                  icon={ImageIcon}
                  title="No Published Photographs"
                  description="Photographs added to this album will appear here once published."
                />
              ) : (
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {albumImages.map((img, idx) => {
                    const isLead = idx === 0 && albumImages.length >= 4;
                    return (
                      <button
                        key={img.id}
                        type="button"
                        onClick={() => openLightbox(idx)}
                        className={`group relative overflow-hidden rounded-2xl border border-slate-200 bg-slate-950 text-left shadow-sm transition-all hover:-translate-y-0.5 hover:shadow-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#ea580c] ${
                          isLead
                            ? 'sm:col-span-2 aspect-[16/10]'
                            : 'aspect-[4/3]'
                        }`}
                      >
                        <img
                          src={img.url}
                          alt={img.caption || album.title}
                          loading="lazy"
                          className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                        />
                        <div
                          aria-hidden="true"
                          className="absolute inset-0 bg-gradient-to-t from-navy-950/85 via-navy-950/15 to-transparent opacity-80 transition-opacity group-hover:opacity-100"
                        />
                        <span
                          aria-hidden="true"
                          className="absolute right-3 top-3 flex h-8 w-8 items-center justify-center rounded-full bg-black/45 text-white opacity-0 backdrop-blur-xs transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100"
                        >
                          <Maximize2 className="h-3.5 w-3.5" />
                        </span>
                        <div className="absolute inset-x-0 bottom-0 p-4 text-white">
                          <p className="line-clamp-2 text-sm font-medium leading-snug">
                            {img.caption || album.title}
                          </p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </>
          )}
        </div>

        <dialog
          ref={lightboxRef}
          {...({ closedby: 'any' } as Record<string, string>)}
          aria-label="Full screen photo viewer"
          className="max-h-[94dvh] w-[calc(100dvw-1.5rem)] max-w-5xl rounded-2xl border border-slate-700/80 bg-slate-950 p-3 text-white shadow-2xl backdrop:bg-black/85 sm:w-full sm:p-4"
          onClose={() => setLightboxIndex(null)}
          onPointerDown={(e) => {
            pointerDownOutside.current =
              lightboxRef.current !== null &&
              isOutsideDialogBounds(lightboxRef.current, e.clientX, e.clientY);
          }}
          onPointerUp={(e) => {
            if (
              pointerDownOutside.current &&
              lightboxRef.current &&
              isOutsideDialogBounds(lightboxRef.current, e.clientX, e.clientY)
            ) {
              lightboxRef.current.close();
            }
            pointerDownOutside.current = false;
          }}
        >
          <div className="flex items-center justify-between gap-3 pb-3">
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-white">
                {activeLightboxImage?.caption || album?.title || 'Photo Preview'}
              </p>
              {lightboxIndex !== null ? (
                <p className="text-xs text-slate-400">
                  Photo {lightboxIndex + 1} of {albumImages.length}
                </p>
              ) : null}
            </div>
            <div className="flex items-center gap-1.5">
              {albumImages.length > 1 ? (
                <>
                  <button
                    type="button"
                    onClick={showPrevImage}
                    className="rounded-lg border border-slate-700 p-2 text-slate-200 hover:bg-slate-800"
                    aria-label="Previous photograph"
                  >
                    <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={showNextImage}
                    className="rounded-lg border border-slate-700 p-2 text-slate-200 hover:bg-slate-800"
                    aria-label="Next photograph"
                  >
                    <ChevronRight className="h-4 w-4" aria-hidden="true" />
                  </button>
                </>
              ) : null}
              <button
                type="button"
                autoFocus
                onClick={() => lightboxRef.current?.close()}
                className="rounded-lg border border-slate-700 p-2 text-slate-200 hover:bg-slate-800"
                aria-label="Close photo viewer"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </div>

          {activeLightboxImage ? (
            <div className="flex items-center justify-center rounded-xl bg-black/40 p-2">
              <img
                src={activeLightboxImage.url}
                alt={activeLightboxImage.caption || album?.title || 'Gallery preview'}
                className="max-h-[76dvh] w-full rounded-lg object-contain"
              />
            </div>
          ) : null}
        </dialog>
      </div>
    );
  }

  const categoryOptions = Array.from(
    new Set([
      ...(albumsQuery.data?.categories ?? []),
      ...DEFAULT_CATEGORIES,
    ]),
  );

  return (
    <div>
      <UnitPageHeader
        eyebrow="Visual Archive"
        title="Photo Gallery"
        description="Camps, parades, training drills, and institutional celebrations."
      />

      <div className="mx-auto max-w-6xl space-y-7 px-4 py-10 sm:px-6">
        {/* Category pill bar */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Filter albums by category">
            <button
              type="button"
              onClick={() => {
                setCategory('');
                setPage(1);
              }}
              className={`rounded-full px-4 py-1.5 text-sm font-medium transition-colors ${
                category === ''
                  ? 'bg-[#d94e14] text-white shadow-xs'
                  : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
              }`}
            >
              All Albums
            </button>
            {categoryOptions.map((cat) => {
              const active = category.toLowerCase() === cat.toLowerCase();
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => {
                    setCategory(cat);
                    setPage(1);
                  }}
                  className={`rounded-full px-4 py-1.5 text-sm font-medium transition-colors ${
                    active
                      ? 'bg-[#d94e14] text-white shadow-xs'
                      : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  {cat}
                </button>
              );
            })}
          </div>
          {albumsQuery.data ? (
            <span className="text-xs font-medium text-slate-500">
              {albumsQuery.data.total} {albumsQuery.data.total === 1 ? 'album' : 'albums'}
            </span>
          ) : null}
        </div>

        {albumsQuery.isLoading ? (
          <CardGridSkeleton cards={6} />
        ) : (albumsQuery.data?.items.length ?? 0) === 0 ? (
          <EmptyState
            icon={ImageIcon}
            title="No Photo Albums Published"
            description="Parade, camp, and institutional photo albums will appear here once published."
          />
        ) : (
          <>
            <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {albumsQuery.data?.items.map((album) => {
                const stripImages = (album.previewImages ?? [])
                  .filter((p) => Boolean(p.url) && p.url !== album.coverUrl)
                  .slice(0, 3);
                return (
                  <Link
                    key={album.id}
                    to={`/u/${slug}/gallery/${album.slug}`}
                    className="group block focus-visible:outline-none"
                  >
                    <article className="flex h-full flex-col overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-sm transition-all duration-300 group-hover:-translate-y-1 group-hover:shadow-lg group-focus-visible:ring-2 group-focus-visible:ring-[#ea580c]">
                      <div className="relative aspect-[16/10] overflow-hidden bg-slate-100">
                        {album.coverUrl ? (
                          <img
                            src={album.coverUrl}
                            alt={album.title}
                            loading="lazy"
                            className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                          />
                        ) : (
                          <div className="flex h-full w-full items-center justify-center bg-slate-100 text-slate-400">
                            <ImageIcon className="h-10 w-10" aria-hidden="true" />
                          </div>
                        )}
                        <div
                          aria-hidden="true"
                          className="absolute inset-0 bg-gradient-to-t from-navy-950/70 via-transparent to-transparent"
                        />
                        <div className="absolute left-3 top-3">
                          <Badge className="border-white/20 bg-navy-950/75 text-white backdrop-blur-xs">
                            {album.category}
                          </Badge>
                        </div>
                        <div className="absolute bottom-3 right-3 inline-flex items-center gap-1 rounded-full bg-black/60 px-2.5 py-1 text-xs font-medium text-white backdrop-blur-xs">
                          <Images className="h-3.5 w-3.5 text-amber-300" aria-hidden="true" />
                          <span>{album.imageCount}</span>
                        </div>
                      </div>

                      {stripImages.length > 0 ? (
                        <div className="grid grid-cols-3 gap-1 bg-slate-100 p-1">
                          {stripImages.map((thumb) => (
                            <img
                              key={thumb.id}
                              src={thumb.url!}
                              alt={thumb.caption || album.title}
                              loading="lazy"
                              className="aspect-[16/9] w-full rounded-sm object-cover"
                            />
                          ))}
                        </div>
                      ) : null}

                      <div className="flex flex-1 flex-col justify-between gap-3 p-5">
                        <div className="space-y-1.5">
                          {album.eventDate ? (
                            <p className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500">
                              <CalendarDays className="h-3.5 w-3.5 text-[#ea580c]" aria-hidden="true" />
                              {new Date(album.eventDate).toLocaleDateString()}
                            </p>
                          ) : null}
                          <h2 className="text-base font-bold text-navy-950 transition-colors group-hover:text-[#d94e14]">
                            {album.title}
                          </h2>
                          {album.description ? (
                            <p className="line-clamp-2 text-xs leading-relaxed text-slate-600">
                              {album.description}
                            </p>
                          ) : null}
                        </div>

                        <div className="flex items-center justify-between border-t border-slate-100 pt-3 text-xs font-semibold text-navy-900">
                          <span>View Album</span>
                          <ArrowRight
                            className="h-3.5 w-3.5 text-[#d94e14] transition-transform group-hover:translate-x-0.5"
                            aria-hidden="true"
                          />
                        </div>
                      </div>
                    </article>
                  </Link>
                );
              })}
            </div>

            {albumsQuery.data && albumsQuery.data.totalPages > 1 ? (
              <div className="flex items-center justify-between pt-2 text-sm">
                <span className="text-slate-600">
                  Page {albumsQuery.data.page} of {albumsQuery.data.totalPages}
                </span>
                <div className="flex gap-2">
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={page <= 1}
                    onClick={() => setPage((p) => p - 1)}
                  >
                    Previous
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={page >= albumsQuery.data.totalPages}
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
  );
}
