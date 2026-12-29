import type { ReactNode } from 'react';

export type StatusKind = 'ready' | 'active' | 'standby' | 'locked' | 'success' | 'warning' | 'failure';

const shapes: Record<StatusKind, ReactNode> = {
  ready: <circle cx="10" cy="10" r="6" />,
  active: <circle cx="10" cy="10" r="6" fill="currentColor" />,
  standby: <path d="M7 5v10M13 5v10" strokeWidth="2.5" />,
  locked: <path d="M5 9h10v7H5zM7 9V6.5a3 3 0 0 1 6 0V9" />,
  success: <path d="M4 10.5 8.2 15 16 5.5" strokeWidth="2" />,
  warning: <path d="M10 3.5 17.5 16.5h-15zM10 8.5v4M10 14.2v.6" />,
  failure: <path d="m5 5 10 10M15 5 5 15" strokeWidth="2" />,
};

const onPaper: Record<StatusKind, string> = {
  ready: 'text-ink',
  active: 'text-orange-text',
  standby: 'text-ink-2-panel',
  locked: 'text-ink-2-panel',
  success: 'text-olive-text',
  warning: 'text-amber-text',
  failure: 'text-rust-text',
};
const onGraphite: Record<StatusKind, string> = {
  ready: 'text-instrument-text',
  active: 'text-orange-light',
  standby: 'text-instrument-2',
  locked: 'text-instrument-2',
  success: 'text-olive-light',
  warning: 'text-amber',
  failure: 'text-rust-light',
};

export function StatusIcon({ kind, size = 16 }: { kind: StatusKind; size?: number }) {
  return (
    <svg viewBox="0 0 20 20" width={size} height={size} fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true" className="shrink-0">
      {shapes[kind]}
    </svg>
  );
}

/** Icon and words together, so status never depends on colour. */
export function Status({ kind, children, dark = false }: { kind: StatusKind; children: ReactNode; dark?: boolean }) {
  return (
    <span className={`label inline-flex items-center gap-1.5 ${(dark ? onGraphite : onPaper)[kind]}`}>
      <StatusIcon kind={kind} />
      <span>{children}</span>
    </span>
  );
}
