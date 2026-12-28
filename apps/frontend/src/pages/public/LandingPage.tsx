import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Award,
  CheckCircle2,
  ClipboardCheck,
  Database,
  Globe,
  Layers,
  Lock,
  ShieldCheck,
  Tent,
  Users,
} from 'lucide-react';
import { fetchHealth } from '@/services/api';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { HorizontalBarRow, ReferenceKpiCard } from '@/components/ui/kpi-visuals';

const CAPABILITIES = [
  {
    title: 'Multi-Tenant Unit Isolation',
    description:
      'Strict tenant boundaries for Army, Naval, and Air NCC units across schools, colleges, and battalions.',
    icon: Layers,
    accent: 'bg-orange-50 text-[#d94e14]',
  },
  {
    title: 'Cadet Directory & Transfers',
    description:
      'Decoupled cadet records, batch enrollments, QR identity cards, and unit-to-unit transfer tracking.',
    icon: Users,
    accent: 'bg-emerald-50 text-emerald-700',
  },
  {
    title: 'Parade & Attendance Tracking',
    description:
      'Session-based Present, Absent, Excused, and Leave logs with full correction audit history.',
    icon: ClipboardCheck,
    accent: 'bg-sky-50 text-sky-700',
  },
  {
    title: 'Camps & Nominations',
    description:
      'ATC, CATC, RDC, TSC, NSC, and VSC workflows from nomination and seat limits through completion.',
    icon: Tent,
    accent: 'bg-amber-50 text-amber-700',
  },
  {
    title: 'Certificate Records & Library',
    description:
      'Manage A, B, and C certificate records alongside searchable study handbooks in S3-backed storage.',
    icon: Award,
    accent: 'bg-violet-50 text-violet-700',
  },
  {
    title: 'Official Unit Website (/u/:slug)',
    description:
      'Every approved unit automatically launches an SEO-ready public portal with minor consent guardrails.',
    icon: Globe,
    accent: 'bg-teal-50 text-teal-700',
  },
];

const WINGS = [
  {
    name: 'Army Wing',
    badge: 'SD / SW / JD / JW',
    border: 'border-t-[3px] border-t-[#ea580c]',
    summary:
      'Track drill attendance, weapon training theory, map reading resources, and ATC/RDC camp nominations.',
  },
  {
    name: 'Naval Wing',
    badge: 'Naval Units',
    border: 'border-t-[3px] border-t-blue-600',
    summary:
      'Coordinate seamanship training materials, NSC camp rosters, naval unit galleries, and batch logs.',
  },
  {
    name: 'Air Wing',
    badge: 'Air Squadrons',
    border: 'border-t-[3px] border-t-teal-500',
    summary:
      'Manage aeromodelling events, VSC camp participation, flying logs, and A/B/C certificate preparation.',
  },
];

