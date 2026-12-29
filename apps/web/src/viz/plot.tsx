import { EARTH_RADIUS_KM, type PathPoint, type State } from '@lab/sim';
import { memo, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { format } from '../components/numeric';
import { GLOBE_RADIUS, GRATICULE_PATH, LAND_PATH, NORTH_LAND_PATH } from './globePaths';

/** Meanings, not decoration. See "Visualizations" in docs/design.md. */
export const INK = {
  line: 'var(--color-graphite-line)',
  actual: 'var(--color-instrument-text)',
  quiet: 'var(--color-instrument-2)',
  input: 'var(--color-orange-light)',
  target: 'var(--color-olive-light)',
  warning: 'var(--color-amber)',
  ground: 'var(--color-graphite)',
};

/** Screen position of points given in km from Earth's centre. */
export interface View {
  w: number;
  h: number;
  cx: number;
  cy: number;
  /** Pixels per km. */
  scale: number;
  font: number;
  at: (p: { xKm: number; yKm: number }) => [number, number];
}

interface PlotProps {
  /** Distances from Earth's centre that must fit, in screen directions, km. */
  bounds: { left: number; right: number; up: number; down: number };
  /** Space kept for labels, px. */
  pad?: { left?: number; right?: number; up?: number; down?: number };
  /** Where the release point sits. 'right' suits long flat orbits and turns the motion anticlockwise. */
  start?: 'top' | 'right';
  font?: number;
  summary: string;
  /** Drawn once per change. */
  children: (view: View) => ReactNode;
  /** Drawn every frame, on its own layer, so Earth isn't repainted each time. */
  live?: (view: View) => ReactNode;
}

export function useSize() {
  const ref = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ w: 0, h: 0 });
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const read = () => setSize({ w: el.clientWidth, h: el.clientHeight });
    read();
    const observer = new ResizeObserver(read);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  return { ref, ...size };
}

export function Plot({ bounds, pad = {}, start = 'top', font, summary, children, live }: PlotProps) {
  const { ref, w, h } = useSize();
  const size = font ?? (h > 560 ? 14 : 12);
  const { left = 16, right = 16, up = 16, down = 16 } = pad;
  const width = w - left - right;
  const height = h - up - down;
  const scale = Math.min(width / (bounds.left + bounds.right), height / (bounds.up + bounds.down));
  const cx = left + (width - (bounds.left + bounds.right) * scale) / 2 + bounds.left * scale;
  const cy = up + (height - (bounds.up + bounds.down) * scale) / 2 + bounds.up * scale;
  const at: View['at'] = ({ xKm, yKm }) => (start === 'top' ? [cx + xKm * scale, cy - yKm * scale] : [cx + yKm * scale, cy - xKm * scale]);
  const view: View = { w, h, cx, cy, scale, font: size, at };
  const layer = 'absolute inset-0 block font-mono';
  return (
    <div ref={ref} className="relative min-h-0 flex-1 overflow-hidden">
      {scale > 0 && (
        <>
          <svg width={w} height={h} className={layer} fontSize={size} role="img" aria-label={summary}>
            {children(view)}
          </svg>
          {live && (
            <svg width={w} height={h} className={`${layer} pointer-events-none will-change-transform`} fontSize={size} aria-hidden="true">
              {live(view)}
            </svg>
          )}
        </>
      )}
    </div>
  );
}

export const Globe = memo(function Globe({ cx, cy, radius, from = 'side' }: { cx: number; cy: number; radius: number; from?: 'side' | 'north' }) {
  return (
    <g transform={`translate(${cx} ${cy}) scale(${radius / GLOBE_RADIUS})`}>
      <circle r={GLOBE_RADIUS} fill="#3B4540" />
      <path d={from === 'side' ? LAND_PATH : NORTH_LAND_PATH} fill="#A29B84" />
      {from === 'side' && <path d={GRATICULE_PATH} fill="none" stroke="#E8E3D5" strokeOpacity="0.16" vectorEffect="non-scaling-stroke" />}
      <circle r={GLOBE_RADIUS} fill="none" stroke={INK.actual} vectorEffect="non-scaling-stroke" />
    </g>
  );
});

/** Text with a dark outline, so it stays readable over lines. */
export function Tag({ x, y, color = INK.actual, end = false, children }: { x: number; y: number; color?: string; end?: boolean; children: ReactNode }) {
  return (
    <text x={x} y={y} textAnchor={end ? 'end' : 'start'} fill={color} stroke={INK.ground} strokeWidth="4" strokeLinejoin="round" paintOrder="stroke">
      {children}
    </text>
  );
}

