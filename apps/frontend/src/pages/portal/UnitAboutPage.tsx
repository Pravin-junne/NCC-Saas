import { Shield, Target, UserCheck } from 'lucide-react';
import { useUnitPortal } from '@/layouts/UnitPortalLayout';
import { UnitPageHeader } from '@/components/portal/UnitPageHeader';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';

export function UnitAboutPage() {
  const {
    portal: { unit, website },
  } = useUnitPortal();

  return (
    <div>
      <UnitPageHeader
        eyebrow="Unit Heritage & Command"
        title={`About ${unit.name}`}
        description={unit.institutionName}
        maxWidthClass="max-w-5xl"
      />

      <div className="mx-auto max-w-5xl space-y-6 px-4 py-10 sm:px-6">
        <Card className="overflow-hidden border-t-[3px] border-t-navy-800">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Shield className="h-5 w-5 text-navy-800" aria-hidden="true" />
              <span>Unit Introduction &amp; History</span>
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4 text-sm leading-relaxed text-slate-700">
            <p>
              {website.aboutIntro ||
                'Official NCC training unit dedicated to youth leadership and national service.'}
            </p>
            {website.aboutHistory ? (
              <div className="rounded-xl border border-slate-100 bg-slate-50/80 p-4">
                <h2 className="mb-1.5 font-semibold text-navy-950">Heritage &amp; Journey</h2>
                <p>{website.aboutHistory}</p>
              </div>
            ) : null}
          </CardContent>
        </Card>

        <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
          <Card className="border-t-[3px] border-t-amber-500">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Target className="h-5 w-5 text-navy-800" aria-hidden="true" />
                <span>Objectives &amp; Training</span>
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 text-sm leading-relaxed text-slate-700">
              <p>
                {website.objectives || 'Build character, comradeship, discipline, and leadership.'}
              </p>
              {website.trainingHighlights ? (
                <p className="rounded-xl border border-slate-100 bg-slate-50 p-3.5">
                  {website.trainingHighlights}
                </p>
              ) : null}
            </CardContent>
          </Card>

          {website.anoProfile ? (
            <Card className="border-t-[3px] border-t-navy-900">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <UserCheck className="h-5 w-5 text-navy-800" aria-hidden="true" />
                  <span>ANO / CTO Profile</span>
                </CardTitle>
                <CardDescription>Unit Officer In-Charge</CardDescription>
              </CardHeader>
              <CardContent className="space-y-2 text-sm text-slate-700">
                <p className="text-base font-semibold text-navy-950">{website.anoProfile.name}</p>
                {website.anoProfile.rank ? (
                  <p className="text-xs font-medium text-slate-500">{website.anoProfile.rank}</p>
                ) : null}
                {website.anoProfile.bio ? (
                  <p className="leading-relaxed">{website.anoProfile.bio}</p>
                ) : null}
              </CardContent>
            </Card>
          ) : null}
        </div>
      </div>
    </div>
  );
}
