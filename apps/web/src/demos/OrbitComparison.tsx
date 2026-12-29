import { circularSpeed, EARTH_EQUATOR_KM as R, footprintAngle, GEO_RADIUS_KM, highestLatitude, LIGHT_KM_S, orbitalPeriod, tiltedPoint, visibleShare } from '@lab/sim';
import { useEffect, useState } from 'react';
import { format } from '../components/numeric';
import { Readout } from '../components/Panel';
import { SliderField } from '../components/SliderField';
import { duration } from '../labs/orbits/text';
import { Globe, INK, Plot, Tag, type View } from '../viz/plot';
import { prefersReducedMotion, usePlayer, useTime, type Player } from '../viz/player';
import { DemoFrame, Eq, type DetailMode } from './DemoFrame';
import { Dot, Graph } from './Graph';
import type { DemoProps } from './demo-library';

const GEO_KM = GEO_RADIUS_KM - R;
const KINDS = [
  { name: 'LEO', altitude: 550, tilt: 53 },
  { name: 'MEO', altitude: 20_200, tilt: 55 },
  { name: 'GEO', altitude: GEO_KM, tilt: 0 },
];

/** Usual names by height. */
function nameOf(altitude: number, tilt: number): string {
  if (altitude <= 2000) return 'Low Earth orbit';
  if (Math.abs(altitude - GEO_KM) <= 50) return tilt === 0 ? 'Geostationary' : 'Geosynchronous';
  return altitude < GEO_KM ? 'Medium Earth orbit' : 'High Earth orbit';
}
function useOf(altitude: number, tilt: number): string {
  if (altitude <= 2000) return 'Imaging, space stations, internet';
  if (Math.abs(altitude - GEO_KM) <= 50) return tilt === 0 ? 'TV and weather. Stays above one spot' : 'Matches Earth’s spin, but moves north and south';
  return altitude < GEO_KM ? 'Navigation, such as GPS' : 'Rarely used';
}

