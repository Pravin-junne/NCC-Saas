import { CertificateCategory, NccWing } from './operations';

export type WebsiteStatus = 'DRAFT' | 'PUBLISHED' | 'SUSPENDED';

export interface WebsiteNavItem {
  key: string;
  label: string;
  enabled: boolean;
  order: number;
}

export interface PublicUnitPortalOverview {
  redirectSlug: string | null;
  unit?: {
    id: string;
    name: string;
    slug: string;
    institutionName: string;
    wing: NccWing;
    unitType: string;
    city: string;
    state: string;
  };
  website?: {
    templateKey: string;
    siteTitle: string;
    tagline: string | null;
    welcomeMessage: string | null;
    aboutIntro: string | null;
    aboutHistory: string | null;
    objectives: string | null;
    trainingHighlights: string | null;
    anoProfile: {
      name: string;
      rank: string | null;
      bio: string | null;
    } | null;
    contact: {
      address: string;
      email: string | null;
      phone: string | null;
      mapLocationUrl: string | null;
    };
    branding: {
      logoUrl: string | null;
      faviconUrl: string | null;
      bannerUrl: string | null;
      ogImageUrl: string | null;
    };
    seo: {
      metaTitle: string;
      metaDescription: string;
      allowIndexing: boolean;
    };
    cadetDirectoryEnabled: boolean;
    navigation: WebsiteNavItem[];
  };
  highlights?: {
    publicCadetCount: number;
    upcomingEvents: Array<{
      id: string;
      slug: string | null;
      title: string;
      category: string;
      eventDate: string;
      venue: string | null;
      description: string | null;
      bannerUrl: string | null;
    }>;
    recentReports: Array<{
      id: string;
      slug: string | null;
      title: string;
      category: string;
      eventDate: string;
      venue: string | null;
      reportSummary: string | null;
      bannerUrl: string | null;
    }>;
    recentNotices: Array<{
      id: string;
      title: string;
      category: string;
      content: string;
      isPinned: boolean;
      publishAt: string | null;
      expiresAt: string | null;
      attachmentUrl: string | null;
      createdAt: string;
    }>;
    latestGallery: Array<{
      id: string;
      caption: string | null;
      imageUrl: string | null;
      album: {
        id: string;
        slug: string | null;
        title: string;
        category?: string;
        eventDate?: string | null;
      };
    }>;
    featuredAchievements: Array<{
      id: string;
      title: string;
      category: string;
      level: string | null;
      awardingBody: string | null;
      achievedAt: string | null;
      description: string | null;
      photoUrl: string | null;
      cadetName: string | null;
      cadetSlug: string | null;
    }>;
  };
}

export interface PublicCadetSummary {
  slug: string;
  fullName: string;
  rank: string;
  wing: NccWing;
  division: string | null;
  registrationNumber: string | null;
  photoUrl: string | null;
  batch: { id: string; name: string; academicYear: string } | null;
  shortBio: string | null;
  achievements: Array<{ id: string; title: string; level: string | null }>;
}

export interface PublicCadetDetail extends PublicCadetSummary {
  achievements: Array<{
    id: string;
    title: string;
    category: string;
    level: string | null;
    awardingBody: string | null;
    achievedAt: string | null;
    description: string | null;
  }>;
  participation: {
    camps: Array<{ name: string; category: string; location: string; startDate: string }>;
    events: Array<{
      slug: string | null;
      title: string;
      eventDate: string;
      category: string;
      role: string | null;
      achievementNote: string | null;
    }>;
  } | null;
}

export interface PublicGalleryAlbumSummary {
  id: string;
  slug: string;
  title: string;
  description: string | null;
  category: string;
  eventDate: string | null;
  coverUrl: string | null;
  imageCount: number;
  previewImages: Array<{ id: string; caption: string | null; url: string | null }>;
}

export interface PublicStudyMaterialItem {
  id: string;
  title: string;
  description: string | null;
  category: string;
  wing: NccWing | null;
  certificateLevel: CertificateCategory | null;
  createdAt: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  previewUrl: string;
  downloadUrl: string;
}

export interface PublicEventItem {
  id: string;
  slug: string;
  title: string;
  category: string;
  eventDate: string;
  venue: string | null;
  description: string | null;
  reportSummary: string | null;
  outcomes: string | null;
  bannerUrl: string | null;
  reportUrl: string | null;
}

export type UnitTemplateKey =
  | 'classic-navy'
  | 'modern-slate'
  | 'heritage-crest'
  | 'army-crimson'
  | 'naval-cobalt'
  | 'air-azure';

export interface WebsiteSettingsResponse {
  id: string;
  unitId: string;
  status: WebsiteStatus;
  templateKey: UnitTemplateKey;
  siteTitle: string;
  tagline: string | null;
  welcomeMessage: string | null;
  aboutIntro: string | null;
  aboutHistory: string | null;
  objectives: string | null;
  trainingHighlights: string | null;
  anoProfileName: string | null;
  anoProfileRank: string | null;
  anoProfileBio: string | null;
  showAnoProfile: boolean;
  showContactPhone: boolean;
  showContactEmail: boolean;
  publicEmail: string | null;
  publicPhone: string | null;
  publicAddress: string | null;
  mapLocationUrl: string | null;
  metaTitle: string | null;
  metaDescription: string | null;
  allowIndexing: boolean;
  cadetDirectoryEnabled: boolean;
  navigationConfig: WebsiteNavItem[] | null;
  logoUrl: string | null;
  faviconUrl: string | null;
  bannerUrl: string | null;
  ogImageUrl: string | null;
  unit: {
    id: string;
    name: string;
    slug: string;
    publicPortalEnabled: boolean;
  };
  analytics: {
    totalVisits: number;
    unreadContacts: number;
    storageUsedBytes: number;
  };
}
