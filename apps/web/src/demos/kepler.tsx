import { EARTH_RADIUS_KM as R, MU_EARTH, orbitalPeriod, orbitFromShape, pathOf, SAFE_PERIGEE_KM, speedOnOrbit, stateAt, sweepOf, areaSwept, type Orbit, type PathPoint } from '@lab/sim';
import { useEffect, useMemo, useState } from 'react';
import { Choice } from '../components/Choice';
import { format } from '../components/numeric';
import { Readout } from '../components/Panel';
import { SliderField } from '../components/SliderField';
import { duration } from '../labs/orbits/text';
import { Globe, INK, PathLine, Plot, Satellite, Tag, type View } from '../viz/plot';
import { prefersReducedMotion, usePlayer, useTime, type Player } from '../viz/player';
import { DemoFrame, Eq, type DetailMode } from './DemoFrame';
import { Dot, Graph, type GraphView } from './Graph';
import type { DemoProps } from './demo-library';

const loop = (orbit: Orbit) => pathOf(orbit, { kind: 'lap', timeS: orbit.periodS!, anomaly: orbit.startAnomaly + 2 * Math.PI }, 360);
/** Screen bounds for an orbit whose perigee is on the right. */
const boundsOf = (a: number, e: number) => {
  const half = a * Math.sqrt(1 - e * e);
  return { left: a * (1 + e), right: a * (1 - e), up: half, down: half };
};
const km = (v: number) => `${format(v)} km`;

/** Start moving when the demo opens, unless the presenter's computer asks for less motion. */
function useAutoplay(player: Player, rate: number) {
  useEffect(() => {
    player.rate = rate;
  }, [player, rate]);
  useEffect(() => {
    if (!prefersReducedMotion()) player.play();
  }, [player]);
}

/* ---------------------------------------------------------------- D02 */

