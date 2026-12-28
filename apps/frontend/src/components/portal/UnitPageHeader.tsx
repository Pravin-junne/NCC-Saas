import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, Shield } from 'lucide-react';
import { useUnitPortal } from '@/layouts/UnitPortalLayout';
import { getUnitPortalTheme, getWingAccent } from '@/components/portal/portalTheme';

interface UnitPageHeaderProps {
  eyebrow: string;
  title: string;
  description: string;
  backTo?: { label: string; to: string };
  actions?: React.ReactNode;
  maxWidthClass?: 'max-w-4xl' | 'max-w-5xl' | 'max-w-6xl';
}

export function UnitPageHeader({
  eyebrow,
  title,
  description,
  backTo,
  actions,
  maxWidthClass = 'max-w-6xl',
}: UnitPageHeaderProps) {
  const {
    slug,
    portal: { unit, website },
  } = useUnitPortal();

  const theme = getUnitPortalTheme(website.templateKey);
  const wingAccent = getWingAccent(unit.wing, theme.isLightHero);

  return (
    <section className={`relative overflow-hidden ${theme.subpageHeaderBg}`}>
      {!theme.isLightHero ? (
        <div aria-hidden="true" className="portal-grid-pattern absolute inset-0 opacity-75" />
      ) : null}
      <div className={`relative mx-auto ${maxWidthClass} px-4 py-8 sm:px-6 sm:py-10`}>
        {backTo ? (
          <Link
            to={backTo.to}
            className={`mb-3 inline-flex items-center gap-1.5 text-xs font-semibold transition-colors ${theme.subpageBackLink}`}
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{backTo.label}</span>
          </Link>
        ) : (
          <Link
            to={`/u/${slug}`}
            className={`mb-3 inline-flex items-center gap-1.5 text-xs font-semibold transition-colors ${theme.subpageBackLink}`}
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{unit.name} Home</span>
          </Link>
        )}

        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wider ${wingAccent.pill}`}
              >
                <Shield className="h-3 w-3" aria-hidden="true" />
                <span>{eyebrow}</span>
              </span>
              <span
                className={`text-xs font-medium ${
                  theme.isLightHero ? 'text-slate-500' : 'text-slate-300'
                }`}
              >
                {unit.wing} Wing · {unit.unitType}
              </span>
            </div>

            <h1 className={`font-bold tracking-tight ${theme.subpageHeaderTitle}`}>{title}</h1>
            <p className={`max-w-2xl text-sm leading-relaxed ${theme.subpageHeaderSub}`}>
              {description}
            </p>
          </div>

          {actions ? <div className="shrink-0">{actions}</div> : null}
        </div>
      </div>
    </section>
  );
}
