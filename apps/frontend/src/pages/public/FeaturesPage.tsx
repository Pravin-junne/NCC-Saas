import { Link } from 'react-router-dom';
import { Award, ClipboardCheck, Globe, ShieldCheck, Users } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

const MODULE_GROUPS = [
  {
    name: 'Cadet & Batch Management',
    icon: Users,
    accent: 'bg-orange-50 text-[#d94e14]',
    border: 'border-t-[3px] border-t-[#ea580c]',
    points: [
      'Cadet profiles with enrollment & inter-unit transfer history',
      'CSV import/export & batch-level directory filters',
      'Alumni tracking and minor consent publication flags',
    ],
  },
  {
    name: 'Parade Attendance & Camps',
    icon: ClipboardCheck,
    accent: 'bg-teal-50 text-teal-700',
    border: 'border-t-[3px] border-t-teal-500',
    points: [
      'Session-based Present, Absent, Excused, and On Leave marking',
      'Immutable audit trail for attendance modifications',
      'ATC, CATC, RDC, TSC, NSC, and VSC camp nominations with seat caps',
    ],
  },
  {
    name: 'Certificates, Notices & E-Library',
    icon: Award,
    accent: 'bg-violet-50 text-violet-700',
    border: 'border-t-[3px] border-t-violet-500',
    points: [
      'A, B, and C certificate exam & eligibility record keeping',
      'Pinned, expiring, and public/internal notice separation',
      'Searchable PDF study library categorized by wing and certificate',
    ],
  },
  {
    name: 'SaaS Governance & Public Portal',
    icon: Globe,
    accent: 'bg-blue-50 text-blue-700',
    border: 'border-t-[3px] border-t-blue-500',
    points: [
      'Super Admin onboarding verification and Razorpay subscriptions',
      'Granular Operator permissions & batch-scoped assignments',
      'SEO-ready public unit portals (/u/:slug) with sitemap & robots.txt',
    ],
  },
];

export function FeaturesPage() {
  return (
    <div className="mx-auto max-w-6xl space-y-10 px-4 py-12 sm:px-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="max-w-2xl space-y-3">
          <Badge variant="default">Platform Modules</Badge>
          <h1 className="font-bold tracking-tight text-slate-950">Platform Capabilities</h1>
          <p className="text-base text-slate-600">
            Comprehensive workflows engineered for NCC unit administration, reporting, and public
            institutional outreach.
          </p>
        </div>
        <Link to="/register">
          <Button className="rounded-full px-6">
            <ShieldCheck className="h-4 w-4" aria-hidden="true" />
            <span>Register Your Unit</span>
          </Button>
        </Link>
      </div>

      <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
        {MODULE_GROUPS.map((group) => {
          const Icon = group.icon;
          return (
            <Card key={group.name} className={group.border}>
              <CardHeader>
                <div className="flex items-center gap-3">
                  <div
                    className={`flex h-10 w-10 items-center justify-center rounded-xl ${group.accent}`}
                  >
                    <Icon className="h-5 w-5" aria-hidden="true" />
                  </div>
                  <CardTitle>{group.name}</CardTitle>
                </div>
              </CardHeader>
              <CardContent>
                <ul className="list-disc space-y-2 pl-5 text-sm leading-relaxed text-slate-600">
                  {group.points.map((point) => (
                    <li key={point}>{point}</li>
                  ))}
                </ul>
              </CardContent>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
