import { Link } from 'react-router-dom';
import { Lock, Shield, Users } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';

export function AboutPage() {
  return (
    <div className="mx-auto max-w-5xl space-y-10 px-4 py-12 sm:px-6">
      <div className="max-w-3xl space-y-3">
        <Badge variant="default">Unity &amp; Discipline</Badge>
        <h1 className="font-bold tracking-tight text-slate-950">About NCCDesk</h1>
        <p className="text-base leading-relaxed text-slate-600">
          Built specifically for Associate NCC Officers (ANOs), Caretaker Officers (CTOs), schools,
          colleges, and battalions across India to digitize unit administration without compromising
          cadet privacy or tenant isolation.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
        <Card className="border-t-[3px] border-t-[#ea580c]">
          <CardHeader>
            <div className="mb-2 flex h-10 w-10 items-center justify-center rounded-xl bg-orange-50 text-[#d94e14]">
              <Shield className="h-5 w-5" aria-hidden="true" />
            </div>
            <CardTitle>Designed Around Real NCC Workflows</CardTitle>
            <CardDescription>Army, Naval, and Air Wings</CardDescription>
          </CardHeader>
          <CardContent className="text-sm leading-relaxed text-slate-600">
            Supports Senior Division, Senior Wing, Junior Division, and Junior Wing batches,
            session-based parade attendance, ATC/CATC/RDC/TSC/NSC/VSC camp tracking, and A/B/C
            certificate record keeping.
          </CardContent>
        </Card>

        <Card className="border-t-[3px] border-t-emerald-500">
          <CardHeader>
            <div className="mb-2 flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
              <Lock className="h-5 w-5" aria-hidden="true" />
            </div>
            <CardTitle>Security &amp; Minor Privacy First</CardTitle>
            <CardDescription>Zero unverified exposure</CardDescription>
          </CardHeader>
          <CardContent className="text-sm leading-relaxed text-slate-600">
            Cadets do not hold login accounts. Sensitive personal, parent/guardian, medical, and
            internal attendance details stay strictly inside authenticated unit sessions and are
            never exposed on public portals.
          </CardContent>
        </Card>

        <Card className="md:col-span-2">
          <CardHeader>
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50 text-blue-700">
                  <Users className="h-5 w-5" aria-hidden="true" />
                </div>
                <div>
                  <CardTitle>Independent Public Website for Every Approved Unit</CardTitle>
                  <CardDescription>
                    Give cadets, alumni, and parents a verified digital presence
                  </CardDescription>
                </div>
              </div>
              <Link to="/u/1-maharashtra-bn-ncc-demo">
                <Button variant="outline" className="rounded-full">
                  View Demo Portal
                </Button>
              </Link>
            </div>
          </CardHeader>
        </Card>
      </div>
    </div>
  );
}