export function KeplerFirst({ demo }: DemoProps) {
  const player = usePlayer();
  const [mode, setMode] = useState<DetailMode>('visual');
  const [a, setA] = useState(16_000);
  const [wanted, setE] = useState(0.5);
  const [foci, setFoci] = useState(true);
  const [strings, setStrings] = useState(false);
  const [labels, setLabels] = useState(true);
  // The orbit must clear the atmosphere, so small orbits can't be very stretched.
  const most = Math.floor(100 * Math.min(0.8, 1 - (R + SAFE_PERIGEE_KM) / a)) / 100;
  const e = Math.min(wanted, most);
  const orbit = useMemo(() => orbitFromShape(a, e), [a, e]);
  const path = useMemo(() => loop(orbit), [orbit]);
  useAutoplay(player, orbit.periodS! / 12);

  return (
    <DemoFrame
      demo={demo} player={player} mode={mode} setMode={setMode} onReset={player.restart}
      toggles={[
        { name: 'Foci', on: foci, set: setFoci },
        { name: 'Distances to foci', on: strings, set: setStrings },
        { name: 'Labels', on: labels, set: setLabels },
      ]}
      assumptions="To scale, from above the North Pole."
      plot={
        <Plot
          start="right" font={18} bounds={boundsOf(a, e)} pad={{ left: 60, right: 60, up: 44, down: 44 }}
          summary={`Elliptical orbit with Earth at one focus. Eccentricity ${format(e, 2)}.`}
          live={(view) => <OnEllipse view={view} orbit={orbit} player={player} strings={strings} />}
        >
          {(view) => {
            const { cx, cy, scale } = view;
            const centre = cx - a * e * scale;
            const empty = cx - 2 * a * e * scale;
            const [apogee, perigee] = [cx - a * (1 + e) * scale, cx + a * (1 - e) * scale];
            return (
              <>
                <path d={`M${apogee} ${cy}H${perigee}`} stroke={INK.line} strokeWidth="1.5" />
                <Globe cx={cx} cy={cy} radius={R * scale} from="north" />
                <PathLine view={view} points={path} color={INK.actual} />
                {labels && (
                  <>
                    <Tag x={perigee - 10} y={cy + 24} end>Perigee</Tag>
                    <Tag x={apogee + 10} y={cy + 24}>Apogee</Tag>
                  </>
                )}
                {foci && e > 0.01 && (
                  <>
                    <Cross x={empty} y={cy} />
                    <Cross x={cx} y={cy} />
                    <path d={`M${centre} ${cy - 7}v14`} stroke={INK.quiet} strokeWidth="2" />
                    {labels && (
                      <>
                        <Tag x={empty - 36} y={cy - 16} color={INK.target}>Empty focus</Tag>
                        <Tag x={cx - 60} y={cy - R * scale - 10} color={INK.target}>Earth at a focus</Tag>
                        {(cx - empty) > 260 && <Tag x={centre - 28} y={cy + 26} color={INK.quiet}>Centre</Tag>}
                      </>
                    )}
                  </>
                )}
              </>
            );
          }}
        </Plot>
      }
      controls={
        <>
          <SliderField label="Eccentricity" unit="" min={0} max={0.8} step={0.01} decimals={2} minor={0.1} markDecimals={1} marks={[0, 0.2, 0.4, 0.6, 0.8]} value={e} onChange={setE}
            note={e === most && most < 0.8 ? 'Any more stretched and it would dip into the air.' : undefined} />
          <SliderField label="Semi-major axis, a" unit="km" min={8000} max={40_000} step={500} decimals={0} minor={4000} marks={[8000, 24_000, 40_000]} value={a} onChange={setA} />
        </>
      }
      readouts={
        <>
          <Readout label="Lowest" value={format(orbit.perigeeKm)} unit="km" />
          <Readout label="Highest" value={format(orbit.apogeeKm!)} unit="km" />
          {mode === 'engineering' && <Distances orbit={orbit} player={player} />}
        </>
      }
      equations={
        <>
          <Eq>r = a(1 − e²) / (1 + e cos ν)</Eq>
          <Eq value={km(a * e)}>centre to focus = a × e</Eq>
          <Eq value={km(2 * a)}>
            r<sub>1</sub> + r<sub>2</sub> = 2a
          </Eq>
          <p>
            r<sub>1</sub> runs to Earth, r<sub>2</sub> to the empty focus. Their sum never changes. e = 0 gives a circle.
          </p>
        </>
      }
    />
  );
}

const Cross = ({ x, y }: { x: number; y: number }) => <path d={`M${x - 8} ${y}h16M${x} ${y - 8}v16`} stroke={INK.target} strokeWidth="2.5" />;

const emptyFocus = (o: Orbit) => ({ xKm: 0, yKm: -2 * o.semiMajorKm! * o.eccentricity });

function OnEllipse({ view, orbit, player, strings }: { view: View; orbit: Orbit; player: Player; strings: boolean }) {
  const state = stateAt(orbit, useTime(player));
  const [x, y] = view.at(state);
  const [fx, fy] = view.at(emptyFocus(orbit));
  return (
    <>
      {strings && <path d={`M${view.cx} ${view.cy}L${x} ${y}L${fx} ${fy}`} fill="none" stroke={INK.target} strokeWidth="2" />}
      <Satellite view={view} state={state} arrows={false} />
    </>
  );
}

function Distances({ orbit, player }: { orbit: Orbit; player: Player }) {
  const s = stateAt(orbit, useTime(player));
  const f = emptyFocus(orbit);
  return (
    <>
      <Readout symbol label="r₁ now" value={format(s.radiusKm)} unit="km" />
      <Readout symbol label="r₂ now" value={format(Math.hypot(s.xKm - f.xKm, s.yKm - f.yKm))} unit="km" />
    </>
  );
}

/* ---------------------------------------------------------------- D03 */

const A3 = 20_000;

