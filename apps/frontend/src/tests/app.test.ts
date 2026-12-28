import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Shield } from 'lucide-react';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { getDefaultRouteForRole } from '../hooks/useAuth';
import { cn } from '../lib/utils';
import { BillingPage } from '../pages/admin/BillingPage';
import { UnitSupportPage } from '../pages/admin/UnitSupportPage';
import { SuperAdminBillingPage } from '../pages/super-admin/SuperAdminBillingPage';
import { SuperAdminSupportPage } from '../pages/super-admin/SuperAdminSupportPage';
import { AccountSecurityPage } from '../pages/account/AccountSecurityPage';
import { ToastProvider } from '../contexts/ToastContext';
import { EmptyState } from '../components/ui/empty-state';
import {
  FeatureModuleCard,
  HorizontalBarRow,
  ReferenceKpiCard,
} from '../components/ui/kpi-visuals';
import { CardGridSkeleton, TableSkeleton } from '../components/ui/skeleton';
import { LandingPage } from '../pages/public/LandingPage';
import { PricingPage } from '../pages/public/PricingPage';
import { FeaturesPage } from '../pages/public/FeaturesPage';
import { AboutPage } from '../pages/public/AboutPage';
import { ContactPage } from '../pages/public/ContactPage';
import { LoginPage } from '../pages/auth/LoginPage';
import { UnitRegisterPage } from '../pages/public/UnitRegisterPage';
import { ExportButtons } from '../components/ui/ExportButtons';
import { GalleryPage } from '../pages/unit/GalleryPage';
import { CadetsPage } from '../pages/unit/CadetsPage';
import { CertificatesPage } from '../pages/unit/CertificatesPage';
import { EventsPage } from '../pages/unit/EventsPage';
import { ReportsPage } from '../pages/unit/ReportsPage';
import { UnitAdminDashboardPage } from '../pages/admin/UnitAdminDashboardPage';
import { OperatorDashboardPage } from '../pages/operator/OperatorDashboardPage';
import { SuperAdminDashboardPage } from '../pages/super-admin/SuperAdminDashboardPage';
import { AppShell } from '../layouts/AppShell';

vi.mock('../hooks/useAuth', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../hooks/useAuth')>();
  return {
    ...actual,
    useAuth: () => ({
      user: {
        id: 'u1',
        email: 'ano.demo@nccsaas.local',
        fullName: 'Maj. Demo ANO',
        role: 'ADMIN' as const,
        unitId: 'unit-1',
        unitName: '1 MAH NCC Battalion',
        permissions: [],
      },
      isLoading: false,
      login: vi.fn(),
      logout: vi.fn(),
      refreshUser: vi.fn(),
      hasPermission: () => true,
    }),
  };
});

function renderWithQuery(component: React.ReactElement): string {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return renderToStaticMarkup(
    React.createElement(
      MemoryRouter,
      null,
      React.createElement(
        QueryClientProvider,
        { client: queryClient },
        React.createElement(ToastProvider, null, component),
      ),
    ),
  );
}

