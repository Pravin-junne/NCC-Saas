import { useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowDown,
  ArrowUp,
  Award,
  ExternalLink,
  Eye,
  Globe,
  Image as ImageIcon,
  Inbox,
  Monitor,
  Navigation,
  Plus,
  RefreshCw,
  Save,
  Search,
  Smartphone,
  Trash2,
  Upload,
  Users,
  X,
} from 'lucide-react';
import { apiRequest, ApiClientError } from '@/services/api';
import { useToast } from '@/contexts/ToastContext';
import { PORTAL_THEMES } from '@/components/portal/portalTheme';
import { WebsiteNavItem, WebsiteSettingsResponse } from '@/types/website';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';

type WebsiteTab =
  | 'general'
  | 'content'
  | 'navigation'
  | 'cadets'
  | 'gallery'
  | 'achievements'
  | 'seo'
  | 'inbox';

interface AdminCadetDirectoryRow {
  cadetId: string;
  registrationNumber: string;
  fullName: string;
  rank: string;
  wing: string;
  batchName: string | null;
  publicProfile: {
    id: string;
    slug: string;
    isPublished: boolean;
    isMinor: boolean;
    guardianConsentVerified: boolean;
    showRegistrationNumber: boolean;
    showPhoto: boolean;
    showBatch: boolean;
    showAchievements: boolean;
    showParticipation: boolean;
    shortBio: string | null;
  } | null;
}

interface AdminGalleryAlbum {
  id: string;
  title: string;
  description: string | null;
  category: string;
  eventDate: string | null;
  isPublic: boolean;
  isFeatured: boolean;
  images: Array<{
    id: string;
    caption: string | null;
    isPublic: boolean;
    url: string | null;
  }>;
}

interface AdminAchievementItem {
  id: string;
  title: string;
  category: string;
  level: string | null;
  awardingBody: string | null;
  achievedAt: string | null;
  description: string | null;
  isPublic: boolean;
  isFeatured: boolean;
  cadet: { id: string; fullName: string; registrationNumber: string } | null;
}

interface ContactSubmissionItem {
  id: string;
  visitorName: string;
  visitorEmail: string;
  subject: string;
  message: string;
  status: 'NEW' | 'READ' | 'REPLIED' | 'ARCHIVED';
  createdAt: string;
}

interface SlugRequestItem {
  id: string;
  requestedSlug: string;
  reason: string | null;
  status: 'PENDING' | 'APPROVED' | 'REJECTED';
  reviewRemarks: string | null;
  createdAt: string;
}

function readAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => (typeof reader.result === 'string' ? resolve(reader.result) : reject());
    reader.onerror = () => reject(new Error('Failed to read file'));
    reader.readAsDataURL(file);
  });
}

