import { Link } from 'react-router-dom';

export type AccentTone = 'orange' | 'blue' | 'amber' | 'emerald' | 'teal' | 'purple';

const DOT_COLOR: Record<AccentTone, string> = {
  orange: 'bg-[#ea580c]',
  blue: 'bg-blue-500',
  amber: 'bg-amber-500',
  emerald: 'bg-emerald-500',
  teal: 'bg-teal-500',
  purple: 'bg-violet-500',
};

const SUBTITLE_COLOR: Record<AccentTone, string> = {
  orange: 'text-[#d94e14]',
  blue: 'text-blue-600',
  amber: 'text-amber-600',
  emerald: 'text-emerald-600',
  teal: 'text-teal-600',
  purple: 'text-violet-600',
};

const BAR_COLOR: Record<AccentTone, string> = {
  orange: 'bg-[#f97316]',
  blue: 'bg-blue-500',
  amber: 'bg-amber-500',
  emerald: 'bg-emerald-500',
  teal: 'bg-teal-500',
  purple: 'bg-violet-500',
};

const BANNER_STYLE: Record<
  'orange' | 'teal' | 'blue',
  {
    topBorder: string;
    eyebrow: string;
    badge: string;
    cta: string;
  }
> = {
  orange: {
    topBorder: 'border-t-[3px] border-t-[#f97316]',
    eyebrow: 'text-[#ea580c]',
    badge: 'bg-orange-50 text-[#d94e14] border-orange-200/70',
    cta: 'border-orange-200/80 bg-orange-50/70 text-[#d94e14] hover:bg-orange-100/80',
  },
  teal: {
    topBorder: 'border-t-[3px] border-t-teal-500',
    eyebrow: 'text-teal-700',
    badge: 'bg-teal-50 text-teal-700 border-teal-200/70',
    cta: 'border-teal-200/80 bg-teal-50/70 text-teal-700 hover:bg-teal-100/80',
  },
  blue: {
    topBorder: 'border-t-[3px] border-t-blue-500',
    eyebrow: 'text-blue-700',
    badge: 'bg-blue-50 text-blue-700 border-blue-200/70',
    cta: 'border-blue-200/80 bg-blue-50/70 text-blue-700 hover:bg-blue-100/80',
  },
};

export function ReferenceKpiCard({
  label,
  value,
  subtitle,
  tone = 'orange',
}: {
  label: string;
  value: string | number;
  subtitle: string;
  tone?: AccentTone;
}) {
  const heights = [38, 62, 48, 86, 68];

  return (
    <div className="min-w-0 rounded-2xl border border-slate-200/75 bg-white p-5 shadow-[0_4px_20px_-4px_rgba(15,23,42,0.06)] transition-all duration-200 hover:-translate-y-0.5 hover:shadow-[0_12px_28px_-6px_rgba(15,23,42,0.1)]">
      <div className="flex items-center justify-between gap-2">
        <span className="truncate text-sm font-medium text-slate-500">{label}</span>
        <span className={`h-2.5 w-2.5 shrink-0 rounded-full ring-4 ring-slate-50 ${DOT_COLOR[tone]}`} aria-hidden="true" />
      </div>
      <p className="mt-2 font-display text-2xl font-bold tracking-tight tabular-nums text-slate-950 sm:text-3xl">
        {value}
      </p>
      <div className="mt-3 flex items-end justify-between gap-3">
        <span className={`text-xs font-semibold ${SUBTITLE_COLOR[tone]}`}>{subtitle}</span>
        <div className="flex h-6 items-end gap-1" aria-hidden="true">
          {heights.map((h, i) => (
            <span
              key={i}
              className={`w-1 rounded-full opacity-75 ${BAR_COLOR[tone]}`}
              style={{ height: `${h}%` }}
            />
          ))}
        </div>
      </div>
    </div>
  );
}

export function FeatureModuleCard({
  eyebrow,
  badge,
  headline,
  highlights,
  ctaLabel,
  ctaTo,
  tone = 'orange',
}: {
  eyebrow: string;
  badge: string;
  headline: string;
  highlights: Array<{ value: string | number; label: string; colorClass?: string }>;
  ctaLabel: string;
  ctaTo: string;
  tone?: 'orange' | 'teal' | 'blue';
}) {
  const theme = BANNER_STYLE[tone];

  return (
    <div
      className={`flex flex-col justify-between rounded-2xl border border-slate-100 bg-white p-5 shadow-[0_4px_20px_-4px_rgba(15,23,42,0.06)] sm:p-6 ${theme.topBorder}`}
    >
      <div>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className={`text-xs font-bold uppercase tracking-wider ${theme.eyebrow}`}>
            {eyebrow}
          </span>
          <span
            className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${theme.badge}`}
          >
            {badge}
          </span>
        </div>

        <p className="mt-3 font-display text-2xl font-bold tracking-tight text-slate-900">
          {headline}
        </p>

        <div className="mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-600">
          {highlights.map((item, idx) => (
            <span key={item.label} className="inline-flex items-center gap-1">
              {idx > 0 ? <span className="mr-2 text-slate-300">·</span> : null}
              <strong className={item.colorClass || 'text-slate-900'}>{item.value}</strong>
              <span>{item.label}</span>
            </span>
          ))}
        </div>
      </div>

      <Link
        to={ctaTo}
        className={`mt-5 flex min-h-[42px] w-full items-center justify-center rounded-xl border px-4 py-2 text-sm font-semibold transition-colors ${theme.cta}`}
      >
        {ctaLabel} &rarr;
      </Link>
    </div>
  );
}

export function HorizontalBarRow({
  label,
  valueText,
  pct,
  barColorClass = 'bg-violet-500',
}: {
  label: string;
  valueText: string | number;
  pct: number;
  barColorClass?: string;
}) {
  const safePct = Math.max(4, Math.min(100, pct));

  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between gap-3 text-sm">
        <span className="truncate font-medium text-slate-700">{label}</span>
        <span className="shrink-0 font-bold tabular-nums text-slate-900">{valueText}</span>
      </div>
      <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
        <div
          className={`h-full rounded-full transition-all duration-300 ${barColorClass}`}
          style={{ width: `${safePct}%` }}
        />
      </div>
    </div>
  );
}
