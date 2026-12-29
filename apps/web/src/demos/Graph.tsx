import { type ReactNode } from 'react';
import { format } from '../components/numeric';
import { useSize } from '../viz/plot';

interface Axis {
  label: string;
  min: number;
  max: number;
  ticks: number[];
  decimals?: number;
}

export interface GraphView {
  x: (v: number) => number;
  y: (v: number) => number;
}

/** Small line graph on paper. Marks and live points are drawn by the caller. */
export function Graph({ x, y, curve, samples = 120, summary, children }: { x: Axis; y: Axis; curve: (x: number) => number; samples?: number; summary: string; children?: (v: GraphView) => ReactNode }) {
  const { ref, w, h } = useSize();
  const box = { left: 62, right: 14, top: 26, bottom: 40 };
  const view: GraphView = {
    x: (v) => box.left + ((v - x.min) / (x.max - x.min)) * (w - box.left - box.right),
    y: (v) => h - box.bottom - ((v - y.min) / (y.max - y.min)) * (h - box.top - box.bottom),
  };
  const d = Array.from({ length: samples + 1 }, (_, i) => {
    const v = x.min + ((x.max - x.min) * i) / samples;
    return `${view.x(v).toFixed(1)} ${view.y(curve(v)).toFixed(1)}`;
  }).join('L');
  return (
    <div ref={ref} className="relative min-h-0 flex-1">
      {w > 0 && (
        <svg width={w} height={h} className="absolute inset-0 block font-mono" fontSize="15" role="img" aria-label={summary}>
          {y.ticks.map((t) => (
            <g key={t}>
              <path d={`M${box.left} ${view.y(t)}H${w - box.right}`} stroke="var(--color-rule)" />
              <text x={box.left - 8} y={view.y(t) + 5} textAnchor="end" fill="var(--color-ink)">
                {format(t, y.decimals)}
              </text>
            </g>
          ))}
          {x.ticks.map((t) => (
            <g key={t}>
              <path d={`M${view.x(t)} ${h - box.bottom}v5`} stroke="var(--color-ink)" />
              <text x={view.x(t)} y={h - box.bottom + 20} textAnchor="middle" fill="var(--color-ink)">
                {format(t, x.decimals)}
              </text>
            </g>
          ))}
          <path d={`M${box.left} ${box.top}V${h - box.bottom}H${w - box.right}`} fill="none" stroke="var(--color-ink)" />
          <text x={2} y={15} fill="var(--color-ink)">
            {y.label}
          </text>
          <text x={w - box.right} y={h - 3} textAnchor="end" fill="var(--color-ink)">
            {x.label}
          </text>
          <path d={`M${d}`} fill="none" stroke="var(--color-ink)" strokeWidth="2" />
          {children?.(view)}
        </svg>
      )}
    </div>
  );
}

export function Dot({ x, y, label, end = false }: { x: number; y: number; label?: string; end?: boolean }) {
  return (
    <g>
      <circle cx={x} cy={y} r="6" fill="var(--color-orange)" stroke="var(--color-paper)" strokeWidth="1.5" />
      {label && (
        <text x={x + (end ? -11 : 14)} y={end ? y - 9 : y + 4} textAnchor={end ? 'end' : 'start'} fill="var(--color-orange-text)" stroke="var(--color-paper)" strokeWidth="4" paintOrder="stroke">
          {label}
        </text>
      )}
    </g>
  );
}
