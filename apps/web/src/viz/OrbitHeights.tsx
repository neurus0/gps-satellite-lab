import { EARTH_RADIUS_KM } from '@lab/sim';
import { format } from '../components/numeric';
import { GLOBE_RADIUS, NORTH_LAND_PATH } from './globePaths';

/** Circular-orbit values, rounded. GPS and geostationary heights are above the equatorial or mean radius as usually quoted. */
const ORBITS = [
  { name: 'Geostationary', altitude: 35_786, speed: '3.1 km/s', period: '23 h 56 min', minutes: 1436, at: 58, y: -216, fill: 'var(--color-paper-2)', ink: 'var(--color-ink)' },
  { name: 'GPS', altitude: 20_200, speed: '3.9 km/s', period: '11 h 58 min', minutes: 718, at: 22, y: -30, fill: 'var(--color-orange)', ink: 'var(--color-ink)' },
  { name: 'Low Earth orbit', altitude: 400, speed: '7.7 km/s', period: '92 min', minutes: 92, at: -44, y: 120, fill: 'var(--color-graphite)', ink: 'var(--color-amber)' },
];
const R = 250; // px for the largest orbit
const scale = R / (EARTH_RADIUS_KM + 35_786);
const FASTER = 1200;

/** Poster of the three orbits this workshop uses. The satellites move at their true relative speeds. */
export function OrbitHeights({ className = '' }: { className?: string }) {
  return (
    <figure className={className}>
      <svg viewBox="-266 -266 690 532" className="block w-full font-mono text-[13px]" role="img" aria-label="Low Earth orbit, GPS and geostationary orbits drawn to scale around Earth">
        {ORBITS.map((o) => (
          <circle key={o.name} r={(EARTH_RADIUS_KM + o.altitude) * scale + (o.minutes < 100 ? 8 : 0)} fill={o.fill} />
        ))}
        <g transform={`scale(${(EARTH_RADIUS_KM * scale) / GLOBE_RADIUS})`}>
          <circle r={GLOBE_RADIUS} fill="#2F6F73" />
          <path d={NORTH_LAND_PATH} fill="#EBCB8B" />
        </g>
        {ORBITS.map((o) => {
          const r = (EARTH_RADIUS_KM + o.altitude) * scale;
          const a = (o.at * Math.PI) / 180;
          const lx = 268;
          return (
            <g key={o.name}>
              <circle r={r} fill="none" stroke={o.ink} strokeWidth="1.5" />
              <path d={`M${r * Math.cos(a)} ${-r * Math.sin(a)}L${lx - 26} ${o.y - 4}H${lx - 6}`} fill="none" stroke="var(--color-ink)" />
              <circle cx={r * Math.cos(a)} cy={-r * Math.sin(a)} r="2.5" fill="var(--color-ink)" />
              {/* Anticlockwise from above the North Pole, as real satellites on these orbits move. */}
              <g className="lap" style={{ animationDuration: `${(o.minutes * 60) / FASTER}s` }}>
                <circle r={r} fill="none" stroke="none" />
                <rect x={r - 5.5} y="-5.5" width="11" height="11" fill="var(--color-ink)" stroke="var(--color-graphite)" strokeWidth="2" />
              </g>
              <text x={lx} y={o.y} fill="var(--color-ink)">
                <tspan className="font-medium" fill="var(--color-amber)">{o.name}</tspan>
                <tspan x={lx} dy="19">{format(o.altitude)} km up</tspan>
                <tspan x={lx} dy="18">{o.speed}</tspan>
                <tspan x={lx} dy="18">{o.period}</tspan>
              </text>
            </g>
          );
        })}
      </svg>
      <figcaption className="mt-3 max-w-[62ch] text-[15px] text-ink-2">
        Distances and speeds to scale, seen from above the North Pole and shown {format(FASTER)}× faster. Real orbits are tilted at different angles; here they are
        laid flat. Satellites not to scale.
      </figcaption>
    </figure>
  );
}
