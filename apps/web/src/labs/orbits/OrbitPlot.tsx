import { EARTH_RADIUS_KM, SAFE_PERIGEE_KM, sweepOf, stateAt, type FlightEnd, type Orbit, type PathPoint } from '@lab/sim';
import { format } from '../../components/numeric';
import { AltitudeRings, flown, Globe, INK, PathLine, Plot, Satellite, SideLabel, Tag, type View } from '../../viz/plot';
import { useTime, type Player } from '../../viz/player';

export interface Flight {
  orbit: Orbit;
  end: FlightEnd;
  path: PathPoint[];
}

interface Props {
  orbit: Orbit;
  targets: { from: number; to: number; label: string; at: number }[];
  reachKm: number;
  /** Shown only in Free play. */
  predicted?: PathPoint[];
  flight: Flight | null;
  /** The first lap is over, so the whole path and its markers can be shown. */
  done: boolean;
  player: Player;
}

export function OrbitPlot({ orbit, targets, reachKm, predicted, flight, done, player }: Props) {
  const { altitudeKm, speedKmS, angleDeg } = orbit.release;
  const extent = EARTH_RADIUS_KM + reachKm;
  const summary = flight
    ? `Flight path around Earth, drawn to scale. Lowest point ${format(orbit.perigeeKm)} km${orbit.apogeeKm === null ? ', no highest point' : `, highest ${format(orbit.apogeeKm)} km`}.`
    : `Satellite ${format(altitudeKm)} km above Earth, about to be released at ${format(speedKmS, 2)} km/s, ${format(angleDeg, 1)}° from horizontal.`;

  return (
    <Plot
      bounds={{ left: extent, right: extent, up: extent, down: extent }}
      pad={{ left: 210, right: 150 }}
      summary={summary}
      live={(view) => (flight ? <Flying view={view} flight={flight} done={done} player={player} /> : <Waiting view={view} orbit={orbit} />)}
    >
      {(view) => {
        const { cx, cy, scale } = view;
        const ring = (a: number) => (EARTH_RADIUS_KM + a) * scale;
        const labelX = cx + ring(reachKm) + 26;
        return (
          <>
            <AltitudeRings view={view} reachKm={reachKm} labelX={labelX} />
            <Globe cx={cx} cy={cy} radius={EARTH_RADIUS_KM * scale} />
            <circle cx={cx} cy={cy} r={ring(SAFE_PERIGEE_KM)} fill="none" stroke={INK.warning} strokeDasharray="1.5 3.5" strokeWidth="1.5" />
            {targets.map((t) => {
              const a = (t.at * Math.PI) / 180;
              return (
                <g key={t.label}>
                  {t.to > t.from && <circle cx={cx} cy={cy} r={ring((t.from + t.to) / 2)} fill="none" stroke={INK.target} strokeOpacity="0.22" strokeWidth={(t.to - t.from) * scale} />}
                  {[...new Set([t.from, t.to])].map((k) => (
                    <circle key={k} cx={cx} cy={cy} r={ring(k)} fill="none" stroke={INK.target} strokeWidth="1.5" strokeDasharray="7 5" />
                  ))}
                  <SideLabel from={[cx + ring(t.to) * Math.sin(a), cy - ring(t.to) * Math.cos(a)]} x={labelX} color={INK.target}>
                    {t.label}
                  </SideLabel>
                </g>
              );
            })}
            {predicted && <PathLine view={view} points={predicted} color={INK.input} dashed />}
            {flight && done && (
              <>
                <PathLine view={view} points={flight.path} color={INK.actual} />
                <Extremes view={view} orbit={flight.orbit} />
              </>
            )}
          </>
        );
      }}
    </Plot>
  );
}

function Waiting({ view, orbit }: { view: View; orbit: Orbit }) {
  const state = stateAt(orbit, 0);
  const [x, y] = view.at(state);
  return (
    <>
      <Satellite view={view} state={state} labels={{ speed: `${format(orbit.release.speedKmS, 2)} km/s`, gravity: 'Gravity' }} />
      <Tag x={x - 12} y={y - 6} color={INK.input} end>
        {format(orbit.release.altitudeKm)} km up
      </Tag>
    </>
  );
}

function Flying({ view, flight, done, player }: { view: View; flight: Flight; done: boolean; player: Player }) {
  const timeS = useTime(player);
  const state = stateAt(flight.orbit, timeS);
  return (
    <>
      {!done && <PathLine view={view} points={flown(flight.path, sweepOf(state), state)} color={INK.actual} />}
      <Satellite view={view} state={state} />
    </>
  );
}

/** Dots at the lowest and highest points of a closed orbit. */
function Extremes({ view, orbit }: { view: View; orbit: Orbit }) {
  if (orbit.apogeeKm === null || orbit.perigeeKm < 0) return null;
  const round = orbit.eccentricity < 0.01; // no meaningful high or low point
  if (round) return null;
  return (
    <>
      {[
        { name: 'Perigee', altitude: orbit.perigeeKm, sweep: -orbit.startAnomaly },
        { name: 'Apogee', altitude: orbit.apogeeKm, sweep: Math.PI - orbit.startAnomaly },
      ].map((p) => {
        const r = EARTH_RADIUS_KM + p.altitude;
        const [x, y] = view.at({ xKm: r * Math.sin(p.sweep), yKm: r * Math.cos(p.sweep) });
        const above = y < view.cy;
        return (
          <g key={p.name}>
            <circle cx={x} cy={y} r="4" fill={INK.actual} />
            <Tag x={x + 10} y={y + (above ? -10 : 18) * (y > view.h - 24 || y < 24 ? -1 : 1)}>
              {p.name} {format(p.altitude)} km
            </Tag>
          </g>
        );
      })}
    </>
  );
}
