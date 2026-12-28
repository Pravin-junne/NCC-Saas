import { NccWing } from '@/types/operations';
import { UnitTemplateKey } from '@/types/website';

export type { UnitTemplateKey };

export interface PortalThemeCatalogItem {
  id: UnitTemplateKey;
  name: string;
  description: string;
  recommendedFor: string;
  swatches: {
    header: string;
    hero: string;
    accent: string;
    surface: string;
  };
}

export const PORTAL_THEMES: PortalThemeCatalogItem[] = [
  {
    id: 'classic-navy',
    name: 'Classic Navy',
    description: 'Official ceremonial navy & brass gold portal with structured contrast.',
    recommendedFor: 'All NCC Units',
    swatches: {
      header: '#091529',
      hero: '#0f203d',
      accent: '#fbbf24',
      surface: '#f8fafc',
    },
  },
  {
    id: 'modern-slate',
    name: 'Modern Slate',
    description: 'Bright editorial canvas with crisp slate headers and sky-blue accents.',
    recommendedFor: 'Colleges & Tech Campuses',
    swatches: {
      header: '#ffffff',
      hero: '#f1f5f9',
      accent: '#0284c7',
      surface: '#f8fafc',
    },
  },
  {
    id: 'heritage-crest',
    name: 'Heritage Crest',
    description: 'Warm parchment surfaces paired with midnight navy & antique gold trim.',
    recommendedFor: 'Heritage Institutions',
    swatches: {
      header: '#091529',
      hero: '#071122',
      accent: '#f59e0b',
      surface: '#fdfbf7',
    },
  },
  {
    id: 'army-crimson',
    name: 'Army Crimson',
    description: 'Regimental crimson & charcoal command styling with brass highlights.',
    recommendedFor: 'Army Wing Units',
    swatches: {
      header: '#2b0b12',
      hero: '#450a0a',
      accent: '#fbbf24',
      surface: '#fafaf9',
    },
  },
  {
    id: 'naval-cobalt',
    name: 'Naval Cobalt',
    description: 'Deep maritime cobalt & crisp white decks with ceremonial gold accents.',
    recommendedFor: 'Naval Wing Units',
    swatches: {
      header: '#071a3d',
      hero: '#0c2d6b',
      accent: '#38bdf8',
      surface: '#f8fafc',
    },
  },
  {
    id: 'air-azure',
    name: 'Air Azure',
    description: 'High-altitude midnight slate & azure horizon aesthetic for air squadrons.',
    recommendedFor: 'Air Wing Squadrons',
    swatches: {
      header: '#0c192c',
      hero: '#082f49',
      accent: '#38bdf8',
      surface: '#f8fafc',
    },
  },
];

export interface UnitPortalTheme {
  key: UnitTemplateKey;
  isLightHero: boolean;
  pageBg: string;
  utilityBarBg: string;
  utilityBarBorder: string;
  utilityBarText: string;
  utilityBarLink: string;
  headerBg: string;
  headerTitleText: string;
  headerSubText: string;
  navTrackBg: string;
  navLinkActive: string;
  navLinkIdle: string;
  navCtaBtn: string;
  navDropdownPanel: string;
  navDropdownItemActive: string;
  navDropdownItemIdle: string;
  mobileButtonClass: string;
  heroSection: string;
  heroOverlay: string;
  heroTitle: string;
  heroSubtitle: string;
  heroBody: string;
  heroPrimaryBtn: string;
  heroSecondaryBtn: string;
  heroGhostBtn: string;
  heroDossierCard: string;
  heroDossierHeader: string;
  heroDossierStat: string;
  heroDossierStatLabel: string;
  heroDossierStatValue: string;
  heroDossierFooter: string;
  subpageHeaderBg: string;
  subpageHeaderTitle: string;
  subpageHeaderSub: string;
  subpageBackLink: string;
  sectionAltBg: string;
  sectionCardBorder: string;
  eyebrowColor: string;
  honourBandBg: string;
  honourCardBg: string;
  ctaBannerBg: string;
  footerBg: string;
}

