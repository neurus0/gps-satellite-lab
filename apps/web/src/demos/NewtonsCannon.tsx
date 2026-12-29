import { circularSpeed, EARTH_RADIUS_KM as R, escapeSpeed, flightEnd, orbitFrom, pathOf, stateAt, sweepOf, type Orbit } from '@lab/sim';
import { useState } from 'react';
import { Button } from '../components/Button';
import { format } from '../components/numeric';
import { Readout } from '../components/Panel';
import { SliderField } from '../components/SliderField';
import { duration } from '../labs/orbits/text';
import type { Flight } from '../labs/orbits/OrbitPlot';
import { AltitudeRings, flown, Globe, INK, PathLine, Plot, Satellite, Tag, type View } from '../viz/plot';
import { usePlayer, useTime, type Player } from '../viz/player';
import { DemoFrame, Eq, type DetailMode } from './DemoFrame';
import type { DemoProps } from './demo-library';

const LEVELS = [1200, 2500, 4500, 8000, 14_000, 30_000];
const LIMIT = R + 30_000;
const EARLIER = 5;

/** What an audience would call it. There is no air in this model, so any orbit that misses the ground counts. */
export function shotResult(o: Orbit): string {
  if (o.perigeeKm < 0 && o.semiMajorKm !== null) return 'Falls';
  if (o.semiMajorKm === null) return 'Escapes';
  return o.eccentricity < 0.01 ? 'Circles' : 'Orbits';
}

const shoot = (altitudeKm: number, speedKmS: number): Flight => {
  const orbit = orbitFrom({ altitudeKm, speedKmS, angleDeg: 0 });
  const end = flightEnd(orbit, LIMIT);
  return { orbit, end, path: pathOf(orbit, end) };
};

