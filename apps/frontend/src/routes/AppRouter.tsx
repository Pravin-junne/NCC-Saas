import React, { Suspense } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { AppShell } from '@/layouts/AppShell';
import { PublicLayout } from '@/layouts/PublicLayout';
import { UnitPortalLayout } from '@/layouts/UnitPortalLayout';
import { ProtectedRoute } from '@/components/ProtectedRoute';
import { DashboardSkeleton } from '@/components/ui/skeleton';
import { LandingPage } from '@/pages/public/LandingPage';
import { UnitHomePage } from '@/pages/portal/UnitHomePage';

function lazyNamed<T extends Record<string, React.ComponentType<never>>, K extends keyof T>(
  loader: () => Promise<T>,
  exportName: K,
) {
  return React.lazy(async () => {
    const mod = await loader();
    return { default: mod[exportName] as React.ComponentType };
  });
}

// Public SaaS pages
const AboutPage = lazyNamed(() => import('@/pages/public/AboutPage'), 'AboutPage');
const FeaturesPage = lazyNamed(() => import('@/pages/public/FeaturesPage'), 'FeaturesPage');
const PricingPage = lazyNamed(() => import('@/pages/public/PricingPage'), 'PricingPage');
const ContactPage = lazyNamed(() => import('@/pages/public/ContactPage'), 'ContactPage');
const UnitRegisterPage = lazyNamed(
  () => import('@/pages/public/UnitRegisterPage'),
  'UnitRegisterPage',
);

// Unit public portal sub-pages
const UnitAboutPage = lazyNamed(() => import('@/pages/portal/UnitAboutPage'), 'UnitAboutPage');
const UnitCadetsPage = lazyNamed(() => import('@/pages/portal/UnitCadetsPage'), 'UnitCadetsPage');
const UnitCadetProfilePage = lazyNamed(
  () => import('@/pages/portal/UnitCadetProfilePage'),
  'UnitCadetProfilePage',
);
const UnitGalleryPage = lazyNamed(
  () => import('@/pages/portal/UnitGalleryPage'),
  'UnitGalleryPage',
);
const UnitStudyMaterialsPage = lazyNamed(
  () => import('@/pages/portal/UnitStudyMaterialsPage'),
  'UnitStudyMaterialsPage',
);
const UnitEventsPage = lazyNamed(() => import('@/pages/portal/UnitEventsPage'), 'UnitEventsPage');
const UnitEventDetailPage = lazyNamed(
  () => import('@/pages/portal/UnitEventDetailPage'),
  'UnitEventDetailPage',
);
const UnitNoticesPage = lazyNamed(
  () => import('@/pages/portal/UnitNoticesPage'),
  'UnitNoticesPage',
);
const UnitAchievementsPage = lazyNamed(
  () => import('@/pages/portal/UnitAchievementsPage'),
  'UnitAchievementsPage',
);
const UnitContactPage = lazyNamed(
  () => import('@/pages/portal/UnitContactPage'),
  'UnitContactPage',
);

// Auth pages
const LoginPage = lazyNamed(() => import('@/pages/auth/LoginPage'), 'LoginPage');
const UnauthorizedPage = lazyNamed(
  () => import('@/pages/auth/UnauthorizedPage'),
  'UnauthorizedPage',
);

// Super Admin pages
const SuperAdminDashboardPage = lazyNamed(
  () => import('@/pages/super-admin/SuperAdminDashboardPage'),
  'SuperAdminDashboardPage',
);
const SuperAdminUnitsPage = lazyNamed(
  () => import('@/pages/super-admin/SuperAdminUnitsPage'),
  'SuperAdminUnitsPage',
);
const SuperAdminWebsitesPage = lazyNamed(
  () => import('@/pages/super-admin/SuperAdminWebsitesPage'),
  'SuperAdminWebsitesPage',
);
const SuperAdminBillingPage = lazyNamed(
  () => import('@/pages/super-admin/SuperAdminBillingPage'),
  'SuperAdminBillingPage',
);
const SuperAdminSupportPage = lazyNamed(
  () => import('@/pages/super-admin/SuperAdminSupportPage'),
  'SuperAdminSupportPage',
);

// Admin & Unit Operations pages
const UnitAdminDashboardPage = lazyNamed(
  () => import('@/pages/admin/UnitAdminDashboardPage'),
  'UnitAdminDashboardPage',
);
const OperatorsPage = lazyNamed(() => import('@/pages/admin/OperatorsPage'), 'OperatorsPage');
const WebsiteManagementPage = lazyNamed(
  () => import('@/pages/admin/WebsiteManagementPage'),
  'WebsiteManagementPage',
);
const BillingPage = lazyNamed(() => import('@/pages/admin/BillingPage'), 'BillingPage');
const UnitSupportPage = lazyNamed(() => import('@/pages/admin/UnitSupportPage'), 'UnitSupportPage');
const AccountSecurityPage = lazyNamed(
  () => import('@/pages/account/AccountSecurityPage'),
  'AccountSecurityPage',
);
const OperatorDashboardPage = lazyNamed(
  () => import('@/pages/operator/OperatorDashboardPage'),
  'OperatorDashboardPage',
);
const CadetsPage = lazyNamed(() => import('@/pages/unit/CadetsPage'), 'CadetsPage');
const AttendancePage = lazyNamed(() => import('@/pages/unit/AttendancePage'), 'AttendancePage');
const CampsPage = lazyNamed(() => import('@/pages/unit/CampsPage'), 'CampsPage');
const CertificatesPage = lazyNamed(
  () => import('@/pages/unit/CertificatesPage'),
  'CertificatesPage',
);
const EventsPage = lazyNamed(() => import('@/pages/unit/EventsPage'), 'EventsPage');
const GalleryPage = lazyNamed(() => import('@/pages/unit/GalleryPage'), 'GalleryPage');
const LibraryPage = lazyNamed(() => import('@/pages/unit/LibraryPage'), 'LibraryPage');
const NoticesPage = lazyNamed(() => import('@/pages/unit/NoticesPage'), 'NoticesPage');
const ReportsPage = lazyNamed(() => import('@/pages/unit/ReportsPage'), 'ReportsPage');