export function LandingPage() {
  const healthQuery = useQuery({
    queryKey: ['system-health'],
    queryFn: fetchHealth,
    retry: 1,
  });

  const isHealthy = healthQuery.data?.success && healthQuery.data.data.database === 'connected';

  return (
    <>
      {/* Clean Light Institutional Hero */}
      <section className="bg-command-mesh border-b border-slate-200/70">
        <div className="mx-auto grid max-w-6xl items-center gap-10 px-4 py-12 sm:px-6 sm:py-20 lg:grid-cols-12">
          <div className="portal-fade-up space-y-6 lg:col-span-6">
            <div className="inline-flex items-center gap-2 rounded-full border border-orange-200 bg-orange-50/90 px-3.5 py-1 text-xs font-semibold text-[#d94e14] shadow-2xs">
              <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Multi-Tenant SaaS for Indian NCC Institutions</span>
            </div>

            <h1 className="portal-hero-title font-extrabold tracking-tight text-slate-950">
              Command Your NCC Unit Operations From{' '}
              <span className="bg-gradient-to-r from-[#ea580c] to-[#b91c1c] bg-clip-text text-transparent">
                One Clean Desk
              </span>
            </h1>

            <div className="flex items-center gap-2" aria-hidden="true">
              <span className="h-[3px] w-8 rounded-full bg-[#ea580c]" />
              <span className="h-[3px] w-8 rounded-full bg-navy-800/25" />
              <span className="h-[3px] w-8 rounded-full bg-emerald-600" />
            </div>

            <p className="max-w-xl text-base leading-relaxed text-slate-600 sm:text-lg">
              Purpose-built for ANOs, CTOs, and Cadet Operators. Manage cadets, parade attendance,
              camps, A/B/C certificates, study handbooks, and your unit&apos;s public website with
              strict privacy controls.
            </p>

            <div className="flex flex-col gap-3 pt-1 sm:flex-row sm:flex-wrap sm:items-center">
              <Link to="/register" className="w-full sm:w-auto">
                <Button
                  size="lg"
                  className="w-full rounded-full px-7 shadow-[0_10px_25px_-5px_rgba(234,88,12,0.45)] sm:w-auto"
                >
                  <span>Register Your NCC Unit</span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Button>
              </Link>
              <Link to="/u/1-maharashtra-bn-ncc-demo" className="w-full sm:w-auto">
                <Button variant="outline" size="lg" className="w-full rounded-full px-6 sm:w-auto">
                  <Globe className="h-4 w-4" aria-hidden="true" />
                  <span>Explore Demo Portal</span>
                </Button>
              </Link>
            </div>

            <div className="flex flex-wrap items-center gap-x-6 gap-y-2 pt-2 text-xs text-slate-500">
              <span className="flex items-center gap-1.5">
                <Lock className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
                Session &amp; CSRF Hardened
              </span>
              <span className="flex items-center gap-1.5">
                <CheckCircle2 className="h-3.5 w-3.5 text-blue-600" aria-hidden="true" />
                Minor Consent Controls
              </span>
              <span className="flex items-center gap-1.5">
                <Database className="h-3.5 w-3.5 text-[#ea580c]" aria-hidden="true" />
                {healthQuery.isLoading
                  ? 'Checking telemetry...'
                  : isHealthy
                    ? 'API & PostgreSQL Online'
                    : 'Live SaaS Telemetry'}
              </span>
            </div>
          </div>

          {/* Clean Light Dashboard Snapshot Card */}
          <div className="portal-fade-up lg:col-span-6">
            <div className="rounded-3xl border border-slate-200/80 bg-white/90 p-4 shadow-[0_24px_60px_-15px_rgba(15,23,42,0.14)] backdrop-blur-sm sm:p-6">
              <div className="mb-4 flex items-center justify-between px-1">
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                    Administrative Dashboard Preview
                  </p>
                  <p className="font-display text-sm font-bold text-slate-900">
                    1 Maharashtra Bn NCC (Demo)
                  </p>
                </div>
                <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700">
                  Portal Live
                </span>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <ReferenceKpiCard
                  label="Active Cadets"
                  value={160}
                  subtitle="SD / SW Batches"
                  tone="orange"
                />
                <ReferenceKpiCard
                  label="Parade Turnout"
                  value="92.4%"
                  subtitle="Audit Verified"
                  tone="emerald"
                />
              </div>

              <div className="mt-3 rounded-2xl border border-slate-100 bg-white p-4 shadow-2xs">
                <div className="mb-3 flex items-center justify-between text-xs">
                  <span className="font-bold text-slate-900">Batch Turnout Breakdown</span>
                  <code className="rounded-md bg-orange-50 px-2 py-0.5 font-mono text-[11px] font-semibold text-[#d94e14]">
                    /u/1-maharashtra-bn-ncc-demo
                  </code>
                </div>
                <div className="space-y-3">
                  <HorizontalBarRow
                    label="Senior Division (Army)"
                    valueText="94%"
                    pct={94}
                    barColorClass="bg-violet-500"
                  />
                  <HorizontalBarRow
                    label="Senior Wing (Girls)"
                    valueText="91%"
                    pct={91}
                    barColorClass="bg-[#ea580c]"
                  />
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Tri-Service Identity Strip */}
      <section className="mx-auto max-w-6xl px-4 pt-12 sm:px-6">
        <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
          {WINGS.map((wing) => (
            <Card key={wing.name} className={wing.border}>
              <CardHeader className="pb-2">
                <div className="flex items-center justify-between">
                  <CardTitle className="text-base">{wing.name}</CardTitle>
                  <Badge variant="neutral">{wing.badge}</Badge>
                </div>
              </CardHeader>
              <CardContent>
                <p className="text-sm leading-relaxed text-slate-600">{wing.summary}</p>
              </CardContent>
            </Card>
          ))}
        </div>
      </section>

      {/* 3-Step Onboarding Workflow */}
      <section className="mx-auto max-w-6xl px-4 py-12 sm:px-6">
        <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
          <div>
            <Badge variant="default">Fast Unit Onboarding</Badge>
            <h2 className="mt-2 font-display text-2xl font-bold text-slate-950">
              From Registration to Verified Public Portal
            </h2>
          </div>
          <Link to="/register" className="text-sm font-semibold text-[#d94e14] hover:underline">
            Start unit onboarding &rarr;
          </Link>
        </div>

        <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
          {[
            {
              step: '01',
              title: 'Submit Unit & ANO Profile',
              text: 'Provide institution details, select your wing, set your unit Admin credentials, and upload authorization proof.',
            },
            {
              step: '02',
              title: 'Super Admin Verification',
              text: 'Platform governance reviews official documents before activating login access and assigning your unique /u/:slug.',
            },
            {
              step: '03',
              title: 'Run Operations & Website',
              text: 'Delegate batch operators, track parades and camps, and publish approved cadets, galleries, notices, and handbooks.',
            },
          ].map((item) => (
            <Card key={item.step}>
              <CardHeader>
                <span className="font-mono text-xs font-bold text-[#ea580c]">STEP {item.step}</span>
                <CardTitle className="text-base">{item.title}</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-sm leading-relaxed text-slate-600">{item.text}</p>
              </CardContent>
            </Card>
          ))}
        </div>
      </section>

      {/* Capabilities Grid */}
      <section className="border-t border-slate-200/80 bg-white py-14">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="mb-8 max-w-2xl space-y-2">
            <h2 className="font-display text-2xl font-bold text-slate-950">
              Engineered for Accountability &amp; Institutional Trust
            </h2>
            <p className="text-sm text-slate-500">
              Every module separates internal unit administration from visitor-facing public portals.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {CAPABILITIES.map((cap) => {
              const Icon = cap.icon;
              return (
                <Card key={cap.title} className="hover:border-orange-200 transition-colors">
                  <CardHeader>
                    <div
                      className={`mb-2 flex h-10 w-10 items-center justify-center rounded-xl ${cap.accent}`}
                    >
                      <Icon className="h-5 w-5" aria-hidden="true" />
                    </div>
                    <CardTitle className="text-base">{cap.title}</CardTitle>
                    <CardDescription>{cap.description}</CardDescription>
                  </CardHeader>
                </Card>
              );
            })}
          </div>
        </div>
      </section>

      {/* Bottom CTA */}
      <section className="mx-auto max-w-6xl px-4 py-12 sm:px-6">
        <div className="flex flex-col items-start justify-between gap-6 rounded-3xl border border-orange-200/80 bg-gradient-to-r from-orange-50 via-white to-emerald-50/40 p-8 shadow-[0_10px_30px_-10px_rgba(234,88,12,0.15)] sm:flex-row sm:items-center">
          <div className="space-y-1.5">
            <h2 className="font-display text-xl font-bold text-slate-950">
              Ready to modernize your school or college NCC unit?
            </h2>
            <p className="text-sm text-slate-600">
              Start on the Starter plan and scale up seamlessly as cadet strength grows.
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Link to="/pricing">
              <Button variant="outline" className="rounded-full px-5">
                Compare Plans
              </Button>
            </Link>
            <Link to="/register">
              <Button className="rounded-full px-6">Register Unit Now</Button>
            </Link>
          </div>
        </div>
      </section>
    </>
  );
}
