import { useEffect, useRef, useState } from 'react';
import {
  Link,
  Navigate,
  NavLink,
  Outlet,
  useLocation,
  useOutletContext,
  useParams,
} from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  ArrowUpRight,
  ChevronDown,
  Mail,
  MapPin,
  Menu,
  Phone,
  Shield,
  X,
} from 'lucide-react';
import { apiRequest } from '@/services/api';
import { PublicUnitPortalOverview } from '@/types/website';
import { UnitCrest } from '@/components/portal/UnitCrest';
import { getUnitPortalTheme } from '@/components/portal/portalTheme';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import { DashboardSkeleton } from '@/components/ui/skeleton';

export interface UnitPortalContext {
  slug: string;
  portal: Required<
    Pick<NonNullable<PublicUnitPortalOverview>, 'unit' | 'website' | 'highlights'>
  >;
}

export function useUnitPortal() {
  return useOutletContext<UnitPortalContext>();
}

const NAV_PATH_MAP: Record<string, string> = {
  home: '',
  about: '/about',
  cadets: '/cadets',
  gallery: '/gallery',
  'study-materials': '/study-materials',
  events: '/events',
  notices: '/notices',
  achievements: '/achievements',
  contact: '/contact',
};

export function UnitPortalLayout() {
  const { slug = '' } = useParams();
  const location = useLocation();
  const drawerRef = useRef<HTMLDialogElement>(null);
  const moreMenuRef = useRef<HTMLDivElement>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);

  const portalQuery = useQuery({
    queryKey: ['public-unit-portal', slug],
    queryFn: () =>
      apiRequest<PublicUnitPortalOverview>(`/public/units/${slug}?trackVisit=true`),
    enabled: Boolean(slug),
    retry: 1,
  });

  const data = portalQuery.data;

  useEffect(() => {
    setMoreOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    if (!moreOpen) return;

    const handlePointerDown = (event: PointerEvent) => {
      if (moreMenuRef.current && !moreMenuRef.current.contains(event.target as Node)) {
        setMoreOpen(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setMoreOpen(false);
      }
    };

    document.addEventListener('pointerdown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [moreOpen]);

  useEffect(() => {
    if (!data?.website || !data.unit) return;
    document.title = data.website.seo.metaTitle || data.website.siteTitle;

    let metaDesc = document.querySelector('meta[name="description"]');
    if (!metaDesc) {
      metaDesc = document.createElement('meta');
      metaDesc.setAttribute('name', 'description');
      document.head.appendChild(metaDesc);
    }
    metaDesc.setAttribute('content', data.website.seo.metaDescription);

    let metaRobots = document.querySelector('meta[name="robots"]');
    if (!metaRobots) {
      metaRobots = document.createElement('meta');
      metaRobots.setAttribute('name', 'robots');
      document.head.appendChild(metaRobots);
    }
    metaRobots.setAttribute(
      'content',
      data.website.seo.allowIndexing ? 'index, follow' : 'noindex, nofollow',
    );
  }, [data]);

  const openDrawer = () => {
    setDrawerOpen(true);
    drawerRef.current?.showModal();
  };

  const closeDrawer = () => {
    setDrawerOpen(false);
    drawerRef.current?.close();
  };

  if (portalQuery.isLoading) {
    return (
      <div className="min-h-[100dvh] bg-slate-50">
        <div className="h-16 border-b border-slate-200 bg-navy-950/90" />
        <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
          <DashboardSkeleton cards={4} />
        </div>
      </div>
    );
  }

  if (data?.redirectSlug) {
    const subPath = location.pathname.replace(`/u/${slug}`, '');
    return <Navigate to={`/u/${data.redirectSlug}${subPath}`} replace />;
  }

  if (portalQuery.isError || !data?.unit || !data.website || !data.highlights) {
    return (
      <div className="flex min-h-[100dvh] items-center justify-center bg-slate-50 px-4">
        <Card className="w-full max-w-md">
          <CardContent className="space-y-3 p-6 text-center">
            <Shield className="mx-auto h-10 w-10 text-navy-800" aria-hidden="true" />
            <h1 className="text-lg font-bold text-navy-950">Unit Website Unavailable</h1>
            <p className="text-sm text-slate-600">
              This NCC unit portal is either unpublished, suspended, or does not exist.
            </p>
            <Link
              to="/"
              className="inline-block text-sm font-medium text-navy-800 hover:underline"
            >
              Return to Platform Home
            </Link>
          </CardContent>
        </Card>
      </div>
    );
  }

  const { unit, website, highlights } = data;
  const enabledNav = website.navigation.filter((item) => item.enabled);
  const theme = getUnitPortalTheme(website.templateKey);
  const navLinkPath = (key: string) => `/u/${unit.slug}${NAV_PATH_MAP[key] ?? ''}`;

  const contactItem = enabledNav.find((item) => item.key === 'contact');
  const coreNav = enabledNav.filter((item) => item.key !== 'contact');
  const primaryNav = coreNav.length > 5 ? coreNav.slice(0, 4) : coreNav;
  const overflowNav = coreNav.length > 5 ? coreNav.slice(4) : [];
  const isOverflowActive = overflowNav.some((item) =>
    location.pathname.startsWith(navLinkPath(item.key)),
  );

  return (
    <div className={`flex min-h-[100dvh] flex-col text-slate-900 ${theme.pageBg}`}>
      {/* NCC Tri-Service Accent Strip */}
      <div className="grid h-1 w-full grid-cols-3" aria-hidden="true">
        <div className="bg-red-700" />
        <div className="bg-navy-800" />
        <div className="bg-sky-500" />
      </div>

      {/* Institutional Utility Top Bar */}
      <div
        className={`hidden border-b text-[11px] sm:block ${theme.utilityBarBorder} ${theme.utilityBarBg} ${theme.utilityBarText}`}
      >
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-1.5 sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <span className="inline-flex items-center gap-1.5 truncate font-semibold tracking-wider uppercase">
              <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-400" aria-hidden="true" />
              Unity and Discipline · {unit.wing} Wing NCC
            </span>
            <span className="hidden items-center gap-1 opacity-80 md:inline-flex">
              <MapPin className="h-3 w-3 shrink-0" aria-hidden="true" />
              {unit.city}, {unit.state}
            </span>
          </div>
          <div className="flex shrink-0 items-center gap-4">
            {website.contact.email ? (
              <a
                href={`mailto:${website.contact.email}`}
                className="inline-flex items-center gap-1 hover:underline"
              >
                <Mail className="h-3 w-3 shrink-0" aria-hidden="true" />
                <span>{website.contact.email}</span>
              </a>
            ) : null}
            {website.contact.phone ? (
              <a
                href={`tel:${website.contact.phone}`}
                className="hidden items-center gap-1 hover:underline md:inline-flex"
              >
                <Phone className="h-3 w-3 shrink-0" aria-hidden="true" />
                <span>{website.contact.phone}</span>
              </a>
            ) : null}
            <Link
              to="/login"
              className={`inline-flex items-center gap-1 rounded-full bg-white/10 px-2.5 py-0.5 font-semibold transition-colors hover:bg-white/20 ${theme.utilityBarLink}`}
            >
              <span>Unit Desk</span>
              <ArrowUpRight className="h-3 w-3" aria-hidden="true" />
            </Link>
          </div>
        </div>
      </div>

      <header className={`sticky top-0 z-30 border-b shadow-sm backdrop-blur-md ${theme.headerBg}`}>
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <div className="flex h-16 items-center justify-between gap-4">
            <Link to={`/u/${unit.slug}`} className="group flex min-w-0 items-center gap-3">
              <UnitCrest
                wing={unit.wing}
                unitName={unit.name}
                logoUrl={website.branding.logoUrl}
                size="sm"
              />
              <div className="min-w-0">
                <p
                  className={`truncate font-display text-sm font-bold tracking-tight sm:text-base ${theme.headerTitleText}`}
                >
                  {unit.name}
                </p>
                <p className={`truncate text-[11px] font-medium ${theme.headerSubText}`}>
                  {unit.institutionName}
                </p>
              </div>
            </Link>

            <div className="flex shrink-0 items-center gap-2.5">
              <nav aria-label="Unit website navigation" className="hidden items-center gap-2.5 lg:flex">
                <div className={`flex items-center gap-0.5 rounded-full p-1 ${theme.navTrackBg}`}>
                  {primaryNav.map((item) => (
                    <NavLink
                      key={item.key}
                      to={navLinkPath(item.key)}
                      end={item.key === 'home'}
                      className={({ isActive }) =>
                        `whitespace-nowrap rounded-full px-3.5 py-1.5 text-xs font-medium transition-all ${
                          isActive ? theme.navLinkActive : theme.navLinkIdle
                        }`
                      }
                    >
                      {item.label}
                    </NavLink>
                  ))}

                  {overflowNav.length > 0 ? (
                    <div
                      ref={moreMenuRef}
                      className="relative"
                      onBlur={(e) => {
                        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
                          setMoreOpen(false);
                        }
                      }}
                    >
                      <button
                        type="button"
                        aria-expanded={moreOpen}
                        aria-controls="unit-nav-more-menu"
                        onClick={() => setMoreOpen((prev) => !prev)}
                        className={`inline-flex items-center gap-1 whitespace-nowrap rounded-full px-3.5 py-1.5 text-xs font-medium transition-all ${
                          isOverflowActive || moreOpen ? theme.navLinkActive : theme.navLinkIdle
                        }`}
                      >
                        <span>Explore</span>
                        <ChevronDown
                          className={`h-3.5 w-3.5 transition-transform duration-150 ${
                            moreOpen ? 'rotate-180' : ''
                          }`}
                          aria-hidden="true"
                        />
                      </button>

                      {moreOpen ? (
                        <ul
                          id="unit-nav-more-menu"
                          className={`absolute right-0 top-[calc(100%+0.5rem)] z-40 min-w-[13.5rem] space-y-1 rounded-2xl border p-2 ${theme.navDropdownPanel}`}
                        >
                          {overflowNav.map((item) => (
                            <li key={item.key}>
                              <NavLink
                                to={navLinkPath(item.key)}
                                onClick={() => setMoreOpen(false)}
                                className={({ isActive }) =>
                                  `flex items-center justify-between rounded-xl px-3 py-2 text-xs transition-colors ${
                                    isActive ? theme.navDropdownItemActive : theme.navDropdownItemIdle
                                  }`
                                }
                              >
                                <span>{item.label}</span>
                              </NavLink>
                            </li>
                          ))}
                        </ul>
                      ) : null}
                    </div>
                  ) : null}
                </div>

                {contactItem ? (
                  <NavLink
                    to={navLinkPath(contactItem.key)}
                    className={`whitespace-nowrap rounded-full px-4 py-2 text-xs font-semibold transition-all ${theme.navCtaBtn}`}
                  >
                    {contactItem.label}
                  </NavLink>
                ) : null}
              </nav>

              <button
                type="button"
                onClick={openDrawer}
                aria-expanded={drawerOpen}
                aria-controls="unit-mobile-drawer"
                className={`inline-flex h-10 items-center gap-1.5 rounded-full border px-3.5 text-xs font-semibold lg:hidden ${theme.mobileButtonClass}`}
                aria-label="Open unit navigation menu"
              >
                <Menu className="h-4 w-4" aria-hidden="true" />
                <span>Menu</span>
              </button>
            </div>
          </div>

          {/* Tablet horizontal scroll pill nav */}
          <nav
            aria-label="Quick section navigation"
            className="-mx-1 hidden gap-1.5 overflow-x-auto pb-2.5 sm:flex lg:hidden"
          >
            {enabledNav.map((item) => (
              <NavLink
                key={item.key}
                to={navLinkPath(item.key)}
                end={item.key === 'home'}
                className={({ isActive }) =>
                  `shrink-0 rounded-full px-3 py-1 text-xs font-medium transition-colors ${
                    isActive ? theme.navLinkActive : theme.navLinkIdle
                  }`
                }
              >
                {item.label}
              </NavLink>
            ))}
          </nav>
        </div>
      </header>

      <dialog
        id="unit-mobile-drawer"
        ref={drawerRef}
        aria-label="Mobile unit navigation"
        className="nav-drawer"
        onClose={() => setDrawerOpen(false)}
        onClick={(e) => {
          if (e.target === drawerRef.current) closeDrawer();
        }}
      >
        <div
          className="flex h-full flex-col bg-navy-950 p-4 text-white"
          style={{ paddingBottom: 'max(1rem, env(safe-area-inset-bottom, 0px))' }}
        >
          <div className="flex items-center justify-between gap-2 border-b border-navy-800 pb-3">
            <div className="flex min-w-0 items-center gap-2.5">
              <UnitCrest
                wing={unit.wing}
                unitName={unit.name}
                logoUrl={website.branding.logoUrl}
                size="sm"
              />
              <div className="min-w-0">
                <span className="block truncate text-sm font-semibold">{unit.name}</span>
                <span className="block truncate text-[11px] text-slate-300">{unit.wing} Wing</span>
              </div>
            </div>
            <button
              type="button"
              autoFocus
              onClick={closeDrawer}
              className="inline-flex h-10 w-10 items-center justify-center rounded-lg text-slate-200 hover:bg-navy-800"
              aria-label="Close navigation menu"
            >
              <X className="h-5 w-5" aria-hidden="true" />
            </button>
          </div>
          <nav
            aria-label="Mobile unit links"
            className="mt-4 flex flex-1 flex-col gap-1 overflow-y-auto"
          >
            {enabledNav.map((item) => (
              <NavLink
                key={item.key}
                to={navLinkPath(item.key)}
                end={item.key === 'home'}
                onClick={closeDrawer}
                className={({ isActive }) =>
                  `flex min-h-[44px] items-center rounded-lg px-3.5 py-2.5 text-sm font-medium ${
                    isActive
                      ? 'bg-amber-400 font-semibold text-navy-950'
                      : 'text-slate-100 hover:bg-navy-800'
                  }`
                }
              >
                {item.label}
              </NavLink>
            ))}
          </nav>
          <div className="border-t border-navy-800 pt-3">
            <Link
              to="/login"
              onClick={closeDrawer}
              className="flex min-h-[44px] items-center justify-center rounded-lg border border-white/20 text-sm font-medium text-white hover:bg-white/10"
            >
              Unit Admin Login
            </Link>
          </div>
        </div>
      </dialog>

      <main className={`flex-1 ${theme.pageBg}`}>
        <Outlet context={{ slug: unit.slug, portal: { unit, website, highlights } }} />
      </main>

      <footer className={`py-12 ${theme.footerBg}`}>
        <div className="mx-auto grid max-w-7xl grid-cols-1 gap-8 px-4 sm:grid-cols-3 sm:px-6">
          <div className="space-y-3">
            <div className="flex items-center gap-3">
              <UnitCrest
                wing={unit.wing}
                unitName={unit.name}
                logoUrl={website.branding.logoUrl}
                size="sm"
              />
              <Badge
                variant="default"
                className="border-amber-400/30 bg-amber-500/15 text-amber-200"
              >
                {unit.wing} WING
              </Badge>
            </div>
            <p className="text-base font-bold text-white">{website.siteTitle}</p>
            <p className="text-sm text-slate-300">{unit.institutionName}</p>
            <p className="text-xs italic tracking-wider text-amber-300/90">
              &ldquo;Unity and Discipline&rdquo;
            </p>
          </div>

          <div className="space-y-2.5 text-sm">
            <p className="font-semibold text-white">Portal Sections</p>
            <ul className="grid grid-cols-2 gap-1.5 text-slate-300">
              {enabledNav.map((item) => (
                <li key={item.key}>
                  <Link to={navLinkPath(item.key)} className="hover:text-amber-300 hover:underline">
                    {item.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          <div className="space-y-2 text-sm text-slate-300">
            <p className="font-semibold text-white">Unit Office</p>
            <p className="leading-relaxed">{website.contact.address}</p>
            {website.contact.email ? (
              <p>
                Email:{' '}
                <a
                  href={`mailto:${website.contact.email}`}
                  className="hover:text-white hover:underline"
                >
                  {website.contact.email}
                </a>
              </p>
            ) : null}
            {website.contact.phone ? (
              <p>
                Phone:{' '}
                <a href={`tel:${website.contact.phone}`} className="hover:text-white hover:underline">
                  {website.contact.phone}
                </a>
              </p>
            ) : null}
            <p className="pt-3 text-xs text-slate-400">
              Powered by{' '}
              <Link to="/" className="underline hover:text-white">
                NCCDesk Platform
              </Link>
            </p>
          </div>
        </div>
      </footer>
    </div>
  );
}