export default function OrbitComparison({ demo }: DemoProps) {
  const player = usePlayer();
  const [mode, setMode] = useState<DetailMode>('visual');
  const [altitude, setAltitude] = useState(550);
  const [tilt, setTilt] = useState(53);
  const [all, setAll] = useState(false);
  const [coverage, setCoverage] = useState(true);
  const radius = R + altitude;
  const extent = (all ? Math.max(GEO_RADIUS_KM, radius) : radius) * 1.04;
  const rise = (r: number, i: number) => r * Math.sin((highestLatitude(i) * Math.PI) / 180);
  const height = Math.max(R, rise(radius, tilt), ...(all ? KINDS.map((k) => rise(R + k.altitude, k.tilt)) : [])) * 1.04;
  const period = orbitalPeriod(radius);
  const lat = highestLatitude(tilt);

  // A steady real pace when comparing all three; otherwise about 12 s a lap.
  const rate = all ? 1500 : period / 12;
  useEffect(() => {
    player.rate = rate;
  }, [player, rate]);
  useEffect(() => {
    if (!prefersReducedMotion()) player.play();
  }, [player]);

  return (
    <DemoFrame
      demo={demo} player={player} mode={mode} setMode={setMode} onReset={player.restart}
      toggles={[
        { name: 'Compare LEO, MEO, GEO', on: all, set: setAll },
        { name: 'Coverage', on: coverage, set: setCoverage },
      ]}
      assumptions="To scale, from the side. Earth’s spin isn’t drawn."
      plot={
        <Plot
          font={18} bounds={{ left: extent, right: extent, up: height, down: height }} pad={{ up: 66, down: 36, left: 40, right: 40 }}
          summary={`${nameOf(altitude, tilt)} at ${format(altitude)} km, tilted ${format(tilt)}°. It passes over places up to ${format(lat)}° from the equator.`}
          live={(view) => <Moving view={view} radius={radius} tilt={tilt} all={all} coverage={coverage} player={player} />}
        >
          {(view) => {
            const earth = R * view.scale;
            const band = earth * Math.sin((lat * Math.PI) / 180);
            return (
              <>
                {all && KINDS.map((k) => <Ring key={k.name} view={view} radius={R + k.altitude} tilt={k.tilt} back color={INK.quiet} />)}
                <Ring view={view} radius={radius} tilt={tilt} back color={INK.input} />
                <Globe cx={view.cx} cy={view.cy} radius={earth} />
                {coverage && lat > 0 && earth > 60 && (
                  <>
                    <clipPath id="earth">
                      <circle cx={view.cx} cy={view.cy} r={earth} />
                    </clipPath>
                    <rect clipPath="url(#earth)" x={view.cx - earth} y={view.cy - band} width={2 * earth} height={2 * band} fill={INK.target} fillOpacity="0.25" stroke={INK.target} strokeDasharray="7 5" />
                  </>
                )}
                {all && KINDS.map((k) => <Ring key={k.name} view={view} radius={R + k.altitude} tilt={k.tilt} color={INK.quiet} />)}
                <Ring view={view} radius={radius} tilt={tilt} color={INK.input} />
                {all &&
                  KINDS.map((k, i) => {
                    const x = view.cx + (R + k.altitude) * view.scale;
                    return (
                      <Tag key={k.name} x={x - 6} y={view.cy + [40, 34, 28][i]!} end>
                        {k.name}
                      </Tag>
                    );
                  })}
                <text x={18} y={30} fill={INK.input} fontSize="22">
                  {nameOf(altitude, tilt)}
                </text>
                <text x={18} y={55} fill={INK.actual} className="font-sans">
                  {useOf(altitude, tilt)}
                </text>
              </>
            );
          }}
        </Plot>
      }
      controls={
        <>
          <div className="flex gap-1.5" role="group" aria-label="Examples">
            {KINDS.map((k) => (
              <button
                key={k.name}
                type="button"
                aria-pressed={altitude === k.altitude && tilt === k.tilt}
                onClick={() => {
                  setAltitude(k.altitude);
                  setTilt(k.tilt);
                }}
                className="h-9 flex-1 rounded-control border border-ink bg-paper text-[16px] hover:bg-paper-2 aria-pressed:bg-ink aria-pressed:text-paper"
              >
                {k.name}
              </button>
            ))}
          </div>
          <SliderField label="Altitude" unit="km" min={200} max={36_000} step={1} decimals={0} minor={5000} marks={[200, 20_000, 36_000]} value={altitude} onChange={setAltitude} />
          <SliderField label="Tilt (inclination)" unit="°" min={0} max={98} step={1} decimals={0} minor={15} marks={[0, 30, 60, 90]} value={tilt} onChange={setTilt} />
        </>
      }
      readouts={
        <>
          <Readout label="Speed" value={format(circularSpeed(radius), 2)} unit="km/s" />
          <Readout label="One lap" value={duration(period)} />
          <Readout label="Sees of Earth" value={format(100 * visibleShare(altitude), 1)} unit="%" />
          <Readout label="Signal down" value={format((altitude / LIGHT_KM_S) * 1000, 1)} unit="ms" />
        </>
      }
      equations={
        <>
          <Eq value={`${format((footprintAngle(altitude) * 180) / Math.PI, 1)}°`}>λ = cos⁻¹(R/r)</Eq>
          <Eq value={`${format(100 * visibleShare(altitude), 1)}%`}>share = (1 − cos λ)/2</Eq>
          <p>
            r = R + altitude, with R = 6378 km at the equator. Tilt sets how far north and south it goes, here {format(lat)}°, but not its speed.
          </p>
        </>
      }
      graph={
        <Graph
          summary="Orbital speed falls as altitude rises."
          x={{ label: 'Altitude (thousand km)', min: 0, max: 36, ticks: [0, 10, 20, 30] }}
          y={{ label: 'Speed (km/s)', min: 0, max: 8, ticks: [0, 2, 4, 6, 8] }}
          curve={(k) => circularSpeed(R + k * 1000)}
        >
          {(v) => <Dot x={v.x(altitude / 1000)} y={v.y(circularSpeed(radius))} label={`${format(circularSpeed(radius), 1)} km/s`} end={altitude > 25_000} />}
        </Graph>
      }
    />
  );
}

