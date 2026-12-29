import type { ReactNode } from 'react';
import { useSize } from '../viz/plot';

export interface Size {
  w: number;
  h: number;
}

/** A plain drawing area for demonstrations that aren't centred on Earth. `live` is redrawn every frame. */
export function Stage({ summary, children, live }: { summary: string; children: (s: Size) => ReactNode; live?: (s: Size) => ReactNode }) {
  const { ref, w, h } = useSize();
  const layer = 'absolute inset-0 block font-mono';
  return (
    <div ref={ref} className="relative min-h-0 flex-1 overflow-hidden">
      {w > 0 && h > 0 && (
        <>
          <svg width={w} height={h} className={layer} fontSize={18} role="img" aria-label={summary}>
            {children({ w, h })}
          </svg>
          {live && (
            <svg width={w} height={h} className={`${layer} pointer-events-none`} fontSize={18} aria-hidden="true">
              {live({ w, h })}
            </svg>
          )}
        </>
      )}
    </div>
  );
}

/** A label and its control on one line. */
export const Row = ({ label, children }: { label: string; children: ReactNode }) => (
  <div className="flex items-center justify-between gap-2">
    <span className="font-medium">{label}</span>
    {children}
  </div>
);

/** One line at the top that says what is happening, for the back of the room. */
export const Headline = ({ children }: { children: ReactNode }) => (
  <text x={18} y={30} fontSize="22" fill="var(--color-amber)">
    {children}
  </text>
);