export function KeplerSecond({ demo }: DemoProps) {
  const player = usePlayer();
  const [mode, setMode] = useState<DetailMode>('visual');
  const [e, setE] = useState(0.6);
  const [slices, setSlices] = useState(8);
  const [areas, setAreas] = useState(true);
  const [arrows, setArrows] = useState(true);
  const orbit = useMemo(() => orbitFromShape(A3, e), [e]);
  const path = useMemo(() => loop(orbit), [orbit]);
  const sliceS = orbit.periodS! / slices;
  const wedges = useMemo(() => Array.from({ length: slices }, (_, k) => wedge(orbit, path, k * sliceS, (k + 1) * sliceS)), [orbit, path, slices, sliceS]);
  useAutoplay(player, orbit.periodS! / 12);
  const fastest = speedOnOrbit(A3 * (1 - e), A3);
  const hours = orbit.periodS! / 3600;

  return (
    <DemoFrame
      demo={demo} player={player} mode={mode} setMode={setMode} onReset={player.restart}
      toggles={[
        { name: 'Areas', on: areas, set: setAreas },
        { name: 'Speed arrow', on: arrows, set: setArrows },
      ]}
      assumptions="To scale, from above the North Pole."
      plot={
        <Plot
          start="right" font={18} bounds={boundsOf(A3, e)} pad={{ left: 60, right: 70, up: 44, down: 44 }}
          summary={`Orbit split into ${slices} slices of equal time. Every slice has the same area.`}
          live={(view) => <Sweeping view={view} orbit={orbit} path={path} sliceS={sliceS} areas={areas} arrows={arrows} player={player} />}
        >
          {(view) => (
            <>
              {areas && wedges.map((w, i) => <path key={i} d={shape(view, w)} fill={INK.actual} fillOpacity={i % 2 ? 0.08 : 0.2} stroke={INK.line} />)}
              <Globe cx={view.cx} cy={view.cy} radius={R * view.scale} from="north" />
              <PathLine view={view} points={path} color={INK.actual} />
            </>
          )}
        </Plot>
      }
      controls={
        <>
          <SliderField label="Eccentricity" unit="" min={0} max={0.65} step={0.01} decimals={2} minor={0.05} markDecimals={1} marks={[0, 0.2, 0.4, 0.6]} value={e} onChange={setE} />
          <div className="flex items-center justify-between">
            <span className="font-medium">Time slices</span>
            <Choice label="Time slices" value={slices} options={[4, 6, 8, 12].map((v) => ({ value: v, name: String(v) }))} onChange={setSlices} />
          </div>
        </>
      }
      readouts={
        <>
          <Now orbit={orbit} player={player} />
          <Readout label="Each slice" value={format(sliceS / 60)} unit="min" />
          <Readout label="Each area" value={format(areaSwept(orbit, sliceS) / 1e6)} unit="×10⁶ km²" />
        </>
      }
      equations={
        <>
          <Eq value={`${format(orbit.angularMomentum / 2)} km²/s`}>dA/dt = h/2</Eq>
          <Eq value={`${format(orbit.angularMomentum)} km²/s`}>h = r v cos γ</Eq>
          <p>γ is the angle above horizontal. Gravity pulls straight at Earth, so h never changes. When r shrinks, v grows.</p>
        </>
      }
      graph={
        <Graph
          summary="Speed over one orbit: fastest at perigee, slowest at apogee."
          x={{ label: 'Time (h)', min: 0, max: hours, ticks: [0, 2, 4, 6].filter((t) => t < hours) }}
          y={{ label: 'Speed (km/s)', min: 0, max: Math.ceil(fastest / 2) * 2, ticks: [0, 2, 4, 6, 8, 10].filter((t) => t <= fastest + 1.9) }}
          curve={(h) => stateAt(orbit, h * 3600).speedKmS}
        >
          {(v) => <SpeedNow view={v} orbit={orbit} player={player} />}
        </Graph>
      }
    />
  );
}

