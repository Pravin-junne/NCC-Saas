import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import {
  getUnitPortalTheme,
  normalizeTemplateKey,
  PORTAL_THEMES,
  UnitTemplateKey,
} from '../components/portal/portalTheme';
import { UnitHomePage } from '../pages/portal/UnitHomePage';
import { UnitAboutPage } from '../pages/portal/UnitAboutPage';
import { UnitContactPage } from '../pages/portal/UnitContactPage';
import type { UnitPortalContext } from '../layouts/UnitPortalLayout';

let mockTemplateKey: UnitTemplateKey = 'classic-navy';

function buildPortalContext(templateKey: string): UnitPortalContext {
  return {
    slug: '1-maharashtra-bn-ncc-demo',
    portal: {
      unit: {
        id: 'unit-1',
        name: '1 Maharashtra Bn NCC',
        slug: '1-maharashtra-bn-ncc-demo',
        institutionName: 'St. Xavier College, Mumbai',
        wing: 'ARMY',
        unitType: 'SENIOR DIVISION',
        city: 'Mumbai',
        state: 'Maharashtra',
      },
      website: {
        templateKey,
        siteTitle: '1 Maharashtra Bn NCC — Official Portal',
        tagline: 'Unity and Discipline Since 1962',
        welcomeMessage: 'Training future citizen-leaders in character and service.',
        aboutIntro: 'Premier Army Wing unit fostering drill excellence and community leadership.',
        aboutHistory: 'Established to cultivate disciplined youth leadership.',
        objectives: 'Drill, map reading, and national integration.',
        trainingHighlights: 'Weekly parades, ATC/RDC camp prep, and A/B/C certificate mentoring.',
        anoProfile: {
          name: 'Maj. Rajesh Kulkarni',
          rank: 'Associate NCC Officer',
          bio: 'Mentoring cadets for over 12 years.',
        },
        contact: {
          address: 'NCC Parade Ground, Fort Campus, Mumbai',
          email: 'ano@1mahbn.edu.in',
          phone: '+91 22 2262 0000',
          mapLocationUrl: 'https://maps.google.com',
        },
        branding: {
          logoUrl: null,
          faviconUrl: null,
          bannerUrl: '/api/v1/public/units/1-maharashtra-bn-ncc-demo/files/banner-1',
          ogImageUrl: null,
        },
        seo: {
          metaTitle: '1 Maharashtra Bn NCC',
          metaDescription: 'Official NCC unit portal',
          allowIndexing: true,
        },
        cadetDirectoryEnabled: true,
        navigation: [
          { key: 'home', label: 'Home', enabled: true, order: 1 },
          { key: 'about', label: 'About', enabled: true, order: 2 },
          { key: 'cadets', label: 'Cadets', enabled: true, order: 3 },
          { key: 'contact', label: 'Contact', enabled: true, order: 4 },
        ],
      },
      highlights: {
        publicCadetCount: 24,
        upcomingEvents: [
          {
            id: 'ev-1',
            slug: 'republic-day-parade',
            title: 'Republic Day Ceremonial Parade',
            category: 'Parade',
            eventDate: '2026-01-26T08:00:00.000Z',
            venue: 'Main Parade Ground',
            description: 'Annual ceremonial turnout.',
            bannerUrl: null,
          },
        ],
        recentReports: [],
        recentNotices: [
          {
            id: 'n-1',
            title: 'Enrollment Drive Open for 2026-27',
            category: 'Admissions',
            content: 'First-year students may apply at the NCC office.',
            isPinned: true,
            publishAt: '2026-08-01T00:00:00.000Z',
            expiresAt: null,
            attachmentUrl: null,
            createdAt: '2026-08-01T00:00:00.000Z',
          },
        ],
        latestGallery: [],
        featuredAchievements: [
          {
            id: 'a-1',
            title: 'Best Marching Contingent Trophy',
            category: 'Parade',
            level: 'Directorate',
            awardingBody: 'Maharashtra Directorate',
            achievedAt: '2026-01-26T00:00:00.000Z',
            description: 'Awarded first place in inter-unit drill.',
            photoUrl: null,
            cadetName: 'SUO Aarav Deshmukh',
            cadetSlug: 'aarav-deshmukh',
          },
        ],
      },
    },
  };
}

vi.mock('../layouts/UnitPortalLayout', () => ({
  useUnitPortal: () => buildPortalContext(mockTemplateKey),
}));

function renderPortalPage(component: React.ReactElement): string {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return renderToStaticMarkup(
    React.createElement(
      MemoryRouter,
      null,
      React.createElement(QueryClientProvider, { client: queryClient }, component),
    ),
  );
}

describe('unit portal landing pages and themes', () => {
  it('resolves distinct portal theme tokens for all six catalog themes', () => {
    expect(PORTAL_THEMES.length).toBe(6);
    expect(normalizeTemplateKey('unknown')).toBe('classic-navy');
    expect(getUnitPortalTheme('classic-navy').isLightHero).toBe(false);
    expect(getUnitPortalTheme('modern-slate').isLightHero).toBe(true);
    expect(getUnitPortalTheme('heritage-crest').pageBg).toContain('#fdfbf7');
    expect(getUnitPortalTheme('army-crimson').eyebrowColor).toBe('text-red-800');
    expect(getUnitPortalTheme('naval-cobalt').eyebrowColor).toBe('text-blue-800');
    expect(getUnitPortalTheme('air-azure').eyebrowColor).toBe('text-sky-700');
  });

  it('renders UnitHomePage cleanly across all six templates', () => {
    for (const tpl of PORTAL_THEMES.map((item) => item.id)) {
      mockTemplateKey = tpl;
      const html = renderPortalPage(React.createElement(UnitHomePage));
      expect(html).toContain('1 Maharashtra Bn NCC — Official Portal');
      expect(html).toContain('Explore Cadet Directory');
      expect(html).toContain('Republic Day Ceremonial Parade');
      expect(html).toContain('Enrollment Drive Open for 2026-27');
      expect(html).toContain('Best Marching Contingent Trophy');
      expect(html).toContain('fetchPriority="high"');
    }
  });

  it('renders UnitAboutPage and UnitContactPage with shared UnitPageHeader', () => {
    mockTemplateKey = 'modern-slate';
    const aboutHtml = renderPortalPage(React.createElement(UnitAboutPage));
    expect(aboutHtml).toContain('Unit Heritage &amp; Command');
    expect(aboutHtml).toContain('About 1 Maharashtra Bn NCC');

    const contactHtml = renderPortalPage(React.createElement(UnitContactPage));
    expect(contactHtml).toContain('Contact 1 Maharashtra Bn NCC');
    expect(contactHtml).toContain('mailto:ano@1mahbn.edu.in');
  });
});