export function Arrow({ x, y, dx, dy, color, width = 2 }: { x: number; y: number; dx: number; dy: number; color: string; width?: number }) {
  const length = Math.hypot(dx, dy);
  if (length < 10) return null;
  const turn = (Math.atan2(dy, dx) * 180) / Math.PI;
  return (
    <g transform={`translate(${x} ${y}) rotate(${turn})`} stroke={color} fill={color}>
      <line x2={length - 7} strokeWidth={width} />
      <path d={`M${length} 0l-9 -4.5v9z`} stroke="none" />
    </g>
  );
}

/** Label in the right-hand column, joined to its ring by a level line. */
export function SideLabel({ from: [x, y], x: labelX, color, children }: { from: readonly [number, number]; x: number; color: string; children: ReactNode }) {
  return (
    <g>
      <path d={`M${x} ${y}H${labelX - 6}`} stroke={color} />
      <text x={labelX} y={y + 4} fill={color}>
        {children}
      </text>
    </g>
  );
}

/** Circles of equal altitude with a spacing that suits the view. */
export const ringStep = (reachKm: number) => [1000, 2000, 4000, 10_000, 20_000, 40_000].find((s) => reachKm / s <= 3.2) ?? 100_000;

export function AltitudeRings({ view, reachKm, labelX }: { view: View; reachKm: number; labelX: number }) {
  const step = ringStep(reachKm);
  const { cx, cy, scale } = view;
  const all = Array.from({ length: Math.floor(reachKm / step) }, (_, i) => (i + 1) * step);
  return (
    <g>
      {all.map((a, i) => {
        const r = (EARTH_RADIUS_KM + a) * scale;
        const angle = ((108 + i * 9) * Math.PI) / 180;
        return (
          <g key={a}>
            <circle cx={cx} cy={cy} r={r} fill="none" stroke={INK.line} />
            <SideLabel from={[cx + r * Math.sin(angle), cy - r * Math.cos(angle)]} x={labelX} color={INK.quiet}>
              {format(a)} km
            </SideLabel>
          </g>
        );
      })}
    </g>
  );
}

export function PathLine({ view, points, color, dashed = false, width = 2, opacity }: { view: View; points: { xKm: number; yKm: number }[]; color: string; dashed?: boolean; width?: number; opacity?: number }) {
  const d = points.map((p) => view.at(p).map((v) => v.toFixed(1)).join(' ')).join('L');
  return <path d={`M${d}`} fill="none" stroke={color} strokeWidth={width} strokeLinejoin="round" strokeOpacity={opacity} strokeDasharray={dashed ? '7 5' : undefined} />;
}

/** The part of a path already flown. */
export const flown = (path: PathPoint[], sweep: number, state: State) => [...path.filter((p) => p.sweep < sweep), state];

/** Satellite with its velocity and gravity arrows. The two arrows use different scales. */
export function Satellite({ view, state, arrows = true, labels }: { view: View; state: State; arrows?: boolean; labels?: { speed?: string; gravity?: string } }) {
  const [x, y] = view.at(state);
  const [ox, oy] = view.at({ xKm: 0, yKm: 0 });
  const [vx, vy] = view.at({ xKm: state.vxKmS, yKm: state.vyKmS });
  const k = 11 / view.scale; // 11 px per km/s
  const dx = (vx - ox) * k;
  const dy = (vy - oy) * k;
  const down = Math.hypot(ox - x, oy - y);
  const pull = 39 * (EARTH_RADIUS_KM / state.radiusKm) ** 2;
  const gx = ((ox - x) / down) * pull;
  const gy = ((oy - y) / down) * pull;
  return (
    <g>
      {arrows && (
        <>
          <Arrow x={x} y={y} dx={gx} dy={gy} color={INK.actual} />
          <Arrow x={x} y={y} dx={dx} dy={dy} color={INK.input} width={2.5} />
        </>
      )}
      {labels?.gravity && (
        <Tag x={x + gx - 8} y={y + gy - 8} end>
          {labels.gravity}
        </Tag>
      )}
      {labels?.speed && (
        <Tag x={x + dx + 8} y={y + dy + 4} color={INK.input}>
          {labels.speed}
        </Tag>
      )}
      <rect x={x - 5} y={y - 5} width="10" height="10" fill={INK.input} stroke={INK.ground} strokeWidth="1.5" />
    </g>
  );
}
