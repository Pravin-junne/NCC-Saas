import { useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { BookOpen, Download, Eye, Search, X } from 'lucide-react';
import { useUnitPortal } from '@/layouts/UnitPortalLayout';
import { apiRequest } from '@/services/api';
import { PublicStudyMaterialItem } from '@/types/website';
import { UnitPageHeader } from '@/components/portal/UnitPageHeader';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { Input } from '@/components/ui/input';
import { CardGridSkeleton } from '@/components/ui/skeleton';

interface PublicMaterialsResponse {
  items: PublicStudyMaterialItem[];
  total: number;
  page: number;
  totalPages: number;
}

function formatSize(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function UnitStudyMaterialsPage() {
  const { slug } = useUnitPortal();
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('');
  const [wing, setWing] = useState('');
  const [certificateLevel, setCertificateLevel] = useState('');
  const [page, setPage] = useState(1);
  const [previewItem, setPreviewItem] = useState<PublicStudyMaterialItem | null>(null);
  const previewRef = useRef<HTMLDialogElement>(null);

  const params = new URLSearchParams();
  if (search.trim()) params.set('search', search.trim());
  if (category) params.set('category', category);
  if (wing) params.set('wing', wing);
  if (certificateLevel) params.set('certificateLevel', certificateLevel);
  params.set('page', String(page));
  params.set('pageSize', '12');

  const materialsQuery = useQuery({
    queryKey: ['public-study-materials', slug, search, category, wing, certificateLevel, page],
    queryFn: () =>
      apiRequest<PublicMaterialsResponse>(
        `/public/units/${slug}/study-materials?${params.toString()}`,
      ),
  });

  return (
    <div>
      <UnitPageHeader
        eyebrow="Cadet Resources"
        title="Public Study Materials & E-Library"
        description="Handbooks, drill theory, previous papers, and certificate preparation notes."
      />

      <div className="mx-auto max-w-6xl space-y-6 px-4 py-10 sm:px-6">
        <Card>
        <CardContent className="pt-5">
          <search>
            <form
              onSubmit={(e) => e.preventDefault()}
              className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4"
            >
              <div>
                <label htmlFor="pub-lib-search" className="mb-1 block text-xs font-medium text-slate-600">
                  Search
                </label>
                <div className="relative">
                  <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" aria-hidden="true" />
                  <Input
                    id="pub-lib-search"
                    type="search"
                    value={search}
                    onChange={(e) => {
                      setSearch(e.target.value);
                      setPage(1);
                    }}
                    placeholder="Title or topic..."
                    className="pl-9"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="pub-lib-cat" className="mb-1 block text-xs font-medium text-slate-600">
                  Category
                </label>
                <Input
                  id="pub-lib-cat"
                  value={category}
                  onChange={(e) => {
                    setCategory(e.target.value);
                    setPage(1);
                  }}
                  placeholder="Drill, Map Reading..."
                />
              </div>

              <div>
                <label htmlFor="pub-lib-wing" className="mb-1 block text-xs font-medium text-slate-600">
                  Wing
                </label>
                <select
                  id="pub-lib-wing"
                  value={wing}
                  onChange={(e) => {
                    setWing(e.target.value);
                    setPage(1);
                  }}
                  className="h-10 w-full rounded-md border border-slate-300 bg-white px-3 text-sm"
                >
                  <option value="">All Wings</option>
                  <option value="ARMY">Army</option>
                  <option value="NAVAL">Naval</option>
                  <option value="AIR">Air</option>
                </select>
              </div>

              <div>
                <label htmlFor="pub-lib-cert" className="mb-1 block text-xs font-medium text-slate-600">
                  Certificate Level
                </label>
                <select
                  id="pub-lib-cert"
                  value={certificateLevel}
                  onChange={(e) => {
                    setCertificateLevel(e.target.value);
                    setPage(1);
                  }}
                  className="h-10 w-full rounded-md border border-slate-300 bg-white px-3 text-sm"
                >
                  <option value="">All Levels</option>
                  <option value="A_CERTIFICATE">A Certificate</option>
                  <option value="B_CERTIFICATE">B Certificate</option>
                  <option value="C_CERTIFICATE">C Certificate</option>
                  <option value="OTHER">Other</option>
                </select>
              </div>
            </form>
          </search>
        </CardContent>
      </Card>

      {materialsQuery.isLoading ? (
        <CardGridSkeleton cards={4} />
      ) : (materialsQuery.data?.items.length ?? 0) === 0 ? (
        <EmptyState
          icon={BookOpen}
          title="No Study Materials Found"
          description="No public handbooks or certificate notes match your current filters."
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {materialsQuery.data?.items.map((item) => (
            <Card key={item.id}>
              <CardContent className="space-y-3 p-5">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <h2 className="flex items-center gap-2 font-semibold text-navy-950">
                      <BookOpen className="h-4 w-4 text-navy-700" aria-hidden="true" />
                      <span>{item.title}</span>
                    </h2>
                    <p className="text-xs text-slate-500">
                      {item.fileName} · {formatSize(item.sizeBytes)} · Uploaded{' '}
                      {new Date(item.createdAt).toLocaleDateString()}
                    </p>
                  </div>
                  <Badge variant="default">{item.category}</Badge>
                </div>

                {item.description ? (
                  <p className="text-sm text-slate-600">{item.description}</p>
                ) : null}

                <div className="flex flex-wrap items-center gap-2 pt-1">
                  {item.mimeType === 'application/pdf' ? (
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        setPreviewItem(item);
                        previewRef.current?.showModal();
                      }}
                    >
                      <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Preview PDF</span>
                    </Button>
                  ) : null}
                  <a
                    href={item.downloadUrl}
                    className="inline-flex h-9 items-center gap-1.5 rounded-md bg-navy-800 px-3 text-sm font-medium text-white hover:bg-navy-900"
                  >
                    <Download className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Download</span>
                  </a>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <dialog
        ref={previewRef}
        aria-labelledby="pdf-preview-title"
        className="h-[85dvh] w-[calc(100dvw-1.5rem)] max-w-4xl rounded-lg border border-slate-200 bg-white p-0 shadow-xl backdrop:bg-slate-900/60 sm:w-full"
      >
        <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3">
          <h1 id="pdf-preview-title" className="text-sm font-semibold text-navy-950">
            {previewItem?.title || 'Document Preview'}
          </h1>
          <button
            type="button"
            onClick={() => previewRef.current?.close()}
            className="rounded p-1 text-slate-500 hover:bg-slate-100"
            aria-label="Close document preview"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
        {previewItem ? (
          <iframe
            title={previewItem.title}
            src={previewItem.previewUrl}
            className="h-[calc(85dvh-3.25rem)] w-full border-0"
          />
        ) : null}
      </dialog>
      </div>
    </div>
  );
}
