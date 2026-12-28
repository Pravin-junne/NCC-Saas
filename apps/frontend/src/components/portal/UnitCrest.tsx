import { NccWing } from '@/types/operations';

interface UnitCrestProps {
  wing: NccWing;
  unitName: string;
  logoUrl?: string | null;
  size?: 'sm' | 'md' | 'lg';
}

export function UnitCrest({ wing, unitName, logoUrl, size = 'md' }: UnitCrestProps) {
  const sizeClasses =
    size === 'lg'
      ? 'h-16 w-16 rounded-2xl'
      : size === 'sm'
        ? 'h-10 w-10 rounded-lg'
        : 'h-12 w-12 rounded-xl';

  if (logoUrl) {
    return (
      <img
        src={logoUrl}
        alt={`${unitName} crest`}
        className={`${sizeClasses} shrink-0 border border-amber-400/50 bg-white object-cover shadow-md`}
      />
    );
  }

  const wingRingColor =
    wing === 'ARMY'
      ? 'from-red-700 via-navy-900 to-navy-950 border-amber-400/60'
      : wing === 'NAVAL'
        ? 'from-blue-700 via-navy-900 to-navy-950 border-amber-400/60'
        : 'from-sky-600 via-navy-900 to-navy-950 border-amber-400/60';

  const initials = unitName
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() ?? '')
    .join('') || 'NCC';

  return (
    <div
      aria-hidden="true"
      className={`${sizeClasses} relative flex shrink-0 items-center justify-center border bg-gradient-to-br ${wingRingColor} text-amber-300 shadow-md`}
    >
      <svg
        viewBox="0 0 48 48"
        className="h-full w-full p-1.5"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        <path
          d="M24 4L40 10V22C40 32.5 33.1 40.8 24 44C14.9 40.8 8 32.5 8 22V10L24 4Z"
          stroke="currentColor"
          strokeWidth="2"
          fill="rgba(9, 21, 41, 0.55)"
        />
        <path
          d="M24 8L36 12.5V22C36 30.1 30.8 36.7 24 39.4C17.2 36.7 12 30.1 12 22V12.5L24 8Z"
          stroke="rgba(251, 191, 36, 0.35)"
          strokeWidth="1"
        />
        <text
          x="24"
          y="27"
          textAnchor="middle"
          fill="#FDE68A"
          fontSize="11"
          fontWeight="800"
          fontFamily="Inter, system-ui, sans-serif"
          letterSpacing="0.06em"
        >
          {initials}
        </text>
      </svg>
    </div>
  );
}