/** Half of a tilted circular orbit: the far side (dashed) or the near side. */
function Ring({ view, radius, tilt, back = false, color }: { view: View; radius: number; tilt: number; back?: boolean; color: string }) {
  const points = Array.from({ length: 61 }, (_, i) => {
    const [x, y] = tiltedPoint((back ? 0 : Math.PI) + (Math.PI * i) / 60, tilt);
    return `${(view.cx + x * radius * view.scale).toFixed(1)} ${(view.cy - y * radius * view.scale).toFixed(1)}`;
  });
  return <path d={`M${points.join('L')}`} fill="none" stroke={color} strokeWidth="2" strokeDasharray={back ? '4 5' : undefined} strokeOpacity={back ? 0.7 : 1} />;
}

function Moving({ view, radius, tilt, all, coverage, player }: { view: View; radius: number; tilt: number; all: boolean; coverage: boolean; player: Player }) {
  const timeS = useTime(player);
  const others = all ? KINDS.map((k) => ({ radius: R + k.altitude, tilt: k.tilt })) : [];
  const phase = (r: number) => Math.PI * 1.25 + (2 * Math.PI * timeS) / orbitalPeriod(r);
  const place = (r: number, i: number) => {
    const [x, y, z] = tiltedPoint(phase(r), i);
    const hidden = z < 0 && Math.hypot(x, y) * r < R;
    return { x: view.cx + x * r * view.scale, y: view.cy - y * r * view.scale, hidden, unit: [x, y, z] as const };
  };
  const main = place(radius, tilt);
  return (
    <>
      {coverage && <path d={footprint(view, main.unit, footprintAngle(radius - R))} fill={INK.input} fillOpacity="0.4" stroke={INK.input} strokeWidth="1.5" />}
      {others.map((o, i) => {
        const p = place(o.radius, o.tilt);
        return p.hidden ? null : <rect key={i} x={p.x - 4} y={p.y - 4} width="8" height="8" fill={INK.actual} />;
      })}
      {!main.hidden && <rect x={main.x - 6} y={main.y - 6} width="12" height="12" fill={INK.input} stroke={INK.ground} strokeWidth="1.5" />}
    </>
  );
}

/** The part of Earth that can see the satellite, as it appears from the side. Points on the far side slide to Earth's edge. */
function footprint(view: View, [x, y, z]: readonly [number, number, number], angle: number): string {
  if (z < -Math.sin(angle)) return ''; // entirely on the far side
  // Two directions at right angles to the line from Earth's centre to the satellite.
  const helper: [number, number, number] = Math.abs(y) < 0.9 ? [0, 1, 0] : [1, 0, 0];
  const cross = (a: readonly number[], b: readonly number[]) => [a[1]! * b[2]! - a[2]! * b[1]!, a[2]! * b[0]! - a[0]! * b[2]!, a[0]! * b[1]! - a[1]! * b[0]!];
  const c = [x, y, z];
  const raw = cross(c, helper);
  const size = Math.hypot(...raw);
  const u = raw.map((v) => v / size);
  const w = cross(c, u);
  const earth = R * view.scale;
  const points = Array.from({ length: 121 }, (_, i) => {
    const t = (i / 120) * 2 * Math.PI;
    const p = c.map((v, k) => v * Math.cos(angle) + (u[k]! * Math.cos(t) + w[k]! * Math.sin(t)) * Math.sin(angle));
    const push = p[2]! < 0 ? 1 / Math.hypot(p[0]!, p[1]!) : 1;
    return `${(view.cx + p[0]! * push * earth).toFixed(1)} ${(view.cy - p[1]! * push * earth).toFixed(1)}`;
  });
  return `M${points.join('L')}z`;
}