describe('frontend utilities and new phase pages', () => {
  it('merges tailwind class names cleanly', () => {
    expect(cn('px-4 py-2', 'px-6')).toBe('py-2 px-6');
  });

  it('maps user roles to default workspace routes', () => {
    expect(getDefaultRouteForRole('SUPER_ADMIN')).toBe('/super-admin');
    expect(getDefaultRouteForRole('ADMIN')).toBe('/admin');
    expect(getDefaultRouteForRole('OPERATOR')).toBe('/operator');
  });

  it('renders AccountSecurityPage, BillingPage, UnitSupportPage, and Super Admin views cleanly', () => {
    const accountHtml = renderWithQuery(React.createElement(AccountSecurityPage));
    expect(accountHtml).toContain('Account &amp; Security');
    expect(accountHtml).toContain('Change Password');

    const billingHtml = renderWithQuery(React.createElement(BillingPage));
    expect(billingHtml).toContain('Subscription &amp; Billing');

    const supportHtml = renderWithQuery(React.createElement(UnitSupportPage));
    expect(supportHtml).toContain('Raise Support Ticket');

    const saBillingHtml = renderWithQuery(React.createElement(SuperAdminBillingPage));
    expect(saBillingHtml).toContain('Platform Billing &amp; Plans');

    const saSupportHtml = renderWithQuery(React.createElement(SuperAdminSupportPage));
    expect(saSupportHtml).toContain('Support Queue &amp; Audit Explorer');

    expect(renderWithQuery(React.createElement(LandingPage))).toContain(
      'Command Your NCC Unit Operations',
    );
    expect(renderWithQuery(React.createElement(PricingPage))).toContain('Subscription Plans');
    expect(renderWithQuery(React.createElement(FeaturesPage))).toContain('Platform Capabilities');
    expect(renderWithQuery(React.createElement(AboutPage))).toContain('About NCCDesk');
    expect(renderWithQuery(React.createElement(ContactPage))).toContain('Contact Platform Support');
    expect(renderWithQuery(React.createElement(LoginPage))).toContain('Sign in to dashboard');
    expect(renderWithQuery(React.createElement(UnitRegisterPage))).toContain(
      'Register Your NCC Unit',
    );
    expect(
      renderWithQuery(
        React.createElement(ReferenceKpiCard, {
          label: 'Total Cadets',
          value: 120,
          subtitle: 'Live registry',
          tone: 'orange',
        }),
      ),
    ).toContain('Total Cadets');
    expect(
      renderWithQuery(
        React.createElement(FeatureModuleCard, {
          eyebrow: 'OPERATIONS',
          badge: 'Live',
          headline: '120 Cadets',
          highlights: [{ value: 4, label: 'Batches' }],
          ctaLabel: 'Open Roster',
          ctaTo: '/admin/cadets',
        }),
      ),
    ).toContain('Open Roster');
    expect(
      renderWithQuery(
        React.createElement(HorizontalBarRow, {
          label: 'Alpha Batch',
          valueText: '92%',
          pct: 92,
        }),
      ),
    ).toContain('Alpha Batch');
    expect(
      renderWithQuery(
        React.createElement(EmptyState, {
          icon: Shield,
          title: 'No Records',
          description: 'Create your first entry.',
        }),
      ),
    ).toContain('No Records');
    expect(renderWithQuery(React.createElement(TableSkeleton, { rows: 2 }))).toContain(
      'Loading records',
    );
    expect(renderWithQuery(React.createElement(CardGridSkeleton, { cards: 2 }))).toContain(
      'Loading items',
    );
  });

  it('renders ExportButtons and unit management pages cleanly', () => {
    const exportHtml = renderWithQuery(
      React.createElement(ExportButtons, {
        getOptions: () => ({
          fileName: 'sample',
          title: 'Sample Export',
          sections: [{ heading: 'Items', columns: ['Col'], rows: [['Val']] }],
        }),
      }),
    );
    expect(exportHtml).toContain('Export PDF');
    expect(exportHtml).toContain('Export Excel');

    expect(renderWithQuery(React.createElement(GalleryPage))).toContain('Unit Photo Gallery');
    expect(renderWithQuery(React.createElement(CadetsPage))).toContain('Cadet &amp; Batch Management');
    expect(renderWithQuery(React.createElement(CertificatesPage))).toContain('Certificate Records');
    expect(renderWithQuery(React.createElement(EventsPage))).toContain('Events &amp; Activities');
    expect(renderWithQuery(React.createElement(ReportsPage))).toContain('Reports &amp; Analytics');
    expect(renderWithQuery(React.createElement(UnitAdminDashboardPage))).toContain(
      'Administrative Dashboard',
    );
    expect(renderWithQuery(React.createElement(OperatorDashboardPage))).toContain(
      'Operator Workspace',
    );
    expect(renderWithQuery(React.createElement(SuperAdminDashboardPage))).toContain(
      'Platform Super Admin Dashboard',
    );
    expect(renderWithQuery(React.createElement(AppShell))).toContain('Mobile quick navigation');
  });
});
