import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  ArrowRight,
  Award,
  Bell,
  BookOpen,
  CalendarDays,
  ChevronRight,
  Compass,
  Image as ImageIcon,
  Mail,
  MapPin,
  Phone,
  Pin,
  Shield,
  Sparkles,
  Target,
  UserCheck,
  Users,
} from 'lucide-react';
import { useUnitPortal } from '@/layouts/UnitPortalLayout';
import { apiRequest } from '@/services/api';
import { PublicCadetSummary } from '@/types/website';
import { UnitCrest } from '@/components/portal/UnitCrest';
import { getUnitPortalTheme, getWingAccent } from '@/components/portal/portalTheme';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';

interface FeaturedCadetsResponse {
  items: PublicCadetSummary[];
}

function getInitials(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'NC';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function UnitHomePage() {
  const {
    slug,
    portal: { unit, website, highlights },
  } = useUnitPortal();

  const theme = getUnitPortalTheme(website.templateKey);
  const wingAccent = getWingAccent(unit.wing, theme.isLightHero);

  const featuredCadetsQuery = useQuery({
    queryKey: ['public-home-cadets', slug],
    queryFn: () =>
      apiRequest<FeaturedCadetsResponse>(`/public/units/${slug}/cadets?page=1&pageSize=4`),
    enabled: website.cadetDirectoryEnabled && highlights.publicCadetCount > 0,
  });

  const eventsToDisplay =
    highlights.upcomingEvents.length > 0 ? highlights.upcomingEvents : highlights.recentReports;

  const isEventsReportsFallback = highlights.upcomingEvents.length === 0;

  return (
    <div className="overflow-x-clip">
      {/* Flagship Unit Hero */}
      <section className={`relative overflow-hidden ${theme.heroSection}`}>
        {website.branding.bannerUrl ? (
          <>
            <img
              src={website.branding.bannerUrl}
              alt={`${unit.name} banner`}
              fetchPriority="high"
              className={`absolute inset-0 h-full w-full object-cover ${
                theme.isLightHero ? 'opacity-15' : 'opacity-25'
              }`}
            />
            {!theme.isLightHero ? (
              <div
                aria-hidden="true"
                className="absolute inset-0 bg-gradient-to-r from-navy-950/90 via-navy-950/75 to-navy-950/60"
              />
            ) : null}
          </>
        ) : null}

        <div
          aria-hidden="true"
          className={`absolute inset-0 ${
            theme.isLightHero ? 'portal-slate-grid' : 'portal-grid-pattern'
          }`}
        />
        <div aria-hidden="true" className={`absolute inset-0 ${theme.heroOverlay}`} />

        <div className="relative mx-auto grid max-w-7xl grid-cols-1 items-center gap-8 px-4 py-9 sm:px-6 sm:py-12 lg:grid-cols-12 lg:py-14">
          <div className="portal-fade-up space-y-4 lg:col-span-7">
            <div className="flex flex-wrap items-center gap-2">
              <div
                className={`inline-flex items-center gap-2 rounded-full border px-3 py-1 text-[11px] font-semibold uppercase tracking-wider ${wingAccent.pill}`}
              >
                <Shield
                  className={`h-3.5 w-3.5 ${
                    theme.isLightHero ? 'text-current' : 'text-amber-300'
                  }`}
                  aria-hidden="true"
                />
                <span>National Cadet Corps · {unit.wing} Wing</span>
              </div>
              <span
                className={`inline-flex items-center gap-1 rounded-full border px-3 py-1 text-[11px] font-medium ${
                  theme.isLightHero
                    ? 'border-slate-200 bg-white text-slate-600'
                    : 'border-white/15 bg-white/5 text-slate-200'
                }`}
              >
                <MapPin
                  className={`h-3 w-3 ${
                    theme.isLightHero ? 'text-[#ea580c]' : 'text-amber-300'
                  }`}
                  aria-hidden="true"
                />
                {unit.city}, {unit.state}
              </span>
            </div>

            <h1 className={`portal-hero-title max-w-2xl font-extrabold tracking-tight ${theme.heroTitle}`}>
              {website.siteTitle}
            </h1>

            {/* Subtle Institutional Accent Bar */}
            <div className="flex items-center gap-1.5" aria-hidden="true">
              <span className="h-[3px] w-8 rounded-full bg-[#ea580c]" />
              <span
                className={`h-[3px] w-8 rounded-full ${
                  theme.isLightHero ? 'bg-navy-900/20' : 'bg-white/25'
                }`}
              />
              <span className="h-[3px] w-8 rounded-full bg-emerald-600" />
            </div>

            {website.tagline ? (
              <p
                className={`flex items-center gap-2 text-sm font-semibold sm:text-base ${theme.heroSubtitle}`}
              >
                <Sparkles className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{website.tagline}</span>
              </p>
            ) : null}

            <p className={`max-w-xl text-sm leading-relaxed sm:text-base ${theme.heroBody}`}>
              {website.welcomeMessage ||
                website.aboutIntro ||
                `Official digital portal of ${unit.name} at ${unit.institutionName}.`}
            </p>

            <div className="flex flex-col gap-2.5 pt-1 sm:flex-row sm:flex-wrap">
              {website.cadetDirectoryEnabled ? (
                <Link to={`/u/${slug}/cadets`} className="w-full sm:w-auto">
                  <Button
                    size="lg"
                    className={`min-h-[46px] w-full rounded-full px-6 sm:w-auto ${theme.heroPrimaryBtn}`}
                  >
                    <span>Explore Cadet Directory</span>
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </Button>
                </Link>
              ) : (
                <Link to={`/u/${slug}/events`} className="w-full sm:w-auto">
                  <Button
                    size="lg"
                    className={`min-h-[46px] w-full rounded-full px-6 sm:w-auto ${theme.heroPrimaryBtn}`}
                  >
                    <span>Explore Events &amp; Reports</span>
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </Button>
                </Link>
              )}
              <Link to={`/u/${slug}/about`} className="w-full sm:w-auto">
                <Button
                  size="lg"
                  variant="outline"
                  className={`min-h-[46px] w-full rounded-full px-5 sm:w-auto ${theme.heroSecondaryBtn}`}
                >
                  About Our Unit
                </Button>
              </Link>
              <Link to={`/u/${slug}/contact`} className="w-full sm:w-auto">
                <Button
                  size="lg"
                  variant="ghost"
                  className={`min-h-[46px] w-full rounded-full px-5 sm:w-auto ${theme.heroGhostBtn}`}
                >
                  Contact Unit Office
                </Button>
              </Link>
            </div>
          </div>

          {/* Ceremonial Unit Command Dossier Card */}
          <div className="portal-fade-up lg:col-span-5">
            <div className={`overflow-hidden rounded-2xl border ${theme.heroDossierCard}`}>
              <div className={`flex items-center gap-3.5 border-b p-4 sm:p-5 ${theme.heroDossierHeader}`}>
                <UnitCrest
                  wing={unit.wing}
                  unitName={unit.name}
                  logoUrl={website.branding.logoUrl}
                  size="md"
                />
                <div className="min-w-0">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-amber-300">
                    {unit.unitType}
                  </p>
                  <p className="line-clamp-2 text-base font-bold leading-snug text-white">
                    {unit.name}
                  </p>
                  <p className="truncate text-xs text-slate-200">{unit.institutionName}</p>
                </div>
              </div>

              <dl className="grid grid-cols-3 gap-2.5 p-4 text-sm sm:p-5">
                <div className={`rounded-xl border p-3 ${theme.heroDossierStat}`}>
                  <dt className={`text-[11px] font-medium ${theme.heroDossierStatLabel}`}>
                    Cadets
                  </dt>
                  <dd className={`mt-0.5 text-xl font-bold tabular-nums ${theme.heroDossierStatValue}`}>
                    {highlights.publicCadetCount}
                  </dd>
                </div>
                <div className={`rounded-xl border p-3 ${theme.heroDossierStat}`}>
                  <dt className={`text-[11px] font-medium ${theme.heroDossierStatLabel}`}>
                    {isEventsReportsFallback ? 'Reports' : 'Events'}
                  </dt>
                  <dd className={`mt-0.5 text-xl font-bold tabular-nums ${theme.heroDossierStatValue}`}>
                    {eventsToDisplay.length}
                  </dd>
                </div>
                <div className={`rounded-xl border p-3 ${theme.heroDossierStat}`}>
                  <dt className={`text-[11px] font-medium ${theme.heroDossierStatLabel}`}>
                    Notices
                  </dt>
                  <dd className={`mt-0.5 text-xl font-bold tabular-nums ${theme.heroDossierStatValue}`}>
                    {highlights.recentNotices.length}
                  </dd>
                </div>
                {website.anoProfile ? (
                  <div
                    className={`col-span-3 rounded-xl border p-3 ${
                      theme.isLightHero
                        ? 'border-orange-200/70 bg-orange-50/60'
                        : 'border-amber-400/20 bg-navy-950/60'
                    }`}
                  >
                    <dt className={`text-[11px] font-medium ${theme.heroDossierStatLabel}`}>
                      Unit Officer In-Charge
                    </dt>
                    <dd
                      className={`mt-0.5 text-sm font-semibold ${
                        theme.isLightHero ? 'text-navy-950' : 'text-amber-200'
                      }`}
                    >
                      {website.anoProfile.name}
                      {website.anoProfile.rank ? ` · ${website.anoProfile.rank}` : ''}
                    </dd>
                  </div>
                ) : null}
              </dl>

              <div
                className={`border-t px-4 py-2 text-center text-[11px] font-bold tracking-widest ${theme.heroDossierFooter}`}
              >
                UNITY AND DISCIPLINE
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Elevated 4-Card Quick Portal Bento Strip */}
      <section className="border-b border-slate-200/80 bg-white py-6">
        <div className="mx-auto grid max-w-7xl grid-cols-2 gap-3 px-4 sm:grid-cols-4 sm:gap-4 sm:px-6">
          {[
            website.cadetDirectoryEnabled
              ? {
                  label: 'Public Cadets',
                  value: String(highlights.publicCadetCount),
                  to: `/u/${slug}/cadets`,
                  icon: Users,
                  iconTone: 'bg-orange-50 text-[#d94e14] group-hover:bg-[#ea580c] group-hover:text-white',
                }
              : {
                  label: 'Study E-Library',
                  value: 'Open',
                  to: `/u/${slug}/study-materials`,
                  icon: BookOpen,
                  iconTone: 'bg-orange-50 text-[#d94e14] group-hover:bg-[#ea580c] group-hover:text-white',
                },
            {
              label: 'Events & Reports',
              value: String(eventsToDisplay.length),
              to: `/u/${slug}/events`,
              icon: CalendarDays,
              iconTone: 'bg-navy-50 text-navy-800 group-hover:bg-navy-900 group-hover:text-white',
            },
            {
              label: 'Active Notices',
              value: String(highlights.recentNotices.length),
              to: `/u/${slug}/notices`,
              icon: Bell,
              iconTone: 'bg-emerald-50 text-emerald-700 group-hover:bg-emerald-600 group-hover:text-white',
            },
            {
              label: 'Unit Honours',
              value: String(highlights.featuredAchievements.length),
              to: `/u/${slug}/achievements`,
              icon: Award,
              iconTone: 'bg-amber-50 text-amber-700 group-hover:bg-amber-500 group-hover:text-navy-950',
            },
          ].map((stat) => {
            const Icon = stat.icon;
            return (
              <Link
                key={stat.label}
                to={stat.to}
                className="group flex items-center justify-between gap-3 rounded-2xl border border-slate-200/90 bg-white p-3.5 shadow-[0_2px_10px_-3px_rgba(15,23,42,0.06)] transition-all hover:-translate-y-0.5 hover:border-slate-300 hover:shadow-md sm:p-4"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <div
                    className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl transition-colors ${stat.iconTone}`}
                  >
                    <Icon className="h-5 w-5" aria-hidden="true" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-xl font-bold tabular-nums text-navy-950 sm:text-2xl">
                      {stat.value}
                    </p>
                    <p className="truncate text-xs font-medium text-slate-600">{stat.label}</p>
                  </div>
                </div>
                <ChevronRight
                  className="hidden h-4 w-4 shrink-0 text-slate-300 transition-transform group-hover:translate-x-0.5 group-hover:text-slate-600 sm:block"
                  aria-hidden="true"
                />
              </Link>
            );
          })}
        </div>
      </section>

      {/* Featured Cadets Honour Spotlight */}
      {website.cadetDirectoryEnabled && (featuredCadetsQuery.data?.items.length ?? 0) > 0 ? (
        <section className={`border-b border-slate-200 py-12 ${theme.sectionAltBg}`}>
          <div className="mx-auto max-w-7xl space-y-6 px-4 sm:px-6">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div>
                <p className={`text-xs font-bold uppercase tracking-widest ${theme.eyebrowColor}`}>
                  Cadet Leadership &amp; Pride
                </p>
                <h2 className="text-2xl font-bold text-navy-950">Featured Unit Cadets</h2>
              </div>
              <Link
                to={`/u/${slug}/cadets`}
                className="inline-flex items-center gap-1 text-sm font-semibold text-navy-800 hover:underline"
              >
                <span>View full directory</span>
                <ChevronRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {featuredCadetsQuery.data?.items.map((cadet) => {
                const cadetWingBar = getWingAccent(cadet.wing, true).bar;
                return (
                  <article key={cadet.slug} className="portal-card-shell portal-scroll-reveal">
                    <Link
                      to={`/u/${slug}/cadets/${cadet.slug}`}
                      className={`group flex h-full flex-col justify-between overflow-hidden rounded-2xl border bg-white shadow-sm transition-all hover:-translate-y-0.5 hover:shadow-md ${theme.sectionCardBorder}`}
                    >
                      <div className={`h-1.5 w-full bg-gradient-to-r ${cadetWingBar}`} />
                      <div className="space-y-3 p-5">
                        <div className="flex items-center gap-3">
                          {cadet.photoUrl ? (
                            <img
                              src={cadet.photoUrl}
                              alt={cadet.fullName}
                              loading="lazy"
                              className="aspect-square h-12 w-12 shrink-0 rounded-full border border-slate-200 object-cover"
                            />
                          ) : (
                            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-navy-900 text-sm font-bold text-amber-300">
                              {getInitials(cadet.fullName)}
                            </div>
                          )}
                          <div className="min-w-0">
                            <h3 className="truncate font-bold text-navy-950 group-hover:underline">
                              {cadet.fullName}
                            </h3>
                            <p className="truncate text-xs font-medium text-slate-600">
                              {cadet.rank}
                            </p>
                          </div>
                        </div>

                        <div className="flex flex-wrap gap-1.5">
                          <Badge variant="default">{cadet.wing}</Badge>
                          {cadet.batch ? <Badge variant="neutral">{cadet.batch.name}</Badge> : null}
                        </div>

                        {cadet.shortBio ? (
                          <p className="line-clamp-2 text-xs leading-relaxed text-slate-600">
                            {cadet.shortBio}
                          </p>
                        ) : null}
                      </div>
                      <div className="border-t border-slate-100 bg-slate-50/70 px-5 py-2.5 text-xs font-semibold text-navy-800 group-hover:text-navy-950">
                        View Cadet Profile →
                      </div>
                    </Link>
                  </article>
                );
              })}
            </div>
          </div>
        </section>
      ) : null}

      {/* About & Leadership Editorial Section */}
      <section className="bg-white py-14">
        <div className="mx-auto grid max-w-7xl grid-cols-1 gap-10 px-4 sm:px-6 lg:grid-cols-12">
          <div className="space-y-5 lg:col-span-7">
            <div className="space-y-2">
              <p className={`text-xs font-bold uppercase tracking-widest ${theme.eyebrowColor}`}>
                Unit Heritage &amp; Mission
              </p>
              <h2 className="text-2xl font-bold tracking-tight text-navy-950 sm:text-3xl">
                Shaping Character, Discipline &amp; Leadership
              </h2>
            </div>

            <p className="text-base leading-relaxed text-slate-700">
              {website.aboutIntro ||
                'Cultivating character, comradeship, discipline, and selfless service among cadets.'}
            </p>

            <div className="grid grid-cols-1 gap-4 pt-2 sm:grid-cols-2">
              {website.objectives ? (
                <div className="rounded-xl border border-slate-200 border-l-4 border-l-navy-800 bg-slate-50/70 p-4">
                  <div className="mb-2 flex items-center gap-2 text-sm font-semibold text-navy-950">
                    <Target className="h-4 w-4 text-navy-700" aria-hidden="true" />
                    <span>Core Objectives</span>
                  </div>
                  <p className="text-sm leading-relaxed text-slate-600">{website.objectives}</p>
                </div>
              ) : null}

              {website.trainingHighlights ? (
                <div className="rounded-xl border border-slate-200 border-l-4 border-l-amber-500 bg-slate-50/70 p-4">
                  <div className="mb-2 flex items-center gap-2 text-sm font-semibold text-navy-950">
                    <Compass className="h-4 w-4 text-amber-600" aria-hidden="true" />
                    <span>Training Pillars</span>
                  </div>
                  <p className="text-sm leading-relaxed text-slate-600">
                    {website.trainingHighlights}
                  </p>
                </div>
              ) : null}
            </div>

            <Link
              to={`/u/${slug}/about`}
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-navy-800 hover:text-navy-950 hover:underline"
            >
              <span>Read full unit history &amp; profile</span>
              <ChevronRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>

          <div className="space-y-4 lg:col-span-5">
            {website.anoProfile ? (
              <article className="rounded-2xl border border-slate-200 bg-gradient-to-b from-navy-50/70 to-white p-6 shadow-sm">
                <div className="flex items-center gap-3.5">
                  <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-navy-900 text-amber-300">
                    <UserCheck className="h-6 w-6" aria-hidden="true" />
                  </div>
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wider text-navy-700">
                      Command &amp; Guidance
                    </p>
                    <h3 className="text-lg font-bold text-navy-950">{website.anoProfile.name}</h3>
                    {website.anoProfile.rank ? (
                      <p className="text-xs font-medium text-slate-600">{website.anoProfile.rank}</p>
                    ) : null}
                  </div>
                </div>
                {website.anoProfile.bio ? (
                  <p className="mt-4 text-sm leading-relaxed text-slate-700">
                    {website.anoProfile.bio}
                  </p>
                ) : null}
              </article>
            ) : null}

            <article className="rounded-2xl border border-navy-800 bg-gradient-to-br from-navy-900 to-navy-950 p-6 text-white shadow-md">
              <div className="flex items-center gap-2 text-amber-300">
                <BookOpen className="h-5 w-5" aria-hidden="true" />
                <h3 className="text-base font-bold">Public Study E-Library</h3>
              </div>
              <p className="mt-2 text-sm leading-relaxed text-slate-300">
                Access approved A, B, and C Certificate preparation notes, drill guides, and reference
                PDFs.
              </p>
              <Link to={`/u/${slug}/study-materials`} className="mt-4 inline-block">
                <Button
                  size="sm"
                  className="min-h-[40px] bg-amber-400 font-semibold text-navy-950 hover:bg-amber-300"
                >
                  Open Study Library
                </Button>
              </Link>
            </article>
          </div>
        </div>
      </section>

      {/* Notice Board & Events Alternating Band */}
      <section className={`border-y border-slate-200 py-14 ${theme.sectionAltBg}`}>
        <div className="mx-auto grid max-w-7xl grid-cols-1 gap-8 px-4 sm:px-6 lg:grid-cols-2">
          {/* Notices */}
          <div className="space-y-4">
            <div className="flex items-end justify-between">
              <div>
                <p className="text-xs font-bold uppercase tracking-widest text-navy-700">
                  Official Circulars
                </p>
                <h2 className="text-xl font-bold text-navy-950">Public Notice Board</h2>
              </div>
              <Link
                to={`/u/${slug}/notices`}
                className="text-sm font-semibold text-navy-800 hover:underline"
              >
                View all →
              </Link>
            </div>

            {highlights.recentNotices.length === 0 ? (
              <div className="rounded-xl border border-slate-200 bg-white p-6 text-sm text-slate-500">
                No public notices published at this time.
              </div>
            ) : (
              <div className="space-y-3">
                {highlights.recentNotices.map((n) => (
                  <article
                    key={n.id}
                    className={`portal-scroll-reveal rounded-xl border bg-white p-4 shadow-sm transition-shadow hover:shadow-md ${
                      n.isPinned
                        ? 'border-l-4 border-slate-200 border-l-amber-500'
                        : 'border-slate-200'
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs font-semibold uppercase tracking-wide text-navy-700">
                        {n.category}
                      </span>
                      <div className="flex items-center gap-2">
                        {n.isPinned ? (
                          <Badge variant="warning">
                            <Pin className="h-3 w-3" aria-hidden="true" />
                            <span>Pinned</span>
                          </Badge>
                        ) : null}
                        <span className="text-xs text-slate-500">
                          {new Date(n.publishAt || n.createdAt).toLocaleDateString()}
                        </span>
                      </div>
                    </div>
                    <h3 className="mt-1.5 font-semibold text-navy-950">{n.title}</h3>
                    <p className="mt-1 line-clamp-2 text-sm text-slate-600">{n.content}</p>
                  </article>
                ))}
              </div>
            )}
          </div>

          {/* Events & Reports */}
          <div className="space-y-4">
            <div className="flex items-end justify-between">
              <div>
                <p className="text-xs font-bold uppercase tracking-widest text-navy-700">
                  Parades, Drives &amp; Camps
                </p>
                <h2 className="text-xl font-bold text-navy-950">Events &amp; Activity Reports</h2>
              </div>
              <Link
                to={`/u/${slug}/events`}
                className="text-sm font-semibold text-navy-800 hover:underline"
              >
                All events →
              </Link>
            </div>

            {eventsToDisplay.length === 0 ? (
              <div className="rounded-xl border border-slate-200 bg-white p-6 text-sm text-slate-500">
                No published events or reports yet.
              </div>
            ) : (
              <div className="space-y-3">
                {eventsToDisplay.map((ev) => {
                  const dateObj = new Date(ev.eventDate);
                  return (
                    <article key={ev.id} className="portal-scroll-reveal">
                      <Link
                        to={`/u/${slug}/events/${ev.slug || ev.id}`}
                        className="group flex gap-4 rounded-xl border border-slate-200 bg-white p-4 shadow-sm transition-all hover:-translate-y-0.5 hover:shadow-md"
                      >
                        <div className="flex h-14 w-14 shrink-0 flex-col items-center justify-center rounded-xl bg-navy-900 text-white">
                          <span className="text-[10px] font-semibold uppercase tracking-wider text-amber-300">
                            {dateObj.toLocaleString('en-US', { month: 'short' })}
                          </span>
                          <span className="text-lg font-bold tabular-nums leading-none">
                            {dateObj.getDate()}
                          </span>
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <h3 className="truncate font-semibold text-navy-950 group-hover:underline">
                              {ev.title}
                            </h3>
                            <Badge variant="neutral">{ev.category}</Badge>
                          </div>
                          {ev.venue ? (
                            <p className="mt-0.5 truncate text-xs text-slate-500">{ev.venue}</p>
                          ) : null}
                          {'reportSummary' in ev && ev.reportSummary ? (
                            <p className="mt-1 line-clamp-2 text-xs text-slate-600">
                              {ev.reportSummary}
                            </p>
                          ) : 'description' in ev && ev.description ? (
                            <p className="mt-1 line-clamp-2 text-xs text-slate-600">
                              {ev.description}
                            </p>
                          ) : null}
                        </div>
                      </Link>
                    </article>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Dark Prestige Band: Achievements */}
      <section className={`relative overflow-hidden py-14 ${theme.honourBandBg}`}>
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-[radial-gradient(circle_at_top_left,rgba(245,158,11,0.14),transparent_45%)]"
        />
        <div className="relative mx-auto max-w-7xl space-y-6 px-4 sm:px-6">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <p className="text-xs font-bold uppercase tracking-widest text-amber-400">
                Roll of Honour
              </p>
              <h2 className="text-2xl font-bold text-white">Unit Achievements &amp; Milestones</h2>
            </div>
            <Link
              to={`/u/${slug}/achievements`}
              className="text-sm font-semibold text-amber-300 hover:underline"
            >
              View all honours →
            </Link>
          </div>

          {highlights.featuredAchievements.length === 0 ? (
            <p className="text-sm text-slate-300">No achievements published yet.</p>
          ) : (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {highlights.featuredAchievements.map((ach) => (
                <article
                  key={ach.id}
                  className={`portal-scroll-reveal rounded-2xl border p-5 backdrop-blur-sm transition-colors ${theme.honourCardBg}`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-2 text-amber-300">
                      <Award className="h-5 w-5 shrink-0" aria-hidden="true" />
                      <span className="text-xs font-semibold uppercase tracking-wide">
                        {ach.category}
                      </span>
                    </div>
                    {ach.level ? (
                      <Badge className="border-amber-400/30 bg-amber-500/20 text-amber-200">
                        {ach.level}
                      </Badge>
                    ) : null}
                  </div>
                  <h3 className="mt-2.5 text-base font-bold text-white">{ach.title}</h3>
                  {ach.description ? (
                    <p className="mt-1.5 text-sm leading-relaxed text-slate-300">
                      {ach.description}
                    </p>
                  ) : null}
                  {ach.cadetName && ach.cadetSlug ? (
                    <p className="mt-3 text-xs text-amber-200">
                      Honoree:{' '}
                      <Link to={`/u/${slug}/cadets/${ach.cadetSlug}`} className="underline">
                        {ach.cadetName}
                      </Link>
                    </p>
                  ) : null}
                </article>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Gallery Mosaic + Contact CTA */}
      <section className="mx-auto max-w-7xl space-y-10 px-4 py-14 sm:px-6">
        <div className="space-y-5">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <p className="text-xs font-bold uppercase tracking-widest text-navy-700">
                Visual Archive
              </p>
              <h2 className="text-2xl font-bold text-navy-950">Photo Gallery</h2>
              <p className="mt-1 text-sm text-slate-600">
                Highlights from camps, parades, drills, and unit milestones.
              </p>
            </div>
            <Link
              to={`/u/${slug}/gallery`}
              className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-navy-900 shadow-2xs transition-colors hover:border-[#ea580c]/40 hover:bg-orange-50/40"
            >
              <span>Browse all albums</span>
              <ChevronRight className="h-4 w-4 text-[#d94e14]" aria-hidden="true" />
            </Link>
          </div>

          {highlights.latestGallery.length === 0 ? (
            <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-dashed border-slate-300 bg-white p-6">
              <div className="flex items-center gap-3.5">
                <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-navy-50 text-navy-700">
                  <ImageIcon className="h-6 w-6" aria-hidden="true" />
                </div>
                <div>
                  <p className="font-semibold text-navy-950">Unit Photo Gallery</p>
                  <p className="text-sm text-slate-600">
                    Parade, camp, and institutional photographs published by the Unit Admin will
                    appear here.
                  </p>
                </div>
              </div>
              <Link to={`/u/${slug}/gallery`}>
                <Button variant="outline" size="sm" className="min-h-[40px]">
                  Open Gallery
                </Button>
              </Link>
            </div>
          ) : (
            (() => {
              const visiblePhotos = highlights.latestGallery.filter((img) => Boolean(img.imageUrl));
              if (visiblePhotos.length === 0) return null;
              const [spotlight, ...rest] = visiblePhotos;
              const secondary = rest.slice(0, 6);

              return (
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                  <Link
                    to={`/u/${slug}/gallery/${spotlight.album.slug || spotlight.album.id}`}
                    className={`group relative overflow-hidden rounded-2xl border border-slate-200/90 bg-slate-900 shadow-md ${
                      secondary.length >= 2
                        ? 'sm:col-span-2 lg:col-span-2 lg:row-span-2 aspect-[16/10] lg:aspect-auto lg:min-h-[340px]'
                        : 'sm:col-span-2 lg:col-span-4 aspect-[16/9] max-h-[400px]'
                    }`}
                  >
                    <img
                      src={spotlight.imageUrl!}
                      alt={spotlight.caption || spotlight.album.title}
                      loading="lazy"
                      className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                    />
                    <div
                      aria-hidden="true"
                      className="absolute inset-0 bg-gradient-to-t from-navy-950/90 via-navy-950/25 to-transparent"
                    />
                    <div className="absolute inset-x-0 bottom-0 flex flex-col gap-1.5 p-5 text-white">
                      <div className="flex flex-wrap items-center gap-2">
                        {spotlight.album.category ? (
                          <span className="rounded-full bg-[#ea580c] px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wider text-white shadow-xs">
                            {spotlight.album.category}
                          </span>
                        ) : null}
                        <span className="text-xs font-medium text-amber-200">
                          {spotlight.album.title}
                        </span>
                      </div>
                      <p className="line-clamp-2 text-base font-bold leading-snug sm:text-lg">
                        {spotlight.caption || spotlight.album.title}
                      </p>
                    </div>
                  </Link>

                  {secondary.map((img) => (
                    <Link
                      key={img.id}
                      to={`/u/${slug}/gallery/${img.album.slug || img.album.id}`}
                      className="group relative aspect-[4/3] overflow-hidden rounded-2xl border border-slate-200 bg-slate-900 shadow-sm transition-shadow hover:shadow-md"
                    >
                      <img
                        src={img.imageUrl!}
                        alt={img.caption || img.album.title}
                        loading="lazy"
                        className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                      />
                      <div
                        aria-hidden="true"
                        className="absolute inset-0 bg-gradient-to-t from-navy-950/85 via-navy-950/20 to-transparent opacity-85 transition-opacity group-hover:opacity-100"
                      />
                      <div className="absolute inset-x-0 bottom-0 p-3.5 text-white">
                        {img.album.category ? (
                          <span className="mb-1 inline-block rounded-full bg-white/20 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide backdrop-blur-xs">
                            {img.album.category}
                          </span>
                        ) : null}
                        <p className="line-clamp-1 text-xs font-semibold sm:text-sm">
                          {img.caption || img.album.title}
                        </p>
                      </div>
                    </Link>
                  ))}
                </div>
              );
            })()
          )}
        </div>

        <div className={`rounded-2xl border p-6 shadow-lg sm:p-8 ${theme.ctaBannerBg}`}>
          <div className="flex flex-wrap items-center justify-between gap-6">
            <div className="space-y-2.5">
              <h2 className="text-xl font-bold text-white sm:text-2xl">Connect with {unit.name}</h2>
              <div className="flex flex-wrap gap-x-5 gap-y-2 text-sm text-slate-200">
                <span className="inline-flex items-center gap-1.5">
                  <MapPin className="h-4 w-4 text-amber-300" aria-hidden="true" />
                  {website.contact.address}
                </span>
                {website.contact.email ? (
                  <a
                    href={`mailto:${website.contact.email}`}
                    className="inline-flex items-center gap-1.5 hover:underline"
                  >
                    <Mail className="h-4 w-4 text-amber-300" aria-hidden="true" />
                    {website.contact.email}
                  </a>
                ) : null}
                {website.contact.phone ? (
                  <a
                    href={`tel:${website.contact.phone}`}
                    className="inline-flex items-center gap-1.5 hover:underline"
                  >
                    <Phone className="h-4 w-4 text-amber-300" aria-hidden="true" />
                    {website.contact.phone}
                  </a>
                ) : null}
              </div>
            </div>
            <Link to={`/u/${slug}/contact`} className="w-full sm:w-auto">
              <Button
                size="lg"
                className="min-h-[48px] w-full bg-amber-400 font-semibold text-navy-950 hover:bg-amber-300 sm:w-auto"
              >
                Send an Inquiry
              </Button>
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