export function WebsiteManagementPage() {
  const queryClient = useQueryClient();
  const [activeTab, setActiveTab] = useState<WebsiteTab>('general');
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(
    null,
  );

  // Settings drafts
  const settingsQuery = useQuery({
    queryKey: ['website-settings'],
    queryFn: () => apiRequest<WebsiteSettingsResponse>('/website/settings'),
  });

  const cadetsQuery = useQuery({
    queryKey: ['website-cadets'],
    queryFn: () => apiRequest<AdminCadetDirectoryRow[]>('/website/cadets'),
    enabled: activeTab === 'cadets' || activeTab === 'achievements',
  });

  const galleryQuery = useQuery({
    queryKey: ['website-gallery'],
    queryFn: () => apiRequest<AdminGalleryAlbum[]>('/website/gallery'),
    enabled: activeTab === 'gallery',
  });

  const achievementsQuery = useQuery({
    queryKey: ['website-achievements'],
    queryFn: () => apiRequest<AdminAchievementItem[]>('/website/achievements'),
    enabled: activeTab === 'achievements',
  });

  const contactsQuery = useQuery({
    queryKey: ['website-contacts'],
    queryFn: () => apiRequest<ContactSubmissionItem[]>('/website/contact-submissions'),
    enabled: activeTab === 'inbox',
  });

  const slugRequestsQuery = useQuery({
    queryKey: ['website-slug-requests'],
    queryFn: () => apiRequest<SlugRequestItem[]>('/website/slug-requests'),
    enabled: activeTab === 'seo',
  });

  const domainsQuery = useQuery({
    queryKey: ['website-domains'],
    queryFn: () =>
      apiRequest<{
        customDomainsEnabled: boolean;
        domains: Array<{ id: string; domain: string; verificationToken: string; verificationStatus: string }>;
      }>('/website/domains'),
    enabled: activeTab === 'seo',
  });

  const [draft, setDraft] = useState<Partial<WebsiteSettingsResponse>>({});
  const [newAlbum, setNewAlbum] = useState({ title: '', category: 'Events', description: '', isPublic: true });
  const [newAchievement, setNewAchievement] = useState({
    title: '',
    category: 'Competition',
    level: '',
    awardingBody: '',
    cadetId: '',
    description: '',
    isPublic: true,
    isFeatured: false,
  });
  const [slugForm, setSlugForm] = useState({ requestedSlug: '', reason: '' });
  const [domainInput, setDomainInput] = useState('');
  const [previewViewport, setPreviewViewport] = useState<'desktop' | 'mobile'>('desktop');
  const [previewNonce, setPreviewNonce] = useState(0);
  const previewDialogRef = useRef<HTMLDialogElement>(null);
  const toast = useToast();

  const s = settingsQuery.data ? { ...settingsQuery.data, ...draft } : null;

  const invalidateAll = () => {
    void queryClient.invalidateQueries({ queryKey: ['website-settings'] });
    void queryClient.invalidateQueries({ queryKey: ['public-unit-portal'] });
  };

  const saveSettingsMutation = useMutation({
    mutationFn: (payload: Record<string, unknown>) =>
      apiRequest('/website/settings', { method: 'PATCH', body: JSON.stringify(payload) }),
    onSuccess: () => {
      setDraft({});
      invalidateAll();
      setPreviewNonce((n) => n + 1);
      setFeedback({ type: 'success', message: 'Website settings saved.' });
      toast.success('Website settings saved.');
    },
    onError: (err) => {
      const msg = err instanceof ApiClientError ? err.message : 'Unable to save website settings.';
      setFeedback({ type: 'error', message: msg });
      toast.error(msg);
    },
  });

  const uploadBrandingMutation = useMutation({
    mutationFn: async (input: { slot: 'logo' | 'favicon' | 'banner' | 'ogImage'; file: File }) => {
      const contentBase64 = await readAsDataUrl(input.file);
      return apiRequest('/website/branding-upload', {
        method: 'POST',
        body: JSON.stringify({
          slot: input.slot,
          fileName: input.file.name,
          mimeType: input.file.type || 'image/png',
          contentBase64,
        }),
      });
    },
    onSuccess: () => {
      invalidateAll();
      setFeedback({ type: 'success', message: 'Branding image uploaded.' });
    },
    onError: (err) => {
      setFeedback({
        type: 'error',
        message: err instanceof ApiClientError ? err.message : 'Image upload failed.',
      });
    },
  });

  const updateCadetProfileMutation = useMutation({
    mutationFn: (payload: { cadetId: string; body: Record<string, unknown> }) =>
      apiRequest(`/website/cadets/${payload.cadetId}`, {
        method: 'PUT',
        body: JSON.stringify(payload.body),
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['website-cadets'] });
      void queryClient.invalidateQueries({ queryKey: ['public-cadets'] });
      setFeedback({ type: 'success', message: 'Cadet public profile updated.' });
    },
    onError: (err) => {
      setFeedback({
        type: 'error',
        message: err instanceof ApiClientError ? err.message : 'Unable to update cadet profile.',
      });
    },
  });

  const createAlbumMutation = useMutation({
    mutationFn: () =>
      apiRequest('/website/gallery/albums', {
        method: 'POST',
        body: JSON.stringify(newAlbum),
      }),
    onSuccess: () => {
      setNewAlbum({ title: '', category: 'Events', description: '', isPublic: true });
      void queryClient.invalidateQueries({ queryKey: ['website-gallery'] });
      void queryClient.invalidateQueries({ queryKey: ['public-gallery'] });
      void queryClient.invalidateQueries({ queryKey: ['public-gallery-album'] });
      void queryClient.invalidateQueries({ queryKey: ['public-unit-portal'] });
      setFeedback({ type: 'success', message: 'Gallery album created.' });
    },
    onError: (err) => {
      setFeedback({
        type: 'error',
        message: err instanceof ApiClientError ? err.message : 'Unable to create gallery album.',
      });
    },
  });

  const toggleAlbumPublicMutation = useMutation({
    mutationFn: ({ id, isPublic }: { id: string; isPublic: boolean }) =>
      apiRequest(`/website/gallery/albums/${id}`, {
        method: 'PATCH',
        body: JSON.stringify({ isPublic }),
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['website-gallery'] });
      void queryClient.invalidateQueries({ queryKey: ['public-gallery'] });
      void queryClient.invalidateQueries({ queryKey: ['public-gallery-album'] });
      void queryClient.invalidateQueries({ queryKey: ['public-unit-portal'] });
    },
    onError: (err) => {
      setFeedback({
        type: 'error',
        message: err instanceof ApiClientError ? err.message : 'Unable to update album visibility.',
      });
    },
  });

  const uploadGalleryImagesMutation = useMutation({
    mutationFn: async ({ albumId, files }: { albumId: string; files: FileList }) => {
      for (const file of Array.from(files)) {
        const contentBase64 = await readAsDataUrl(file);
        await apiRequest(`/website/gallery/albums/${albumId}/images`, {
          method: 'POST',
          body: JSON.stringify({
            fileName: file.name,
            mimeType: file.type || 'image/jpeg',
            contentBase64,
            caption: file.name.replace(/\.[^/.]+$/, ''),
            isPublic: true,
          }),
        });
      }
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['website-gallery'] });
      void queryClient.invalidateQueries({ queryKey: ['public-gallery'] });
      void queryClient.invalidateQueries({ queryKey: ['public-gallery-album'] });
      void queryClient.invalidateQueries({ queryKey: ['public-unit-portal'] });
      setFeedback({ type: 'success', message: 'Photo(s) uploaded to album.' });
    },
    onError: (err) => {
      setFeedback({
        type: 'error',
        message: err instanceof ApiClientError ? err.message : 'Photo upload failed.',
      });
    },
  });

  const deleteImageMutation = useMutation({
    mutationFn: (imageId: string) => apiRequest(`/website/gallery/images/${imageId}`, { method: 'DELETE' }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['website-gallery'] });
      void queryClient.invalidateQueries({ queryKey: ['public-gallery'] });
      void queryClient.invalidateQueries({ queryKey: ['public-gallery-album'] });
      void queryClient.invalidateQueries({ queryKey: ['public-unit-portal'] });
    },
  });

  const createAchievementMutation = useMutation({
    mutationFn: () =>
      apiRequest('/website/achievements', {
        method: 'POST',
        body: JSON.stringify({
          ...newAchievement,
          cadetId: newAchievement.cadetId || null,
        }),
      }),
    onSuccess: () => {
      setNewAchievement({
        title: '',
        category: 'Competition',
        level: '',
        awardingBody: '',
        cadetId: '',
        description: '',
        isPublic: true,
        isFeatured: false,
      });
      void queryClient.invalidateQueries({ queryKey: ['website-achievements'] });
      setFeedback({ type: 'success', message: 'Achievement published.' });
    },
  });

  const deleteAchievementMutation = useMutation({
    mutationFn: (id: string) => apiRequest(`/website/achievements/${id}`, { method: 'DELETE' }),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ['website-achievements'] }),
  });

  const updateContactStatusMutation = useMutation({
    mutationFn: ({ id, status }: { id: string; status: string }) =>
      apiRequest(`/website/contact-submissions/${id}`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['website-contacts'] });
      void queryClient.invalidateQueries({ queryKey: ['website-settings'] });
    },
  });

  const requestSlugMutation = useMutation({
    mutationFn: () =>
      apiRequest('/website/slug-requests', {
        method: 'POST',
        body: JSON.stringify(slugForm),
      }),
    onSuccess: () => {
      setSlugForm({ requestedSlug: '', reason: '' });
      void queryClient.invalidateQueries({ queryKey: ['website-slug-requests'] });
      setFeedback({ type: 'success', message: 'Slug change request submitted for Super Admin review.' });
    },
    onError: (err) => {
      setFeedback({
        type: 'error',
        message: err instanceof ApiClientError ? err.message : 'Unable to submit slug request.',
      });
    },
  });

  const registerDomainMutation = useMutation({
    mutationFn: () =>
      apiRequest('/website/domains', {
        method: 'POST',
        body: JSON.stringify({ domain: domainInput }),
      }),
    onSuccess: () => {
      setDomainInput('');
      void queryClient.invalidateQueries({ queryKey: ['website-domains'] });
      setFeedback({ type: 'success', message: 'Domain registered. Follow DNS TXT instructions below.' });
    },
    onError: (err) => {
      setFeedback({
        type: 'error',
        message: err instanceof ApiClientError ? err.message : 'Unable to register domain.',
      });
    },
  });

  if (settingsQuery.isLoading || !s) {
    return <p className="text-sm text-slate-600">Loading Website Management console...</p>;
  }

  const navItems: WebsiteNavItem[] = s.navigationConfig ?? [];

  const moveNavItem = (index: number, delta: -1 | 1) => {
    const next = [...navItems];
    const target = index + delta;
    if (target < 0 || target >= next.length) return;
    const [moved] = next.splice(index, 1);
    next.splice(target, 0, moved);
    const reordered = next.map((item, idx) => ({ ...item, order: idx + 1 }));
    setDraft((prev) => ({ ...prev, navigationConfig: reordered }));
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="font-bold text-navy-950">Website Management</h1>
            <Badge
              variant={
                s.status === 'PUBLISHED'
                  ? 'success'
                  : s.status === 'SUSPENDED'
                    ? 'danger'
                    : 'warning'
              }
            >
              {s.status}
            </Badge>
          </div>
          <p className="text-sm text-slate-600">
            Public URL: <code className="rounded bg-slate-100 px-1.5 py-0.5 text-xs">/u/{s.unit.slug}</code> ·{' '}
            {s.analytics.totalVisits} visits · {s.analytics.unreadContacts} unread messages
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            variant="outline"
            onClick={() => previewDialogRef.current?.showModal()}
          >
            <Eye className="h-4 w-4" aria-hidden="true" />
            <span>Live Preview</span>
          </Button>
          <a
            href={`/u/${s.unit.slug}`}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 text-sm font-semibold text-slate-800 hover:bg-slate-50"
          >
            <ExternalLink className="h-4 w-4" aria-hidden="true" />
            <span>Open Portal</span>
          </a>

          {s.status !== 'SUSPENDED' ? (
            <Button
              type="button"
              variant={s.status === 'PUBLISHED' ? 'outline' : 'default'}
              disabled={saveSettingsMutation.isPending}
              onClick={() =>
                saveSettingsMutation.mutate({
                  status: s.status === 'PUBLISHED' ? 'DRAFT' : 'PUBLISHED',
                })
              }
            >
              <Globe className="h-4 w-4" aria-hidden="true" />
              <span>{s.status === 'PUBLISHED' ? 'Unpublish (Draft)' : 'Publish Website'}</span>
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

      <div
        role="tablist"
        aria-label="Website management sections"
        className="flex gap-5 overflow-x-auto border-b border-slate-200"
      >
        {[
          { id: 'general', label: 'General & Branding', icon: Globe },
          { id: 'content', label: 'Homepage & About', icon: Save },
          { id: 'navigation', label: 'Navigation', icon: Navigation },
          { id: 'cadets', label: 'Cadet Directory', icon: Users },
          { id: 'gallery', label: 'Gallery', icon: ImageIcon },
          { id: 'achievements', label: 'Achievements', icon: Award },
          { id: 'seo', label: 'SEO, Slug & Domains', icon: Search },
          { id: 'inbox', label: `Contact Inbox (${s.analytics.unreadContacts})`, icon: Inbox },
        ].map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setActiveTab(tab.id as WebsiteTab)}
              className={`flex shrink-0 items-center gap-1.5 pb-3 text-sm font-medium transition-colors ${
                active
                  ? 'border-b-2 border-[#ea580c] font-semibold text-[#d94e14]'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Icon className="h-4 w-4" aria-hidden="true" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* TAB 1: GENERAL & BRANDING */}
      {activeTab === 'general' ? (
        <Card>
          <CardHeader>
            <CardTitle>General Settings &amp; Branding</CardTitle>
            <CardDescription>Configure website identity, theme template, logo, banner, and contact visibility</CardDescription>
          </CardHeader>
          <CardContent className="space-y-5">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label htmlFor="ws-title" className="mb-1 block text-sm font-medium text-slate-800">
                  Website Title
                </label>
                <Input
                  id="ws-title"
                  value={s.siteTitle}
                  onChange={(e) => setDraft((p) => ({ ...p, siteTitle: e.target.value }))}
                />
              </div>

              <div className="sm:col-span-2">
                <span id="ws-template-label" className="mb-2 block text-sm font-medium text-slate-800">
                  Website Theme Template
                </span>
                <div
                  role="radiogroup"
                  aria-labelledby="ws-template-label"
                  className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3"
                >
                  {PORTAL_THEMES.map((tpl) => {
                    const selected = s.templateKey === tpl.id;
                    return (
                      <button
                        key={tpl.id}
                        type="button"
                        role="radio"
                        aria-checked={selected}
                        onClick={() => setDraft((p) => ({ ...p, templateKey: tpl.id }))}
                        className={`flex flex-col rounded-xl border p-3 text-left transition-all ${
                          selected
                            ? 'border-[#ea580c] bg-orange-50/50 ring-2 ring-[#ea580c]/30'
                            : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50/60'
                        }`}
                      >
                        {/* Miniature Portal Preview Strip */}
                        <div
                          className="mb-2.5 overflow-hidden rounded-lg border border-slate-200/80"
                          style={{ backgroundColor: tpl.swatches.surface }}
                          aria-hidden="true"
                        >
                          <div
                            className="flex h-3 items-center justify-between px-2"
                            style={{ backgroundColor: tpl.swatches.header }}
                          >
                            <span className="h-1 w-6 rounded-full bg-white/60" />
                            <span
                              className="h-1.5 w-3 rounded-full"
                              style={{ backgroundColor: tpl.swatches.accent }}
                            />
                          </div>
                          <div
                            className="flex h-8 items-center justify-between px-2.5"
                            style={{ backgroundColor: tpl.swatches.hero }}
                          >
                            <div className="space-y-1">
                              <span
                                className="block h-1.5 w-12 rounded-full"
                                style={{ backgroundColor: tpl.swatches.accent }}
                              />
                              <span className="block h-1 w-16 rounded-full bg-slate-400/50" />
                            </div>
                            <span className="h-5 w-7 rounded border border-white/20 bg-white/10" />
                          </div>
                        </div>

                        <div className="flex items-center justify-between gap-2">
                          <span className="text-sm font-semibold text-navy-950">{tpl.name}</span>
                          <span
                            className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                              selected
                                ? 'bg-[#ea580c] text-white'
                                : 'bg-slate-100 text-slate-600'
                            }`}
                          >
                            {selected ? 'Active' : tpl.recommendedFor}
                          </span>
                        </div>
                        <p className="mt-1 text-xs leading-relaxed text-slate-600">
                          {tpl.description}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="sm:col-span-2">
                <label htmlFor="ws-tagline" className="mb-1 block text-sm font-medium text-slate-800">
                  Tagline
                </label>
                <Input
                  id="ws-tagline"
                  value={s.tagline ?? ''}
                  onChange={(e) => setDraft((p) => ({ ...p, tagline: e.target.value }))}
                />
              </div>

              <div>
                <label htmlFor="ws-email" className="mb-1 block text-sm font-medium text-slate-800">
                  Public Email
                </label>
                <Input
                  id="ws-email"
                  type="email"
                  value={s.publicEmail ?? ''}
                  onChange={(e) => setDraft((p) => ({ ...p, publicEmail: e.target.value }))}
                />
              </div>

              <div>
                <label htmlFor="ws-phone" className="mb-1 block text-sm font-medium text-slate-800">
                  Public Phone
                </label>
                <Input
                  id="ws-phone"
                  value={s.publicPhone ?? ''}
                  onChange={(e) => setDraft((p) => ({ ...p, publicPhone: e.target.value }))}
                />
              </div>

              <div className="sm:col-span-2">
                <label htmlFor="ws-address" className="mb-1 block text-sm font-medium text-slate-800">
                  Public Address
                </label>
                <Input
                  id="ws-address"
                  value={s.publicAddress ?? ''}
                  onChange={(e) => setDraft((p) => ({ ...p, publicAddress: e.target.value }))}
                />
              </div>

              <div className="sm:col-span-2">
                <label htmlFor="ws-map" className="mb-1 block text-sm font-medium text-slate-800">
                  Map Location URL (optional)
                </label>
                <Input
                  id="ws-map"
                  placeholder="https://maps.google.com/..."
                  value={s.mapLocationUrl ?? ''}
                  onChange={(e) => setDraft((p) => ({ ...p, mapLocationUrl: e.target.value }))}
                />
              </div>
            </div>

            <div className="flex flex-wrap gap-6">
              <label className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={s.showContactEmail}
                  onChange={(e) => setDraft((p) => ({ ...p, showContactEmail: e.target.checked }))}
                  className="h-4 w-4 accent-navy-800"
                />
                <span>Display Public Email</span>
              </label>
              <label className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={s.showContactPhone}
                  onChange={(e) => setDraft((p) => ({ ...p, showContactPhone: e.target.checked }))}
                  className="h-4 w-4 accent-navy-800"
                />
                <span>Display Public Phone</span>
              </label>
            </div>

            <div className="grid grid-cols-1 gap-4 border-t border-slate-100 pt-4 sm:grid-cols-2 lg:grid-cols-4">
              {(
                [
                  { slot: 'logo', label: 'Unit Logo', url: s.logoUrl },
                  { slot: 'banner', label: 'Hero Banner', url: s.bannerUrl },
                  { slot: 'favicon', label: 'Favicon', url: s.faviconUrl },
                  { slot: 'ogImage', label: 'Social OG Image', url: s.ogImageUrl },
                ] as const
              ).map((item) => (
                <div key={item.slot} className="space-y-2 rounded-md border border-slate-200 p-3">
                  <p className="text-xs font-semibold text-slate-700">{item.label}</p>
                  {item.url ? (
                    <img src={item.url} alt={item.label} className="h-20 w-full rounded object-cover" />
                  ) : (
                    <div className="flex h-20 items-center justify-center rounded bg-slate-100 text-xs text-slate-400">
                      Not uploaded
                    </div>
                  )}
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (file) uploadBrandingMutation.mutate({ slot: item.slot, file });
                    }}
                    className="block w-full text-xs text-slate-600"
                  />
                </div>
              ))}
            </div>

            <Button
              type="button"
              disabled={saveSettingsMutation.isPending}
              onClick={() =>
                saveSettingsMutation.mutate({
                  siteTitle: s.siteTitle,
                  templateKey: s.templateKey,
                  tagline: s.tagline,
                  publicEmail: s.publicEmail,
                  publicPhone: s.publicPhone,
                  publicAddress: s.publicAddress,
                  mapLocationUrl: s.mapLocationUrl,
                  showContactEmail: s.showContactEmail,
                  showContactPhone: s.showContactPhone,
                })
              }
            >
              <Save className="h-4 w-4" aria-hidden="true" />
              <span>Save General Settings</span>
            </Button>
          </CardContent>
        </Card>
      ) : null}

      {/* TAB 2: HOMEPAGE & ABOUT */}
      {activeTab === 'content' ? (
        <Card>
          <CardHeader>
            <CardTitle>Homepage &amp; About Us Content</CardTitle>
            <CardDescription>Customize welcome narrative, unit history, objectives, and ANO public profile</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <label htmlFor="ws-welcome" className="mb-1 block text-sm font-medium text-slate-800">
                Homepage Welcome Message
              </label>
              <textarea
                id="ws-welcome"
                rows={3}
                value={s.welcomeMessage ?? ''}
                onChange={(e) => setDraft((p) => ({ ...p, welcomeMessage: e.target.value }))}
                className="w-full rounded-md border border-slate-300 p-2.5 text-sm"
              />
            </div>

            <div>
              <label htmlFor="ws-about" className="mb-1 block text-sm font-medium text-slate-800">
                About the Unit (Introduction)
              </label>
              <textarea
                id="ws-about"
                rows={3}
                value={s.aboutIntro ?? ''}
                onChange={(e) => setDraft((p) => ({ ...p, aboutIntro: e.target.value }))}
                className="w-full rounded-md border border-slate-300 p-2.5 text-sm"
              />
            </div>

            <div>
              <label htmlFor="ws-history" className="mb-1 block text-sm font-medium text-slate-800">
                Unit History
              </label>
              <textarea
                id="ws-history"
                rows={3}
                value={s.aboutHistory ?? ''}
                onChange={(e) => setDraft((p) => ({ ...p, aboutHistory: e.target.value }))}
                className="w-full rounded-md border border-slate-300 p-2.5 text-sm"
              />
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="ws-obj" className="mb-1 block text-sm font-medium text-slate-800">
                  Unit Objectives
                </label>
                <textarea
                  id="ws-obj"
                  rows={3}
                  value={s.objectives ?? ''}
                  onChange={(e) => setDraft((p) => ({ ...p, objectives: e.target.value }))}
                  className="w-full rounded-md border border-slate-300 p-2.5 text-sm"
                />
              </div>
              <div>
                <label htmlFor="ws-train" className="mb-1 block text-sm font-medium text-slate-800">
                  Training Highlights
                </label>
                <textarea
                  id="ws-train"
                  rows={3}
                  value={s.trainingHighlights ?? ''}
                  onChange={(e) => setDraft((p) => ({ ...p, trainingHighlights: e.target.value }))}
                  className="w-full rounded-md border border-slate-300 p-2.5 text-sm"
                />
              </div>
            </div>

            <div className="space-y-3 rounded-md border border-slate-200 bg-slate-50 p-4">
              <label className="flex items-center gap-2 text-sm font-medium">
                <input
                  type="checkbox"
                  checked={s.showAnoProfile}
                  onChange={(e) => setDraft((p) => ({ ...p, showAnoProfile: e.target.checked }))}
                  className="h-4 w-4 accent-navy-800"
                />
                <span>Display ANO / CTO Public Profile on Website</span>
              </label>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <Input
                  placeholder="ANO Name"
                  value={s.anoProfileName ?? ''}
                  onChange={(e) => setDraft((p) => ({ ...p, anoProfileName: e.target.value }))}
                />
                <Input
                  placeholder="ANO Rank (e.g., Lieutenant)"
                  value={s.anoProfileRank ?? ''}
                  onChange={(e) => setDraft((p) => ({ ...p, anoProfileRank: e.target.value }))}
                />
              </div>
              <textarea
                rows={2}
                placeholder="ANO public bio..."
                value={s.anoProfileBio ?? ''}
                onChange={(e) => setDraft((p) => ({ ...p, anoProfileBio: e.target.value }))}
                className="w-full rounded-md border border-slate-300 bg-white p-2.5 text-sm"
              />
            </div>

            <Button
              type="button"
              disabled={saveSettingsMutation.isPending}
              onClick={() =>
                saveSettingsMutation.mutate({
                  welcomeMessage: s.welcomeMessage,
                  aboutIntro: s.aboutIntro,
                  aboutHistory: s.aboutHistory,
                  objectives: s.objectives,
                  trainingHighlights: s.trainingHighlights,
                  showAnoProfile: s.showAnoProfile,
                  anoProfileName: s.anoProfileName,
                  anoProfileRank: s.anoProfileRank,
                  anoProfileBio: s.anoProfileBio,
                })
              }
            >
              <Save className="h-4 w-4" aria-hidden="true" />
              <span>Save Page Content</span>
            </Button>
          </CardContent>
        </Card>
      ) : null}

      {/* TAB 3: NAVIGATION */}
      {activeTab === 'navigation' ? (
        <Card>
          <CardHeader>
            <CardTitle>Navigation Menu Configuration</CardTitle>
            <CardDescription>Enable, disable, rename, and reorder public website sections</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              {navItems.map((item, idx) => (
                <div
                  key={item.key}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-slate-200 p-3"
                >
                  <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2.5 sm:gap-3">
                    <input
                      type="checkbox"
                      aria-label={`Enable ${item.label}`}
                      checked={item.enabled}
                      onChange={(e) => {
                        const next = navItems.map((n, i) =>
                          i === idx ? { ...n, enabled: e.target.checked } : n,
                        );
                        setDraft((p) => ({ ...p, navigationConfig: next }));
                      }}
                      className="h-4 w-4 shrink-0 accent-navy-800"
                    />
                    <Input
                      aria-label={`Label for ${item.key}`}
                      value={item.label}
                      onChange={(e) => {
                        const next = navItems.map((n, i) =>
                          i === idx ? { ...n, label: e.target.value } : n,
                        );
                        setDraft((p) => ({ ...p, navigationConfig: next }));
                      }}
                      className="h-9 w-full sm:w-48"
                    />
                    <span className="font-mono text-xs text-slate-400">/{item.key}</span>
                  </div>

                  <div className="flex gap-1">
                    <Button type="button" size="sm" variant="outline" disabled={idx === 0} onClick={() => moveNavItem(idx, -1)}>
                      <ArrowUp className="h-3.5 w-3.5" aria-hidden="true" />
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      disabled={idx === navItems.length - 1}
                      onClick={() => moveNavItem(idx, 1)}
                    >
                      <ArrowDown className="h-3.5 w-3.5" aria-hidden="true" />
                    </Button>
                  </div>
                </div>
              ))}
            </div>

            <Button
              type="button"
              onClick={() => saveSettingsMutation.mutate({ navigationConfig: navItems })}
            >
              <Save className="h-4 w-4" aria-hidden="true" />
              <span>Save Navigation</span>
            </Button>
          </CardContent>
        </Card>
      ) : null}

      {/* TAB 4: CADET DIRECTORY & PRIVACY */}
      {activeTab === 'cadets' ? (
        <Card>
          <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-3">
            <div>
              <CardTitle>Public Cadet Directory &amp; Privacy Controls</CardTitle>
              <CardDescription>
                Only explicitly approved cadets appear publicly. Phone, email, DOB, guardian details, and attendance are never exposed.
              </CardDescription>
            </div>
            <label className="flex items-center gap-2 text-sm font-medium">
              <input
                type="checkbox"
                checked={s.cadetDirectoryEnabled}
                onChange={(e) =>
                  saveSettingsMutation.mutate({ cadetDirectoryEnabled: e.target.checked })
                }
                className="h-4 w-4 accent-navy-800"
              />
              <span>Enable Public Cadet Directory</span>
            </label>
          </CardHeader>
          <CardContent>
            {cadetsQuery.isLoading ? (
              <p className="text-sm text-slate-600">Loading cadets...</p>
            ) : (
              <div tabIndex={0} role="region" aria-label="Cadet public visibility" className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 text-xs uppercase text-slate-500">
                      <th scope="col" className="py-2 pr-3">Cadet</th>
                      <th scope="col" className="py-2 pr-3">Published</th>
                      <th scope="col" className="py-2 pr-3">Minor &amp; Consent</th>
                      <th scope="col" className="py-2 pr-3">Visible Fields</th>
                      <th scope="col" className="py-2 text-right">Quick Save</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {(cadetsQuery.data ?? []).map((row) => {
                      const prof = row.publicProfile;
                      const current = {
                        isPublished: prof?.isPublished ?? false,
                        isMinor: prof?.isMinor ?? false,
                        guardianConsentVerified: prof?.guardianConsentVerified ?? false,
                        showRegistrationNumber: prof?.showRegistrationNumber ?? false,
                        showPhoto: prof?.showPhoto ?? true,
                        showBatch: prof?.showBatch ?? true,
                        showAchievements: prof?.showAchievements ?? true,
                        showParticipation: prof?.showParticipation ?? true,
                        shortBio: prof?.shortBio ?? '',
                      };

                      return (
                        <tr key={row.cadetId}>
                          <th scope="row" className="py-3 pr-3 font-medium text-slate-900">
                            <div>{row.fullName}</div>
                            <div className="text-xs font-normal text-slate-500">
                              {row.rank} · {row.batchName ?? 'No Batch'}
                            </div>
                          </th>
                          <td className="py-3 pr-3">
                            <Badge variant={current.isPublished ? 'success' : 'neutral'}>
                              {current.isPublished ? 'Published' : 'Private'}
                            </Badge>
                          </td>
                          <td className="py-3 pr-3 text-xs">
                            <label className="flex items-center gap-1.5">
                              <input
                                type="checkbox"
                                checked={current.isMinor}
                                onChange={(e) =>
                                  updateCadetProfileMutation.mutate({
                                    cadetId: row.cadetId,
                                    body: { ...current, isMinor: e.target.checked },
                                  })
                                }
                              />
                              <span>Minor</span>
                            </label>
                            <label className="mt-1 flex items-center gap-1.5">
                              <input
                                type="checkbox"
                                checked={current.guardianConsentVerified}
                                onChange={(e) =>
                                  updateCadetProfileMutation.mutate({
                                    cadetId: row.cadetId,
                                    body: { ...current, guardianConsentVerified: e.target.checked },
                                  })
                                }
                              />
                              <span>Guardian Consent</span>
                            </label>
                          </td>
                          <td className="py-3 pr-3 text-xs">
                            <div className="flex flex-wrap gap-3">
                              <label className="flex items-center gap-1">
                                <input
                                  type="checkbox"
                                  checked={current.showRegistrationNumber}
                                  onChange={(e) =>
                                    updateCadetProfileMutation.mutate({
                                      cadetId: row.cadetId,
                                      body: { ...current, showRegistrationNumber: e.target.checked },
                                    })
                                  }
                                />
                                <span>Reg No.</span>
                              </label>
                              <label className="flex items-center gap-1">
                                <input
                                  type="checkbox"
                                  checked={current.showBatch}
                                  onChange={(e) =>
                                    updateCadetProfileMutation.mutate({
                                      cadetId: row.cadetId,
                                      body: { ...current, showBatch: e.target.checked },
                                    })
                                  }
                                />
                                <span>Batch</span>
                              </label>
                              <label className="flex items-center gap-1">
                                <input
                                  type="checkbox"
                                  checked={current.showParticipation}
                                  onChange={(e) =>
                                    updateCadetProfileMutation.mutate({
                                      cadetId: row.cadetId,
                                      body: { ...current, showParticipation: e.target.checked },
                                    })
                                  }
                                />
                                <span>Events/Camps</span>
                              </label>
                            </div>
                          </td>
                          <td className="py-3 text-right">
                            <Button
                              type="button"
                              size="sm"
                              variant={current.isPublished ? 'outline' : 'default'}
                              onClick={() =>
                                updateCadetProfileMutation.mutate({
                                  cadetId: row.cadetId,
                                  body: { ...current, isPublished: !current.isPublished },
                                })
                              }
                            >
                              {current.isPublished ? 'Unpublish' : 'Approve & Publish'}
                            </Button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </CardContent>
        </Card>
      ) : null}

      {/* TAB 5: GALLERY */}
      {activeTab === 'gallery' ? (
        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Create Photo Album</CardTitle>
            </CardHeader>
            <CardContent className="grid grid-cols-1 gap-3 sm:grid-cols-4">
              <Input
                placeholder="Album title..."
                value={newAlbum.title}
                onChange={(e) => setNewAlbum((p) => ({ ...p, title: e.target.value }))}
              />
              <Input
                placeholder="Category (Camps, Parade...)"
                value={newAlbum.category}
                onChange={(e) => setNewAlbum((p) => ({ ...p, category: e.target.value }))}
              />
              <Input
                placeholder="Short description..."
                value={newAlbum.description}
                onChange={(e) => setNewAlbum((p) => ({ ...p, description: e.target.value }))}
              />
              <Button
                type="button"
                disabled={!newAlbum.title.trim() || createAlbumMutation.isPending}
                onClick={() => createAlbumMutation.mutate()}
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                <span>Create Album</span>
              </Button>
            </CardContent>
          </Card>

          <div className="space-y-4">
            {(galleryQuery.data ?? []).map((album) => (
              <Card key={album.id}>
                <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-3">
                  <div>
                    <CardTitle className="text-base">{album.title}</CardTitle>
                    <CardDescription>{album.category}</CardDescription>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant={album.isPublic ? 'success' : 'neutral'}>
                      {album.isPublic ? 'Published' : 'Draft'}
                    </Badge>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() =>
                        toggleAlbumPublicMutation.mutate({ id: album.id, isPublic: !album.isPublic })
                      }
                    >
                      {album.isPublic ? 'Unpublish' : 'Publish'}
                    </Button>
                    <label className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-xl bg-[#d94e14] px-3 text-xs font-semibold text-white hover:bg-[#c2410c]">
                      <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Upload Photos</span>
                      <input
                        type="file"
                        multiple
                        accept="image/png,image/jpeg,image/webp"
                        className="hidden"
                        onChange={(e) => {
                          if (e.target.files?.length) {
                            uploadGalleryImagesMutation.mutate({
                              albumId: album.id,
                              files: e.target.files,
                            });
                          }
                        }}
                      />
                    </label>
                  </div>
                </CardHeader>
                <CardContent>
                  {album.images.length === 0 ? (
                    <p className="text-sm text-slate-500">No photos in this album yet.</p>
                  ) : (
                    <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-6">
                      {album.images.map((img) => (
                        <div key={img.id} className="overflow-hidden rounded border border-slate-200">
                          {img.url ? (
                            <img src={img.url} alt={img.caption || album.title} className="h-24 w-full object-cover" />
                          ) : null}
                          <div className="flex items-center justify-between p-1.5 text-[11px]">
                            <span className="truncate">{img.caption || 'Photo'}</span>
                            <button
                              type="button"
                              onClick={() => deleteImageMutation.mutate(img.id)}
                              className="text-red-600 hover:text-red-800"
                              aria-label="Delete photo"
                            >
                              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      ) : null}

      {/* TAB 6: ACHIEVEMENTS */}
      {activeTab === 'achievements' ? (
        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Publish Achievement or Milestone</CardTitle>
            </CardHeader>
            <CardContent className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <Input
                placeholder="Achievement title..."
                value={newAchievement.title}
                onChange={(e) => setNewAchievement((p) => ({ ...p, title: e.target.value }))}
              />
              <Input
                placeholder="Category (Competition, Camp, Unit...)"
                value={newAchievement.category}
                onChange={(e) => setNewAchievement((p) => ({ ...p, category: e.target.value }))}
              />
              <Input
                placeholder="Level (Group, Directorate, National)"
                value={newAchievement.level}
                onChange={(e) => setNewAchievement((p) => ({ ...p, level: e.target.value }))}
              />
              <select
                value={newAchievement.cadetId}
                onChange={(e) => setNewAchievement((p) => ({ ...p, cadetId: e.target.value }))}
                className="h-10 rounded-md border border-slate-300 bg-white px-3 text-sm"
              >
                <option value="">Unit-level Milestone (No specific cadet)</option>
                {(cadetsQuery.data ?? []).map((c) => (
                  <option key={c.cadetId} value={c.cadetId}>
                    {c.fullName} ({c.registrationNumber})
                  </option>
                ))}
              </select>
              <Input
                placeholder="Description..."
                value={newAchievement.description}
                onChange={(e) => setNewAchievement((p) => ({ ...p, description: e.target.value }))}
              />
              <Button
                type="button"
                disabled={!newAchievement.title.trim() || createAchievementMutation.isPending}
                onClick={() => createAchievementMutation.mutate()}
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                <span>Add Achievement</span>
              </Button>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="divide-y divide-slate-100 pt-4">
              {(achievementsQuery.data ?? []).map((a) => (
                <div key={a.id} className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm">
                  <div>
                    <p className="font-semibold text-navy-950">{a.title}</p>
                    <p className="text-xs text-slate-500">
                      {a.category}
                      {a.level ? ` · ${a.level}` : ''}
                      {a.cadet ? ` · ${a.cadet.fullName}` : ''}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge variant={a.isPublic ? 'success' : 'neutral'}>
                      {a.isPublic ? 'Public' : 'Private'}
                    </Badge>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => deleteAchievementMutation.mutate(a.id)}
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    </Button>
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>
        </div>
      ) : null}

      {/* TAB 7: SEO, SLUG & DOMAINS */}
      {activeTab === 'seo' ? (
        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>SEO &amp; Search Indexing</CardTitle>
              <CardDescription>
                Sitemap: <code>/api/v1/public/units/{s.unit.slug}/sitemap.xml</code> · Robots:{' '}
                <code>/api/v1/public/units/{s.unit.slug}/robots.txt</code>
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <label htmlFor="seo-title" className="mb-1 block text-sm font-medium text-slate-800">
                  Meta Title
                </label>
                <Input
                  id="seo-title"
                  value={s.metaTitle ?? ''}
                  onChange={(e) => setDraft((p) => ({ ...p, metaTitle: e.target.value }))}
                />
              </div>
              <div>
                <label htmlFor="seo-desc" className="mb-1 block text-sm font-medium text-slate-800">
                  Meta Description
                </label>
                <textarea
                  id="seo-desc"
                  rows={2}
                  value={s.metaDescription ?? ''}
                  onChange={(e) => setDraft((p) => ({ ...p, metaDescription: e.target.value }))}
                  className="w-full rounded-md border border-slate-300 p-2.5 text-sm"
                />
              </div>
              <label className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={s.allowIndexing}
                  onChange={(e) => setDraft((p) => ({ ...p, allowIndexing: e.target.checked }))}
                  className="h-4 w-4 accent-navy-800"
                />
                <span>Allow search engine indexing (robots index, follow)</span>
              </label>
              <Button
                type="button"
                onClick={() =>
                  saveSettingsMutation.mutate({
                    metaTitle: s.metaTitle,
                    metaDescription: s.metaDescription,
                    allowIndexing: s.allowIndexing,
                  })
                }
              >
                Save SEO Settings
              </Button>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Request Website URL Slug Change</CardTitle>
              <CardDescription>
                Current URL: <code>/u/{s.unit.slug}</code>. Approved changes automatically redirect old URLs.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <Input
                  placeholder="new-unit-slug"
                  value={slugForm.requestedSlug}
                  onChange={(e) => setSlugForm((p) => ({ ...p, requestedSlug: e.target.value }))}
                />
                <Input
                  placeholder="Reason for slug change..."
                  value={slugForm.reason}
                  onChange={(e) => setSlugForm((p) => ({ ...p, reason: e.target.value }))}
                />
                <Button
                  type="button"
                  disabled={!slugForm.requestedSlug.trim() || requestSlugMutation.isPending}
                  onClick={() => requestSlugMutation.mutate()}
                >
                  Request Slug Change
                </Button>
              </div>

              {(slugRequestsQuery.data?.length ?? 0) > 0 ? (
                <div className="space-y-2 text-sm">
                  {slugRequestsQuery.data?.map((req) => (
                    <div key={req.id} className="flex flex-wrap items-center justify-between gap-2 rounded border border-slate-200 p-2.5">
                      <span>
                        Requested: <code>{req.requestedSlug}</code>
                      </span>
                      <Badge
                        variant={
                          req.status === 'APPROVED'
                            ? 'success'
                            : req.status === 'REJECTED'
                              ? 'danger'
                              : 'warning'
                        }
                      >
                        {req.status}
                      </Badge>
                    </div>
                  ))}
                </div>
              ) : null}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Custom Domain Mapping (Future-Ready)</CardTitle>
              <CardDescription>
                {domainsQuery.data?.customDomainsEnabled
                  ? 'Register your institutional domain and configure the DNS TXT verification record.'
                  : 'Custom domains are currently disabled by Platform Super Admin settings.'}
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              {domainsQuery.data?.customDomainsEnabled ? (
                <div className="flex gap-2">
                  <Input
                    placeholder="ncc.yourcollege.ac.in"
                    value={domainInput}
                    onChange={(e) => setDomainInput(e.target.value)}
                  />
                  <Button type="button" onClick={() => registerDomainMutation.mutate()}>
                    Register Domain
                  </Button>
                </div>
              ) : null}
              {(domainsQuery.data?.domains ?? []).map((d) => (
                <div key={d.id} className="rounded border border-slate-200 p-3 text-xs">
                  <p className="font-semibold text-navy-950">{d.domain}</p>
                  <p className="mt-1 text-slate-600">
                    DNS TXT Record: <code>{d.verificationToken}</code> · Status: {d.verificationStatus}
                  </p>
                </div>
              ))}
            </CardContent>
          </Card>
        </div>
      ) : null}

      {/* TAB 8: CONTACT INBOX */}
      {activeTab === 'inbox' ? (
        <Card>
          <CardHeader>
            <CardTitle>Visitor Contact Submissions</CardTitle>
            <CardDescription>Inquiries submitted from your unit website Contact Us page</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {(contactsQuery.data?.length ?? 0) === 0 ? (
              <p className="text-sm text-slate-500">No visitor messages yet.</p>
            ) : (
              contactsQuery.data?.map((msg) => (
                <div key={msg.id} className="rounded-md border border-slate-200 p-4 text-sm">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="font-semibold text-navy-950">{msg.subject}</p>
                      <p className="text-xs text-slate-500">
                        {msg.visitorName} ({msg.visitorEmail}) ·{' '}
                        {new Date(msg.createdAt).toLocaleString()}
                      </p>
                    </div>
                    <select
                      aria-label={`Status for ${msg.subject}`}
                      value={msg.status}
                      onChange={(e) =>
                        updateContactStatusMutation.mutate({ id: msg.id, status: e.target.value })
                      }
                      className="h-8 rounded-md border border-slate-300 bg-white px-2 text-xs"
                    >
                      <option value="NEW">New</option>
                      <option value="READ">Read</option>
                      <option value="REPLIED">Replied</option>
                      <option value="ARCHIVED">Archived</option>
                    </select>
                  </div>
                  <p className="mt-2 whitespace-pre-line text-slate-700">{msg.message}</p>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      ) : null}

      <dialog
        ref={previewDialogRef}
        aria-labelledby="website-preview-title"
        className="h-[90dvh] w-[calc(100dvw-1.5rem)] max-w-6xl rounded-xl border border-slate-200 bg-white p-0 shadow-2xl backdrop:bg-slate-900/60"
      >
        <div className="flex h-full flex-col">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-4 py-3">
            <div>
              <h1 id="website-preview-title" className="text-sm font-semibold text-navy-950">
                Live Portal Preview (/u/{s.unit.slug})
              </h1>
              <p className="text-xs text-slate-500">
                Switch between desktop and 375px mobile frame to verify layout before publishing.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Button
                type="button"
                size="sm"
                variant={previewViewport === 'desktop' ? 'default' : 'outline'}
                onClick={() => setPreviewViewport('desktop')}
              >
                <Monitor className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Desktop</span>
              </Button>
              <Button
                type="button"
                size="sm"
                variant={previewViewport === 'mobile' ? 'default' : 'outline'}
                onClick={() => setPreviewViewport('mobile')}
              >
                <Smartphone className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Mobile</span>
              </Button>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => setPreviewNonce((n) => n + 1)}
              >
                <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Refresh</span>
              </Button>
              <button
                type="button"
                autoFocus
                onClick={() => previewDialogRef.current?.close()}
                aria-label="Close live preview"
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </div>
          <div className="flex flex-1 justify-center overflow-auto bg-slate-100 p-3">
            <iframe
              key={previewNonce}
              title={`Live preview for ${s.unit.name}`}
              src={`/u/${s.unit.slug}?preview=${previewNonce}`}
              className={`h-full rounded-lg border border-slate-300 bg-white shadow-sm transition-all ${
                previewViewport === 'mobile' ? 'w-[375px]' : 'w-full'
              }`}
            />
          </div>
        </div>
      </dialog>
    </div>
  );
}