/** Outline of the area swept between two times. */
function wedge(orbit: Orbit, path: PathPoint[], fromS: number, toS: number): { xKm: number; yKm: number }[] {
  const [start, end] = [stateAt(orbit, fromS), stateAt(orbit, toS)];
  const from = sweepOf(start);
  const to = toS >= orbit.periodS! * (1 - 1e-9) ? 2 * Math.PI : sweepOf(end);
  return [{ xKm: 0, yKm: 0 }, start, ...path.filter((p) => p.sweep > from && p.sweep < to), end];
}
const shape = (view: View, points: { xKm: number; yKm: number }[]) => `M${points.map((p) => view.at(p).map((v) => v.toFixed(1)).join(' ')).join('L')}z`;

function Sweeping({ view, orbit, path, sliceS, areas, arrows, player }: { view: View; orbit: Orbit; path: PathPoint[]; sliceS: number; areas: boolean; arrows: boolean; player: Player }) {
  const timeS = useTime(player) % orbit.periodS!;
  const state = stateAt(orbit, timeS);
  const start = Math.floor(timeS / sliceS) * sliceS;
  return (
    <>
      {areas && timeS - start > sliceS / 500 && <path d={shape(view, wedge(orbit, path, start, timeS))} fill={INK.input} fillOpacity="0.55" />}
      <Satellite view={view} state={state} arrows={arrows} />
    </>
  );
}

function Now({ orbit, player }: { orbit: Orbit; player: Player }) {
  const s = stateAt(orbit, useTime(player));
  return (
    <>
      <Readout label="Speed now" value={format(s.speedKmS, 2)} unit="km/s" />
      <Readout label="Height now" value={format(s.altitudeKm)} unit="km" />
    </>
  );
}

function SpeedNow({ view, orbit, player }: { view: GraphView; orbit: Orbit; player: Player }) {
  const timeS = useTime(player) % orbit.periodS!;
  return <Dot x={view.x(timeS / 3600)} y={view.y(stateAt(orbit, timeS).speedKmS)} />;
}

/* ---------------------------------------------------------------- D04 */

const FIXED = 8000;
const MAX4 = 42_000;

