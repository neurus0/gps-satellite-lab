import type { ReactNode } from 'react';

/** Transmission-style announcement strip. */
export function Announcement({ from, time, children }: { from: string; time?: string; children: ReactNode }) {
  return (
    <div role="status" className="flex flex-wrap items-baseline gap-x-3 border-l-4 border-orange bg-paper-2 px-4 py-2">
      <span className="label text-orange-text">{time ? `${from} \u00b7 ${time}` : from}</span>
      <span>{children}</span>
    </div>
  );
}

/** Ruled progress bar showing a real percentage. */
export function Progress({ label, percent }: { label: string; percent: number }) {
  return (
    <div>
      <div className="flex justify-between">
        <span>{label}</span>
        <span className="num">{percent}%</span>
      </div>
      <div role="progressbar" aria-label={label} aria-valuenow={percent} aria-valuemin={0} aria-valuemax={100} className="mt-1 h-2 border border-ink">
        <div className="h-full bg-orange" style={{ width: `${percent}%` }} />
      </div>
    </div>
  );
}

export function Stamp({ children }: { children: ReactNode }) {
  return (
    <div className="stamp inline-block rounded-control border-2 border-olive-light px-3 py-1 font-mono text-[18px] font-medium tracking-wide text-olive-light">
      {children}
    </div>
  );
}
