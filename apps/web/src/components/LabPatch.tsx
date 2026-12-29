import type { LabId } from '@lab/sim';

const GROUND: Record<LabId, string> = { orbits: 'var(--color-orange)', positioning: 'var(--color-amber)', timing: 'var(--color-olive)' };
const DARK = 'var(--color-graphite)';
const LIGHT = 'var(--color-ink)';

/** Mission patch, one per lab. Each shows the idea of its lab. An outline until the lab opens. */
export function LabPatch({ lab, size = 72, earned = true }: { lab: LabId; size?: number; earned?: boolean }) {
  const ground = earned ? GROUND[lab] : 'none';
  const line = earned ? DARK : 'var(--color-ink-2)';
  const bright = earned ? LIGHT : 'none';
  return (
    <svg viewBox="-50 -50 100 100" width={size} height={size} className="shrink-0" fill="none" stroke={line} strokeWidth="3" aria-hidden="true">
      <circle r="47" fill={earned ? LIGHT : 'none'} stroke={line} strokeDasharray={earned ? undefined : '5 4'} strokeWidth={earned ? 0 : 1.5} />
      <circle r="42" fill={ground} strokeWidth={earned ? 0 : 1.5} />
      {lab === 'orbits' && (
        <>
          <circle cx="-8" cy="4" r="14" fill={bright} />
          <ellipse cx="4" cy="0" rx="34" ry="19" transform="rotate(-28)" />
          <rect x="24" y="-26" width="11" height="11" fill={line} stroke="none" transform="rotate(-28 29 -21)" />
        </>
      )}
      {lab === 'positioning' && (
        <>
          <circle cx="-13" cy="-9" r="19.5" />
          <circle cx="15" cy="-7" r="19" />
          <circle cx="0" cy="17" r="18" />
          <circle cx="0.5" cy="1" r="5" fill={bright} />
        </>
      )}
      {lab === 'timing' && (
        <>
          <circle r="25" fill={bright} />
          <path d="M0 0V-17M0 0L12 8" strokeWidth="4" strokeLinecap="round" />
          <path d="M0 -25v5M0 25v-5M25 0h-5M-25 0h5" />
        </>
      )}
    </svg>
  );
}