export function KeplerThird({ demo }: DemoProps) {
  const player = usePlayer();
  const [mode, setMode] = useState<DetailMode>('visual');
  const [a, setA] = useState(20_000);
  const [compare, setCompare] = useState(true);
  const [derivation, setDerivation] = useState(false);
  const [straight, setStraight] = useState(false);
  const inner = useMemo(() => orbitFromShape(FIXED, 0), []);
  const outer = useMemo(() => orbitFromShape(a, 0), [a]);
  useAutoplay(player, 900);
  const [t1, t2] = [inner.periodS! / 3600, outer.periodS! / 3600];
  const extent = Math.max(a, compare ? FIXED : 0) * 1.04;
  const ratio = (o: Orbit) => (o.periodS! ** 2 / o.semiMajorKm! ** 3) * 1e5;
  const hoursAt = (radius: number) => orbitalPeriod(radius) / 3600;

  return (
    <DemoFrame
      demo={demo} player={player} mode={mode} setMode={setMode} onReset={player.restart}
      toggles={[
        { name: 'Compare with 8000 km', on: compare, set: setCompare },
        ...(mode === 'engineering'
          ? [
              { name: 'Derivation', on: derivation, set: setDerivation },
              { name: 'T² against a³', on: straight, set: setStraight },
            ]
          : []),
      ]}
      assumptions="To scale, from above the North Pole. Both circle Earth."
      plot={
        <Plot
          start="right" font={18} bounds={{ left: extent, right: extent, up: extent, down: extent }} pad={{ up: 20, down: 34 }}
          summary={`Two satellites. At ${km(FIXED)} one lap takes ${duration(inner.periodS!)}. At ${km(a)} it takes ${duration(outer.periodS!)}.`}
          live={(view) => <Race view={view} orbits={compare ? [inner, outer] : [outer]} player={player} />}
        >
          {(view) => (
            <>
              <Globe cx={view.cx} cy={view.cy} radius={R * view.scale} from="north" />
              {compare && <circle cx={view.cx} cy={view.cy} r={FIXED * view.scale} fill="none" stroke={INK.actual} strokeWidth="2" />}
              <circle cx={view.cx} cy={view.cy} r={a * view.scale} fill="none" stroke={INK.input} strokeWidth="2" />
            </>
          )}
        </Plot>
      }
      controls={<SliderField label="Orbit radius, a" unit="km" min={7000} max={MAX4} step={500} decimals={0} minor={5000} marks={[7000, 22_000, 42_000]} value={a} onChange={setA} />}
      readouts={
        <>
          <Readout label="One lap" value={format(t2, 2)} unit="h" />
          <Readout label="Speed" value={format(speedOnOrbit(a, a), 2)} unit="km/s" />
          {compare && <Readout symbol label="8000 km lap" value={format(t1, 2)} unit="h" />}
          <Laps orbit={outer} player={player} />
          {mode === 'engineering' && (
            <>
              <Readout symbol label="T²/a³" value={format(ratio(outer), 3)} unit="×10⁻⁵" />
              {compare && <Readout symbol label="At 8000 km" value={format(ratio(inner), 3)} unit="×10⁻⁵" />}
            </>
          )}
        </>
      }
      equations={
        derivation ? (
          <>
            <p>For a circle, gravity supplies the turning force:</p>
            <Eq>μ/a² = v²/a, and v = 2πa/T</Eq>
            <Eq>so μ/a² = 4π²a/T²</Eq>
            <Eq>T² = (4π²/μ) a³</Eq>
            <p>Ellipses give the same law.</p>
          </>
        ) : (
          <>
            <Eq>T² = (4π²/μ) a³</Eq>
            <Eq value={`${format(((4 * Math.PI ** 2) / MU_EARTH) * 1e5, 3)} × 10⁻⁵ s²/km³`}>4π²/μ</Eq>
            <p>T²/a³ is the same for everything that circles Earth, and has another value for things that circle the Sun.</p>
          </>
        )
      }
      graph={
        straight ? (
          <Graph
            summary="Period squared against radius cubed is a straight line through zero."
            x={{ label: 'a³ (10¹² km³)', min: 0, max: 75, ticks: [0, 25, 50, 75] }}
            y={{ label: 'T² (h²)', min: 0, max: 600, ticks: [0, 200, 400, 600] }}
            curve={(c) => hoursAt(Math.cbrt(c * 1e12)) ** 2}
          >
            {(v) => <Pair view={v} at={(r) => [r ** 3 / 1e12, hoursAt(r) ** 2]} radii={compare ? [FIXED, a] : [a]} />}
          </Graph>
        ) : (
          <Graph
            summary="Period against radius curves upwards."
            x={{ label: 'a (thousand km)', min: 0, max: 42, ticks: [0, 10, 20, 30, 40] }}
            y={{ label: 'T (h)', min: 0, max: 24, ticks: [0, 8, 16, 24] }}
            curve={(k) => hoursAt(k * 1000)}
          >
            {(v) => <Pair view={v} at={(r) => [r / 1000, hoursAt(r)]} radii={compare ? [FIXED, a] : [a]} />}
          </Graph>
        )
      }
    />
  );
}

const Pair = ({ view, at, radii }: { view: GraphView; at: (r: number) => [number, number]; radii: number[] }) => (
  <>
    {radii.map((r, i) => {
      const [x, y] = at(r);
      return <Dot key={i} x={view.x(x)} y={view.y(y)} label={i === radii.length - 1 ? `${format(orbitalPeriod(r) / 3600, 1)} h` : undefined} end={view.x(x) > 160} />;
    })}
  </>
);

function Race({ view, orbits, player }: { view: View; orbits: Orbit[]; player: Player }) {
  const timeS = useTime(player);
  return (
    <>
      {orbits.map((o, i) => (
        <Satellite key={i} view={view} state={stateAt(o, timeS)} arrows={false} />
      ))}
    </>
  );
}

function Laps({ orbit, player }: { orbit: Orbit; player: Player }) {
  return <Readout label="Laps done" value={format(useTime(player) / orbit.periodS!, 1)} />;
}