export function normalizeTemplateKey(key?: string | null): UnitTemplateKey {
  if (
    key === 'modern-slate' ||
    key === 'heritage-crest' ||
    key === 'army-crimson' ||
    key === 'naval-cobalt' ||
    key === 'air-azure'
  ) {
    return key;
  }
  return 'classic-navy';
}

export function getUnitPortalTheme(templateKey?: string | null): UnitPortalTheme {
  const key = normalizeTemplateKey(templateKey);

  if (key === 'modern-slate') {
    return {
      key,
      isLightHero: true,
      pageBg: 'bg-slate-50',
      utilityBarBg: 'bg-navy-950',
      utilityBarBorder: 'border-navy-900',
      utilityBarText: 'text-slate-300',
      utilityBarLink: 'text-amber-300 hover:text-amber-200',
      headerBg: 'bg-white/95 text-slate-950 border-slate-200/90',
      headerTitleText: 'text-navy-950',
      headerSubText: 'text-slate-500',
      navTrackBg: 'border border-slate-200/80 bg-slate-100/85',
      navLinkActive: 'bg-white font-semibold text-navy-950 shadow-sm ring-1 ring-navy-950/10',
      navLinkIdle: 'text-slate-600 hover:bg-white/70 hover:text-navy-950',
      navCtaBtn:
        'bg-[#ea580c] text-white shadow-sm hover:bg-[#d94e14]',
      navDropdownPanel: 'border-slate-200 bg-white text-slate-900 shadow-elevated',
      navDropdownItemActive: 'bg-orange-50 text-[#d94e14] font-semibold',
      navDropdownItemIdle: 'text-slate-700 hover:bg-slate-100 hover:text-navy-950',
      mobileButtonClass: 'border-slate-300 bg-white text-slate-800 hover:bg-slate-100',
      heroSection:
        'bg-gradient-to-b from-white via-[#fffaf6] to-[#f8fafc] text-slate-950 border-b border-slate-200/80',
      heroOverlay:
        'bg-[radial-gradient(circle_at_top_right,rgba(234,88,12,0.08),transparent_44%),radial-gradient(circle_at_bottom_left,rgba(15,32,61,0.06),transparent_42%)]',
      heroTitle: 'text-navy-950',
      heroSubtitle: 'text-[#d94e14]',
      heroBody: 'text-slate-600',
      heroPrimaryBtn:
        'bg-[#ea580c] text-white shadow-lg shadow-orange-600/20 hover:bg-[#d94e14]',
      heroSecondaryBtn:
        'border-slate-300 bg-white text-navy-950 hover:bg-slate-100',
      heroGhostBtn: 'text-slate-700 hover:bg-slate-200/60 hover:text-navy-950',
      heroDossierCard:
        'border-slate-200/90 bg-white/95 text-slate-900 shadow-[0_20px_50px_-12px_rgba(15,23,42,0.1)] backdrop-blur-md',
      heroDossierHeader: 'border-navy-900 bg-gradient-to-r from-navy-950 to-navy-900 text-white',
      heroDossierStat: 'border-slate-200/80 bg-slate-50/90',
      heroDossierStatLabel: 'text-slate-500',
      heroDossierStatValue: 'text-navy-950',
      heroDossierFooter: 'border-slate-200 bg-orange-50/70 text-[#d94e14]',
      subpageHeaderBg:
        'border-b border-slate-200 bg-gradient-to-b from-white via-[#fffaf6] to-slate-50 text-slate-950',
      subpageHeaderTitle: 'text-navy-950',
      subpageHeaderSub: 'text-slate-600',
      subpageBackLink: 'text-navy-800 hover:text-[#d94e14]',
      sectionAltBg: 'bg-slate-50',
      sectionCardBorder: 'border-slate-200/90',
      eyebrowColor: 'text-[#d94e14]',
      honourBandBg: 'bg-navy-950 text-white',
      honourCardBg: 'border-white/10 bg-white/5 hover:bg-white/10',
      ctaBannerBg: 'border-orange-200/80 bg-gradient-to-r from-navy-950 via-navy-900 to-slate-900 text-white',
      footerBg: 'border-t-4 border-[#ea580c] bg-navy-950 text-slate-200',
    };
  }

  if (key === 'heritage-crest') {
    return {
      key,
      isLightHero: false,
      pageBg: 'bg-[#fdfbf7]',
      utilityBarBg: 'bg-[#111c33]',
      utilityBarBorder: 'border-amber-500/30',
      utilityBarText: 'text-amber-100/90',
      utilityBarLink: 'text-amber-300 hover:text-amber-200',
      headerBg: 'bg-navy-950/95 text-white border-amber-500/40',
      headerTitleText: 'text-white',
      headerSubText: 'text-amber-100/75',
      navTrackBg: 'border border-amber-400/20 bg-white/5',
      navLinkActive:
        'bg-amber-400 font-semibold text-navy-950 shadow-sm ring-1 ring-amber-300',
      navLinkIdle: 'text-slate-200 hover:bg-white/10 hover:text-amber-200',
      navCtaBtn:
        'border border-amber-300/40 bg-amber-400/15 text-amber-200 hover:bg-amber-400 hover:text-navy-950',
      navDropdownPanel: 'border-amber-400/30 bg-navy-950 text-white shadow-2xl',
      navDropdownItemActive: 'bg-amber-400 text-navy-950 font-semibold',
      navDropdownItemIdle: 'text-slate-200 hover:bg-white/10 hover:text-amber-200',
      mobileButtonClass: 'border-amber-400/30 text-amber-100 hover:bg-white/10',
      heroSection:
        'bg-gradient-to-br from-[#071122] via-navy-950 to-[#1a2234] text-white border-b-4 border-amber-500/70',
      heroOverlay:
        'bg-[radial-gradient(circle_at_top_right,rgba(245,158,11,0.24),transparent_50%),radial-gradient(circle_at_bottom_left,rgba(217,119,6,0.12),transparent_45%)]',
      heroTitle: 'text-white',
      heroSubtitle: 'text-amber-300',
      heroBody: 'text-slate-200',
      heroPrimaryBtn:
        'bg-amber-400 font-semibold text-navy-950 shadow-lg shadow-amber-500/25 hover:bg-amber-300',
      heroSecondaryBtn:
        'border-amber-300/40 bg-amber-400/10 text-amber-100 hover:bg-amber-400/20',
      heroGhostBtn: 'text-amber-100 hover:bg-white/10 hover:text-white',
      heroDossierCard:
        'border-amber-400/35 bg-navy-950/80 text-white shadow-2xl ring-1 ring-amber-400/20 backdrop-blur-md',
      heroDossierHeader: 'border-amber-400/20 bg-gradient-to-r from-navy-900 to-navy-950 text-white',
      heroDossierStat: 'border-amber-400/20 bg-white/5',
      heroDossierStatLabel: 'text-amber-100/75',
      heroDossierStatValue: 'text-white',
      heroDossierFooter: 'border-amber-400/20 bg-amber-500/15 text-amber-200',
      subpageHeaderBg:
        'border-b-2 border-amber-500/40 bg-gradient-to-r from-[#071122] via-navy-950 to-navy-900 text-white',
      subpageHeaderTitle: 'text-white',
      subpageHeaderSub: 'text-amber-100/80',
      subpageBackLink: 'text-amber-200 hover:text-amber-100',
      sectionAltBg: 'bg-[#f6f1e6]',
      sectionCardBorder: 'border-amber-200/80',
      eyebrowColor: 'text-amber-700',
      honourBandBg: 'bg-[#071122] text-white border-y border-amber-500/30',
      honourCardBg: 'border-amber-400/20 bg-white/5 hover:bg-white/10',
      ctaBannerBg:
        'border-amber-400/30 bg-gradient-to-r from-navy-950 via-navy-900 to-[#1f293d] text-white',
      footerBg: 'border-t-4 border-amber-500 bg-[#071122] text-slate-200',
    };
  }

  if (key === 'army-crimson') {
    return {
      key,
      isLightHero: false,
      pageBg: 'bg-stone-50',
      utilityBarBg: 'bg-[#2b0b12]',
      utilityBarBorder: 'border-red-900/60',
      utilityBarText: 'text-stone-200',
      utilityBarLink: 'text-amber-300 hover:text-amber-200',
      headerBg: 'bg-[#1c0a0f]/95 text-white border-red-900/60',
      headerTitleText: 'text-white',
      headerSubText: 'text-red-200/80',
      navTrackBg: 'border border-red-300/15 bg-white/5',
      navLinkActive: 'bg-amber-400 font-semibold text-stone-950 shadow-sm',
      navLinkIdle: 'text-stone-200 hover:bg-white/10 hover:text-white',
      navCtaBtn:
        'border border-amber-300/35 bg-amber-400/15 text-amber-200 hover:bg-amber-400 hover:text-stone-950',
      navDropdownPanel: 'border-red-900/60 bg-[#1c0a0f] text-white shadow-2xl',
      navDropdownItemActive: 'bg-amber-400 text-stone-950 font-semibold',
      navDropdownItemIdle: 'text-stone-200 hover:bg-white/10 hover:text-white',
      mobileButtonClass: 'border-red-300/25 text-white hover:bg-white/10',
      heroSection:
        'bg-gradient-to-br from-[#2b0b12] via-[#450a0a] to-stone-950 text-white border-b-4 border-amber-500/80',
      heroOverlay:
        'bg-[radial-gradient(circle_at_top_right,rgba(245,158,11,0.22),transparent_48%),radial-gradient(circle_at_bottom_left,rgba(185,28,28,0.25),transparent_45%)]',
      heroTitle: 'text-white',
      heroSubtitle: 'text-amber-300',
      heroBody: 'text-stone-200',
      heroPrimaryBtn:
        'bg-amber-400 font-semibold text-stone-950 shadow-lg shadow-amber-500/20 hover:bg-amber-300',
      heroSecondaryBtn: 'border-white/30 bg-white/10 text-white hover:bg-white/20',
      heroGhostBtn: 'text-stone-100 hover:bg-white/10 hover:text-white',
      heroDossierCard:
        'border-red-300/20 bg-stone-950/60 text-white shadow-2xl backdrop-blur-md',
      heroDossierHeader: 'border-red-300/15 bg-[#2b0b12]/70 text-white',
      heroDossierStat: 'border-white/10 bg-white/5',
      heroDossierStatLabel: 'text-stone-300',
      heroDossierStatValue: 'text-white',
      heroDossierFooter: 'border-white/10 bg-amber-400/15 text-amber-200',
      subpageHeaderBg:
        'border-b border-red-900/50 bg-gradient-to-r from-[#2b0b12] via-[#450a0a] to-stone-900 text-white',
      subpageHeaderTitle: 'text-white',
      subpageHeaderSub: 'text-stone-300',
      subpageBackLink: 'text-amber-300 hover:text-amber-200',
      sectionAltBg: 'bg-stone-100',
      sectionCardBorder: 'border-stone-200',
      eyebrowColor: 'text-red-800',
      honourBandBg: 'bg-[#1c0a0f] text-white',
      honourCardBg: 'border-red-400/15 bg-white/5 hover:bg-white/10',
      ctaBannerBg:
        'border-red-900/30 bg-gradient-to-r from-[#3b0a14] via-[#2b0b12] to-stone-950 text-white',
      footerBg: 'border-t-4 border-red-700 bg-[#14070a] text-stone-200',
    };
  }

  if (key === 'naval-cobalt') {
    return {
      key,
      isLightHero: false,
      pageBg: 'bg-slate-50',
      utilityBarBg: 'bg-[#061533]',
      utilityBarBorder: 'border-blue-900/60',
      utilityBarText: 'text-blue-100',
      utilityBarLink: 'text-sky-300 hover:text-sky-200',
      headerBg: 'bg-[#071a3d]/95 text-white border-blue-800/70',
      headerTitleText: 'text-white',
      headerSubText: 'text-blue-200/80',
      navTrackBg: 'border border-blue-300/15 bg-white/5',
      navLinkActive: 'bg-sky-400 font-semibold text-slate-950 shadow-sm',
      navLinkIdle: 'text-blue-100 hover:bg-white/10 hover:text-white',
      navCtaBtn:
        'border border-sky-300/35 bg-sky-400/15 text-sky-200 hover:bg-sky-400 hover:text-slate-950',
      navDropdownPanel: 'border-blue-800/70 bg-[#071a3d] text-white shadow-2xl',
      navDropdownItemActive: 'bg-sky-400 text-slate-950 font-semibold',
      navDropdownItemIdle: 'text-blue-100 hover:bg-white/10 hover:text-white',
      mobileButtonClass: 'border-blue-300/25 text-white hover:bg-white/10',
      heroSection:
        'bg-gradient-to-br from-[#061533] via-[#0c2d6b] to-slate-950 text-white border-b-4 border-sky-400/70',
      heroOverlay:
        'bg-[radial-gradient(circle_at_top_right,rgba(56,189,248,0.22),transparent_48%),radial-gradient(circle_at_bottom_left,rgba(251,191,36,0.14),transparent_45%)]',
      heroTitle: 'text-white',
      heroSubtitle: 'text-sky-300',
      heroBody: 'text-blue-100/90',
      heroPrimaryBtn:
        'bg-sky-400 font-semibold text-slate-950 shadow-lg shadow-sky-500/20 hover:bg-sky-300',
      heroSecondaryBtn: 'border-white/30 bg-white/10 text-white hover:bg-white/20',
      heroGhostBtn: 'text-blue-100 hover:bg-white/10 hover:text-white',
      heroDossierCard:
        'border-blue-300/20 bg-[#061533]/75 text-white shadow-2xl backdrop-blur-md',
      heroDossierHeader: 'border-blue-300/15 bg-[#071a3d]/80 text-white',
      heroDossierStat: 'border-white/10 bg-white/5',
      heroDossierStatLabel: 'text-blue-200/80',
      heroDossierStatValue: 'text-white',
      heroDossierFooter: 'border-white/10 bg-sky-400/15 text-sky-200',
      subpageHeaderBg:
        'border-b border-blue-900/60 bg-gradient-to-r from-[#061533] via-[#0c2d6b] to-slate-900 text-white',
      subpageHeaderTitle: 'text-white',
      subpageHeaderSub: 'text-blue-100/80',
      subpageBackLink: 'text-sky-300 hover:text-sky-200',
      sectionAltBg: 'bg-blue-50/50',
      sectionCardBorder: 'border-slate-200',
      eyebrowColor: 'text-blue-800',
      honourBandBg: 'bg-[#061533] text-white',
      honourCardBg: 'border-blue-300/15 bg-white/5 hover:bg-white/10',
      ctaBannerBg:
        'border-blue-900/30 bg-gradient-to-r from-[#0c2d6b] via-[#071a3d] to-slate-950 text-white',
      footerBg: 'border-t-4 border-sky-400 bg-[#040e24] text-slate-200',
    };
  }

  if (key === 'air-azure') {
    return {
      key,
      isLightHero: false,
      pageBg: 'bg-slate-50',
      utilityBarBg: 'bg-[#081a2b]',
      utilityBarBorder: 'border-sky-900/60',
      utilityBarText: 'text-sky-100',
      utilityBarLink: 'text-sky-300 hover:text-sky-200',
      headerBg: 'bg-[#0c192c]/95 text-white border-sky-800/50',
      headerTitleText: 'text-white',
      headerSubText: 'text-sky-200/80',
      navTrackBg: 'border border-sky-300/15 bg-white/5',
      navLinkActive: 'bg-sky-300 font-semibold text-slate-950 shadow-sm',
      navLinkIdle: 'text-slate-200 hover:bg-white/10 hover:text-white',
      navCtaBtn:
        'border border-sky-300/35 bg-sky-300/15 text-sky-200 hover:bg-sky-300 hover:text-slate-950',
      navDropdownPanel: 'border-sky-800/60 bg-[#0c192c] text-white shadow-2xl',
      navDropdownItemActive: 'bg-sky-300 text-slate-950 font-semibold',
      navDropdownItemIdle: 'text-slate-200 hover:bg-white/10 hover:text-white',
      mobileButtonClass: 'border-sky-300/25 text-white hover:bg-white/10',
      heroSection:
        'bg-gradient-to-br from-[#0c192c] via-[#082f49] to-slate-950 text-white border-b-4 border-sky-400',
      heroOverlay:
        'bg-[radial-gradient(circle_at_top_right,rgba(56,189,248,0.28),transparent_48%),radial-gradient(circle_at_bottom_left,rgba(14,165,233,0.16),transparent_45%)]',
      heroTitle: 'text-white',
      heroSubtitle: 'text-sky-300',
      heroBody: 'text-slate-200',
      heroPrimaryBtn:
        'bg-sky-300 font-semibold text-slate-950 shadow-lg shadow-sky-400/20 hover:bg-sky-200',
      heroSecondaryBtn: 'border-sky-200/30 bg-white/10 text-white hover:bg-white/20',
      heroGhostBtn: 'text-sky-100 hover:bg-white/10 hover:text-white',
      heroDossierCard:
        'border-sky-300/25 bg-slate-950/70 text-white shadow-2xl backdrop-blur-md',
      heroDossierHeader: 'border-sky-300/15 bg-[#082f49]/70 text-white',
      heroDossierStat: 'border-white/10 bg-white/5',
      heroDossierStatLabel: 'text-sky-100/75',
      heroDossierStatValue: 'text-white',
      heroDossierFooter: 'border-white/10 bg-sky-400/15 text-sky-200',
      subpageHeaderBg:
        'border-b border-sky-900/50 bg-gradient-to-r from-[#0c192c] via-[#082f49] to-slate-900 text-white',
      subpageHeaderTitle: 'text-white',
      subpageHeaderSub: 'text-sky-100/80',
      subpageBackLink: 'text-sky-300 hover:text-sky-200',
      sectionAltBg: 'bg-sky-50/50',
      sectionCardBorder: 'border-slate-200',
      eyebrowColor: 'text-sky-700',
      honourBandBg: 'bg-[#081a2b] text-white',
      honourCardBg: 'border-sky-300/15 bg-white/5 hover:bg-white/10',
      ctaBannerBg:
        'border-sky-900/30 bg-gradient-to-r from-[#082f49] via-[#0c192c] to-slate-950 text-white',
      footerBg: 'border-t-4 border-sky-400 bg-[#06111e] text-slate-200',
    };
  }

  // Default: classic-navy
  return {
    key: 'classic-navy',
    isLightHero: false,
    pageBg: 'bg-slate-50',
    utilityBarBg: 'bg-slate-100',
    utilityBarBorder: 'border-slate-200',
    utilityBarText: 'text-slate-700',
    utilityBarLink: 'text-navy-800 hover:text-navy-950',
    headerBg: 'bg-navy-950/95 text-white border-navy-800',
    headerTitleText: 'text-white',
    headerSubText: 'text-slate-300',
    navTrackBg: 'border border-white/10 bg-white/5',
    navLinkActive: 'bg-amber-400 font-semibold text-navy-950 shadow-sm',
    navLinkIdle: 'text-slate-200 hover:bg-white/10 hover:text-white',
    navCtaBtn:
      'border border-amber-300/35 bg-amber-400/15 text-amber-200 hover:bg-amber-400 hover:text-navy-950',
    navDropdownPanel: 'border-navy-800 bg-navy-950 text-white shadow-2xl',
    navDropdownItemActive: 'bg-amber-400 text-navy-950 font-semibold',
    navDropdownItemIdle: 'text-slate-200 hover:bg-white/10 hover:text-white',
    mobileButtonClass: 'border-white/15 text-white hover:bg-white/10',
    heroSection:
      'bg-gradient-to-br from-navy-950 via-navy-900 to-slate-900 text-white',
    heroOverlay:
      'bg-[radial-gradient(circle_at_top_right,rgba(245,158,11,0.2),transparent_48%),radial-gradient(circle_at_bottom_left,rgba(56,189,248,0.14),transparent_45%)]',
    heroTitle: 'text-white',
    heroSubtitle: 'text-amber-300',
    heroBody: 'text-slate-200',
    heroPrimaryBtn:
      'bg-amber-400 font-semibold text-navy-950 shadow-lg shadow-amber-500/20 hover:bg-amber-300',
    heroSecondaryBtn:
      'border-white/30 bg-white/10 text-white hover:bg-white/20',
    heroGhostBtn: 'text-slate-100 hover:bg-white/10 hover:text-white',
    heroDossierCard:
      'border-white/15 bg-white/10 text-white shadow-2xl backdrop-blur-md',
    heroDossierHeader: 'border-white/15 bg-navy-950/40 text-white',
    heroDossierStat: 'border-white/10 bg-navy-950/50',
    heroDossierStatLabel: 'text-slate-300',
    heroDossierStatValue: 'text-white',
    heroDossierFooter: 'border-white/10 bg-amber-400/10 text-amber-200',
    subpageHeaderBg:
      'border-b border-navy-800 bg-gradient-to-r from-navy-950 via-navy-900 to-slate-900 text-white',
    subpageHeaderTitle: 'text-white',
    subpageHeaderSub: 'text-slate-300',
    subpageBackLink: 'text-amber-300 hover:text-amber-200',
    sectionAltBg: 'bg-slate-100/80',
    sectionCardBorder: 'border-slate-200',
    eyebrowColor: 'text-amber-700',
    honourBandBg: 'bg-navy-950 text-white',
    honourCardBg: 'border-white/10 bg-white/5 hover:bg-white/10',
    ctaBannerBg:
      'border-navy-200 bg-gradient-to-r from-navy-900 via-navy-950 to-slate-900 text-white',
    footerBg: 'border-t-4 border-amber-500 bg-navy-950 text-slate-200',
  };
}

