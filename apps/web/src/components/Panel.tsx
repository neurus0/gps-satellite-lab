import type { ReactNode } from 'react';

interface Props {
  label?: ReactNode;
  /** Drop the label on short screens, where space matters more. */
  dropLabel?: boolean;
  aside?: ReactNode;
  dark?: boolean;
  className?: string;
  children: ReactNode;
}

export function Panel({ label, dropLabel = false, aside, dark = false, className = '', children }: Props) {
  const tone = dark ? 'on-graphite border-graphite bg-graphite text-instrument-text' : 'border-rule bg-paper-2';
  return (
    <section className={`flex min-h-0 flex-col rounded-panel border ${tone} ${className}`}>
      {(label || aside) && (
        <div className={`flex shrink-0 items-center justify-between gap-4 px-4 pt-3 ${dropLabel ? 'short:sr-only' : ''} ${dark ? 'text-instrument-2' : 'text-ink-2-panel'}`}>
          <h2 className="label">{label}</h2>
          {aside}
        </div>
      )}
      {children}
    </section>
  );
}

/** A labelled value with its unit. Pass null when there is nothing to show yet. */
export function Readout({ label, value, unit, symbol = false }: { label: string; value: string | null; unit?: string; /** Keep the label's case, for symbols such as a and T. */ symbol?: boolean }) {
  return (
    <div>
      <dt className={`label text-instrument-2 ${symbol ? 'normal-case' : ''}`}>{label}</dt>
      <dd className="num mt-1 text-[24px] leading-7">
        {value === null ? (
          <span className="text-instrument-2">
            <span aria-hidden="true">{'\u2014'}</span>
            <span className="sr-only">Not measured yet</span>
          </span>
        ) : (
          <>
            {value}
            {unit && <span className="ml-1.5 text-[14px] text-instrument-2">{unit}</span>}
          </>
        )}
      </dd>
    </div>
  );
}