function RouteFallback() {
  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
      <DashboardSkeleton cards={4} />
    </div>
  );
}

export function AppRouter() {
  return (
    <Suspense fallback={<RouteFallback />}>
      <Routes>
        <Route element={<PublicLayout />}>
          <Route path="/" element={<LandingPage />} />
          <Route path="/about" element={<AboutPage />} />
          <Route path="/features" element={<FeaturesPage />} />
          <Route path="/pricing" element={<PricingPage />} />
          <Route path="/contact" element={<ContactPage />} />
          <Route path="/register" element={<UnitRegisterPage />} />
        </Route>

        <Route path="/u/:slug" element={<UnitPortalLayout />}>
          <Route index element={<UnitHomePage />} />
          <Route path="about" element={<UnitAboutPage />} />
          <Route path="cadets" element={<UnitCadetsPage />} />
          <Route path="cadets/:cadetSlug" element={<UnitCadetProfilePage />} />
          <Route path="gallery" element={<UnitGalleryPage />} />
          <Route path="gallery/:albumSlug" element={<UnitGalleryPage />} />
          <Route path="study-materials" element={<UnitStudyMaterialsPage />} />
          <Route path="events" element={<UnitEventsPage />} />
          <Route path="events/:eventSlug" element={<UnitEventDetailPage />} />
          <Route path="notices" element={<UnitNoticesPage />} />
          <Route path="achievements" element={<UnitAchievementsPage />} />
          <Route path="contact" element={<UnitContactPage />} />
        </Route>

        <Route path="/login" element={<LoginPage />} />
        <Route path="/unauthorized" element={<UnauthorizedPage />} />

        <Route
          path="/super-admin"
          element={
            <ProtectedRoute allowedRoles={['SUPER_ADMIN']}>
              <AppShell />
            </ProtectedRoute>
          }
        >
          <Route index element={<SuperAdminDashboardPage />} />
          <Route path="units" element={<SuperAdminUnitsPage />} />
          <Route path="websites" element={<SuperAdminWebsitesPage />} />
          <Route path="billing" element={<SuperAdminBillingPage />} />
          <Route path="support" element={<SuperAdminSupportPage />} />
        </Route>

        <Route
          path="/admin"
          element={
            <ProtectedRoute allowedRoles={['ADMIN']}>
              <AppShell />
            </ProtectedRoute>
          }
        >
          <Route index element={<UnitAdminDashboardPage />} />
          <Route path="operators" element={<OperatorsPage />} />
          <Route path="cadets" element={<CadetsPage />} />
          <Route path="attendance" element={<AttendancePage />} />
          <Route path="camps" element={<CampsPage />} />
          <Route path="certificates" element={<CertificatesPage />} />
          <Route path="events" element={<EventsPage />} />
          <Route path="notices" element={<NoticesPage />} />
          <Route path="gallery" element={<GalleryPage />} />
          <Route path="library" element={<LibraryPage />} />
          <Route path="reports" element={<ReportsPage />} />
          <Route path="website" element={<WebsiteManagementPage />} />
          <Route path="billing" element={<BillingPage />} />
          <Route path="support" element={<UnitSupportPage />} />
        </Route>

        <Route
          path="/operator"
          element={
            <ProtectedRoute allowedRoles={['OPERATOR']}>
              <AppShell />
            </ProtectedRoute>
          }
        >
          <Route index element={<OperatorDashboardPage />} />
          <Route
            path="cadets"
            element={
              <ProtectedRoute allowedRoles={['OPERATOR']} requiredPermissions={['cadets.view']}>
                <CadetsPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="attendance"
            element={
              <ProtectedRoute allowedRoles={['OPERATOR']} requiredPermissions={['attendance.view']}>
                <AttendancePage />
              </ProtectedRoute>
            }
          />
          <Route
            path="camps"
            element={
              <ProtectedRoute allowedRoles={['OPERATOR']} requiredPermissions={['camps.view']}>
                <CampsPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="certificates"
            element={
              <ProtectedRoute allowedRoles={['OPERATOR']} requiredPermissions={['certificates.view']}>
                <CertificatesPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="events"
            element={
              <ProtectedRoute allowedRoles={['OPERATOR']} requiredPermissions={['events.view']}>
                <EventsPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="notices"
            element={
              <ProtectedRoute allowedRoles={['OPERATOR']} requiredPermissions={['notices.view']}>
                <NoticesPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="gallery"
            element={
              <ProtectedRoute allowedRoles={['OPERATOR']} requiredPermissions={['gallery.view']}>
                <GalleryPage />
              </ProtectedRoute>
            }
          />
          <Route path="library" element={<LibraryPage />} />
          <Route
            path="reports"
            element={
              <ProtectedRoute allowedRoles={['OPERATOR']} requiredPermissions={['reports.view']}>
                <ReportsPage />
              </ProtectedRoute>
            }
          />
        </Route>

        <Route
          path="/account"
          element={
            <ProtectedRoute allowedRoles={['SUPER_ADMIN', 'ADMIN', 'OPERATOR']}>
              <AppShell />
            </ProtectedRoute>
          }
        >
          <Route index element={<AccountSecurityPage />} />
        </Route>

        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Suspense>
  );
}