export function getWingAccent(wing: NccWing, isLightBackground = false) {
  if (isLightBackground) {
    if (wing === 'ARMY') {
      return {
        pill: 'border-red-200 bg-red-50 text-red-800',
        bar: 'from-red-700 via-navy-900 to-amber-500',
        label: 'Army Wing',
      };
    }
    if (wing === 'NAVAL') {
      return {
        pill: 'border-blue-200 bg-blue-50 text-blue-800',
        bar: 'from-blue-700 via-navy-900 to-amber-500',
        label: 'Naval Wing',
      };
    }
    return {
      pill: 'border-sky-200 bg-sky-50 text-sky-800',
      bar: 'from-sky-600 via-navy-900 to-amber-500',
      label: 'Air Wing',
    };
  }

  if (wing === 'ARMY') {
    return {
      pill: 'border-red-400/35 bg-red-500/15 text-red-100',
      bar: 'from-red-600 via-navy-900 to-amber-500',
      label: 'Army Wing',
    };
  }
  if (wing === 'NAVAL') {
    return {
      pill: 'border-blue-400/35 bg-blue-500/15 text-blue-100',
      bar: 'from-blue-600 via-navy-900 to-amber-500',
      label: 'Naval Wing',
    };
  }
  return {
    pill: 'border-sky-400/35 bg-sky-500/15 text-sky-100',
    bar: 'from-sky-500 via-navy-900 to-amber-500',
    label: 'Air Wing',
  };
}