export default function NewtonsCannon({ demo }: DemoProps) {
  const player = usePlayer();
  const [mode, setMode] = useState<DetailMode>('visual');
  const [altitudeKm, setAltitude] = useState(300);
  const [speedKmS, setSpeed] = useState(4);
  const [shots, setShots] = useState<Flight[]>([]);
  const [keep, setKeep] = useState(true);
  const [labels, setLabels] = useState(true);

  const circular = circularSpeed(R + altitudeKm);
  const escape = escapeSpeed(R + altitudeKm);
  const current = shots.at(-1);
  const earlier = keep ? shots.slice(0, -1) : [];
  const top = Math.max(altitudeKm, ...(current ? [current, ...earlier] : []).map((s) => s.orbit.apogeeKm ?? 30_000));
  const reachKm = LEVELS.find((l) => l >= top) ?? LEVELS.at(-1)!;
  const extent = R + reachKm;

  const fire = (v: number) => {
    const shot = shoot(altitudeKm, v);
    setSpeed(v);
    setShots((old) => [...old.slice(-EARLIER), shot]);
    // One steady pace, so a faster shot looks faster. Only very long flights are hurried.
    player.load({ rate: Math.max(700, shot.end.timeS / 12), endS: shot.end.timeS, stopAtEnd: shot.end.kind !== 'lap' });
    player.play();
  };
  const clear = () => {
    player.load({ rate: 700 });
    setShots([]);
  };
  const presets = [
    { name: '4', v: 4 },
    { name: '6.5', v: 6.5 },
    { name: 'Circular', v: circular },
    { name: '9', v: 9 },
    { name: 'Escape', v: escape * 1.01 },
  ];

  return (
    <DemoFrame
      demo={demo}
      player={player}
      mode={mode}
      setMode={setMode}
      onReset={clear}
      toggles={[
        { name: 'Earlier shots', on: keep, set: setKeep },
        { name: 'Labels', on: labels, set: setLabels },
      ]}
      assumptions="No air. Earth and paths to scale. Mountain imaginary."
      plot={
        <Plot
          font={18}
          bounds={{ left: extent, right: extent, up: extent, down: extent }}
          pad={{ right: 140, up: 34, down: 34 }}
          summary={`Cannon ${format(altitudeKm)} km above Earth. ${shots.map((s) => `${format(s.orbit.release.speedKmS, 1)} km/s: ${shotResult(s.orbit)}.`).join(' ')}`}
          live={(view) => current && <Shot view={view} shot={current} player={player} />}
        >
          {(view) => {
            const { cx, cy, scale } = view;
            const muzzle = cy - (R + altitudeKm) * scale;
            const ground = cy - R * scale;
            return (
              <>
                {labels && <AltitudeRings view={view} reachKm={reachKm} labelX={cx + extent * scale + 20} />}
                <path d={`M${cx - 16} ${ground + 6}L${cx - 2} ${muzzle}H${cx + 2}L${cx + 16} ${ground + 6}z`} fill="#DDBE82" />
                <Globe cx={cx} cy={cy} radius={R * scale} />
                <path d={`M${cx - 12} ${muzzle}h16`} stroke={INK.actual} strokeWidth="6" />
                {earlier.map((s, i) => (
                  <g key={i}>
                    <PathLine view={view} points={s.path} color={INK.actual} opacity={0.55} width={1.5} />
                    {labels && reachKm <= 8000 && s.end.kind === 'impact' && <Landing view={view} shot={s} />}
                  </g>
                ))}
                {labels && (
                  <Tag x={cx - 18} y={muzzle - 8} end>
                    {format(altitudeKm)} km up
                  </Tag>
                )}
              </>
            );
          }}
        </Plot>
      }
      controls={
        <>
          <SliderField label="Speed" unit="km/s" min={1} max={12} step={0.1} decimals={1} minor={1} marks={[1, 4, 8, 12]} value={Number(speedKmS.toFixed(1))} onChange={setSpeed} />
          <SliderField
            label="Height" unit="km" min={100} max={1000} step={50} decimals={0} minor={100} marks={[100, 500, 1000]} value={altitudeKm}
            onChange={(v) => {
              setAltitude(v);
              clear();
            }}
          />
          <Button variant="primary" onClick={() => fire(speedKmS)}>
            Fire
          </Button>
          <div className="flex gap-1" role="group" aria-label="Fire at a set speed">
            {presets.map((p) => (
              <button key={p.name} type="button" className="h-8 flex-auto rounded-control border border-ink px-1 text-[15px] hover:bg-ink hover:text-paper" onClick={() => fire(p.v)}>
                {p.name}
              </button>
            ))}
          </div>
        </>
      }
      readouts={
        <>
          <Readout label="Result" value={current ? shotResult(current.orbit) : null} />
          <LandingReadout shot={current} />
        </>
      }
      equations={
        <>
          <Eq value={`${format(circular, 2)} km/s`}>
            v<sub>circular</sub> = √(μ/r)
          </Eq>
          <Eq value={`${format(escape, 2)} km/s`}>
            v<sub>escape</sub> = √(2μ/r) = √2 × v<sub>circular</sub>
          </Eq>
          <Eq value={current && `${format(current.orbit.energy, 1)} km²/s²`}>energy = v²/2 − μ/r</Eq>
          <p>Below zero, Earth keeps it. At zero or more, it never returns.</p>
        </>
      }
    />
  );
}

function Shot({ view, shot, player }: { view: View; shot: Flight; player: Player }) {
  const timeS = useTime(player);
  const state = stateAt(shot.orbit, timeS);
  const lapped = shot.end.kind === 'lap' && timeS >= shot.end.timeS;
  return (
    <>
      <PathLine view={view} points={lapped ? shot.path : flown(shot.path, sweepOf(state), state)} color={INK.input} width={3} />
      <Satellite view={view} state={state} arrows={false} />
      {shot.end.kind === 'impact' && timeS >= shot.end.timeS && <Landing view={view} shot={shot} />}
    </>
  );
}

function Landing({ view, shot }: { view: View; shot: Flight }) {
  const [x, y] = view.at(shot.path.at(-1)!);
  // Just outside the ground, straight up from where it lands.
  const out = 24 / Math.hypot(x - view.cx, y - view.cy);
  return (
    <Tag x={x + (x - view.cx) * out - (x < view.cx ? 0 : 6)} y={y + (y - view.cy) * out + 6} end={x < view.cx}>
      {format(shot.orbit.release.speedKmS, 1)}
    </Tag>
  );
}

/** Distance along the ground for a shot that lands, or how long a lap takes. */
function LandingReadout({ shot }: { shot?: Flight }) {
  if (!shot) return <Readout label="Lands" value={null} />;
  if (shot.end.kind === 'impact') return <Readout label="Lands after" value={format((shot.end.anomaly - shot.orbit.startAnomaly) * R)} unit="km" />;
  return <Readout label="One lap" value={shot.orbit.periodS === null ? 'Never' : duration(shot.orbit.periodS)} />;
}
