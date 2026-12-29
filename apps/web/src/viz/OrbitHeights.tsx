import { EARTH_RADIUS_KM } from '@lab/sim';
import { format } from '../components/numeric';
import { GLOBE_RADIUS, NORTH_LAND_PATH } from './globePaths';

/** Circular-orbit values, rounded. GPS and geostationary heights are above the equatorial or mean radius as usually quoted. */
const ORBITS = [
  { name: 'Low Earth orbit', altitude: 400, speed: '7.7 km/s', period: '92 min', at: -38 },
  { name: 'GPS', altitude: 20_200, speed: '3.9 km/s', period: '11 h 58 min', at: 28 },
  { name: 'Geostationary', altitude: 35_786, speed: '3.1 km/s', period: '23 h 56 min', at: 58 },
];
const R = 250; // px for the largest orbit
const scale = R / (EARTH_RADIUS_KM + 35_786);

export function OrbitHeights({ className = '' }: { className?: string }) {
  return (
    <figure className={className}>
      <svg viewBox="-266 -266 690 532" className="block w-full font-mono text-[13px]" role="img" aria-label="Low Earth orbit, GPS and geostationary orbits drawn to scale around Earth">
        <g stroke="var(--color-rule)" fill="none">
          <path d="M-262 0H262M0 -262V262" />
          {[-30_000, -20_000, -10_000, 10_000, 20_000, 30_000].map((km) => (
            <path key={km} d={`M${km * scale} -4v8M-4 ${km * scale}h8`} stroke="var(--color-ink-2)" />
          ))}
        </g>
        <g transform={`scale(${(EARTH_RADIUS_KM * scale) / GLOBE_RADIUS})`}>
          <circle r={GLOBE_RADIUS} fill="var(--color-paper-2)" />
          <path d={NORTH_LAND_PATH} fill="var(--color-ink-2)" />
          <circle r={GLOBE_RADIUS} fill="none" stroke="var(--color-ink)" vectorEffect="non-scaling-stroke" />
        </g>
        {ORBITS.map((o) => {
          const r = (EARTH_RADIUS_KM + o.altitude) * scale;
          const a = (o.at * Math.PI) / 180;
          const x = r * Math.cos(a);
          const y = -r * Math.sin(a);
          const lx = 268;
          const ly = { 'Low Earth orbit': 96, GPS: -20, Geostationary: -216 }[o.name]!;
          return (
            <g key={o.name}>
              <circle r={r} fill="none" stroke={o.name === 'GPS' ? 'var(--color-orange)' : 'var(--color-ink)'} strokeWidth={o.name === 'GPS' ? 2 : 1} />
              <path d={`M${x} ${y}L${lx - 26} ${ly - 4}H${lx - 6}`} fill="none" stroke="var(--color-ink-2)" />
              <rect x={x - 4} y={y - 4} width="8" height="8" fill="var(--color-ink)" />
              <text x={lx} y={ly} fill="var(--color-ink)">
                <tspan className="font-medium">{o.name}</tspan>
                <tspan x={lx} dy="19">{format(o.altitude)} km up</tspan>
                <tspan x={lx} dy="18">{o.speed}</tspan>
                <tspan x={lx} dy="18">{o.period}</tspan>
              </text>
            </g>
          );
        })}
      </svg>
      <figcaption className="mt-3 max-w-[62ch] text-[15px] text-ink-2">
        Distances to scale, seen from above the North Pole. Real orbits are tilted at different angles; here they are laid flat. Higher satellites move
        more slowly.
      </figcaption>
    </figure>
  );
}
