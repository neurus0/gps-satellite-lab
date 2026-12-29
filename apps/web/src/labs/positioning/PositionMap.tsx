import { MAP_KM, type Beacon, type Point } from '@lab/sim';
import type { PointerEvent } from 'react';
import { format } from '../../components/numeric';
import { INK, Tag, useSize } from '../../viz/plot';

interface Props {
  beacons: Beacon[];
  /** Circles the student drew. */
  drawn?: (number | null)[];
  /** Measured distances, drawn automatically. Free play only. */
  measured?: number[];
  marker?: Point | null;
  truth?: Point;
  best?: Point;
  onPlace?: (p: Point) => void;
  markerName?: string;
}

export const placeName = (p: Point) => `(${format(p.xKm, 1)}, ${format(p.yKm, 1)}) km`;

/** The 100 × 100 km map, seen from above. */
export function PositionMap({ beacons, drawn = [], measured = [], marker, truth, best, onPlace, markerName = 'Your position' }: Props) {
  const { ref, w, h } = useSize();
  const pad = { left: 262, right: 24, up: 14, down: 34 };
  const size = Math.max(0, Math.min(w - pad.left - pad.right, h - pad.up - pad.down));
  const k = size / MAP_KM;
  const x0 = pad.left + (w - pad.left - pad.right - size) / 2;
  const y0 = pad.up + (h - pad.up - pad.down - size) / 2 + size;
  const at = (p: Point) => [x0 + p.xKm * k, y0 - p.yKm * k] as const;
  const place = (e: PointerEvent<SVGRectElement>) => {
    // Measured from the box itself, so it is right at any page zoom.
    const box = e.currentTarget.getBoundingClientRect();
    const snap = (f: number) => Math.round(Math.min(1, Math.max(0, f)) * MAP_KM * 10) / 10;
    onPlace!({ xKm: snap((e.clientX - box.left) / box.width), yKm: snap(1 - (e.clientY - box.top) / box.height) });
  };
  const lines = Array.from({ length: 11 }, (_, i) => i * 10);
  const summary = `Map, 100 by 100 km. ${beacons.map((b) => `Beacon ${b.name} at ${b.xKm}, ${b.yKm}`).join('. ')}.${marker ? ` ${markerName} ${placeName(marker)}.` : ''}`;
  /** Keep labels inside the map. */
  const beside = (p: Point) => (p.xKm > 72 ? { dx: -11, end: true } : { dx: 11, end: false });

  return (
    <div ref={ref} className="relative min-h-0 flex-1 overflow-hidden">
      {size > 0 && (
        <svg width={w} height={h} className="absolute inset-0 block font-mono" fontSize={h > 560 ? 14 : 12} role="img" aria-label={summary}>
          <defs>
            <clipPath id="map-edge">
              <rect x={x0} y={y0 - size} width={size} height={size} />
            </clipPath>
          </defs>
          {lines.map((v) => (
            <g key={v} stroke={INK.line} strokeOpacity={v % 50 ? 0.55 : 1}>
              <path d={`M${x0 + v * k} ${y0}v${-size}M${x0} ${y0 - v * k}h${size}`} fill="none" />
              {v % 20 === 0 && (
                <g fill={INK.quiet} stroke="none">
                  <text x={x0 + v * k} y={y0 + 16} textAnchor="middle">
                    {v}
                  </text>
                  <text x={x0 - 7} y={y0 - v * k + 4} textAnchor="end">
                    {v}
                  </text>
                </g>
              )}
            </g>
          ))}
          <text x={x0 + size / 2} y={y0 + 30} textAnchor="middle" fill={INK.quiet}>
            x, km
          </text>
          <text x={x0 - 32} y={y0 - size / 2} textAnchor="middle" fill={INK.quiet} transform={`rotate(-90 ${x0 - 32} ${y0 - size / 2})`}>
            y, km
          </text>
          <g clipPath="url(#map-edge)" fill="none">
            {beacons.map((b, i) => {
              const [x, y] = at(b);
              return (
                <g key={b.name}>
                  {measured[i] !== undefined && <circle cx={x} cy={y} r={measured[i]! * k} stroke={INK.actual} strokeWidth="1.5" />}
                  {drawn[i] != null && <circle cx={x} cy={y} r={drawn[i]! * k} stroke={INK.input} strokeWidth="1.5" />}
                </g>
              );
            })}
          </g>
          {beacons.map((b) => {
            const [x, y] = at(b);
            return (
              <g key={b.name}>
                <path d={`M${x} ${y - 7}l7 12h-14z`} fill={INK.actual} stroke={INK.ground} />
                <Tag x={x + (b.xKm > 90 ? -10 : 10)} y={y - 5} end={b.xKm > 90}>
                  {b.name}
                </Tag>
              </g>
            );
          })}
          {best && <Spot at={at(best)} kind="best" label="Best estimate" {...beside(best)} dy={-12} />}
          {truth && <Spot at={at(truth)} kind="true" label="True position" {...beside(truth)} dy={20} />}
          {marker && <Spot at={at(marker)} kind="marker" label={markerName} {...beside(marker)} dy={4} />}
          {onPlace && (
            <rect
              data-testid="map" x={x0} y={y0 - size} width={size} height={size} fill="transparent" style={{ cursor: 'crosshair', touchAction: 'none' }}
              onPointerDown={(e) => {
                e.currentTarget.setPointerCapture(e.pointerId);
                place(e);
              }}
              onPointerMove={(e) => e.buttons === 1 && place(e)}
            />
          )}
        </svg>
      )}
    </div>
  );
}

function Spot({ at: [x, y], kind, label, dx, dy, end }: { at: readonly [number, number]; kind: 'marker' | 'true' | 'best'; label: string; dx: number; dy: number; end: boolean }) {
  const color = kind === 'marker' ? INK.input : kind === 'true' ? INK.target : INK.actual;
  return (
    <g>
      {kind === 'marker' && <path d={`M${x - 9} ${y}h18M${x} ${y - 9}v18`} stroke={color} strokeWidth="2" />}
      {kind === 'true' && <circle cx={x} cy={y} r="7" fill="none" stroke={color} strokeWidth="2" strokeDasharray="4 3" />}
      {kind === 'best' && <path d={`M${x} ${y - 6}l6 6l-6 6l-6 -6z`} fill="none" stroke={color} strokeWidth="2" />}
      <Tag x={x + dx} y={y + dy} color={color} end={end}>
        {label}
      </Tag>
    </g>
  );
}
