import {
  CORE_ORBIT_MISSIONS, flightEnd, gradeOrbit, ORBIT_MISSION_IDS, orbitFrom, orbitMission, outcomeOf, pathOf, RELEASE_RANGES, stateAt, START_RELEASE,
  type Orbit, type OrbitMission, type OrbitMissionId, type OrbitResult, type Release,
} from '@lab/sim';
import { useEffect, useMemo, useState } from 'react';
import { Button } from '../../components/Button';
import { Stamp } from '../../components/Messages';
import { format } from '../../components/numeric';
import { Panel, Readout } from '../../components/Panel';
import { SliderField } from '../../components/SliderField';
import { prefersReducedMotion, usePlayer, usePlaying, useTime, type Player } from '../../viz/player';
import { OrbitPlot, type Flight } from './OrbitPlot';
import { useSession } from '../session';
import { Closed, Confirmation, LabShell, Miss, Strip, Tools, type Mode } from '../shared';
import { duration, ESCAPE_REACH_KM, explainFailure, explainPass, goalsOf, limitRadius, MISSION_TEXT, OUTCOME, reachFor, targetsOf } from './text';

const fly = (orbit: Orbit): Flight => {
  const end = flightEnd(orbit, limitRadius(orbit));
  return { orbit, end, path: pathOf(orbit, end) };
};

/** Simulated seconds per real second: a full orbit takes about 8 s, and short falls aren't over in a blink. */
const paceOf = (seconds: number) => Math.max(Math.min(700, seconds / 2.5), seconds / 8);

/** Altitude the view needs to show this orbit whole. */
const reachOf = (orbit: Orbit) => (orbit.apogeeKm === null ? ESCAPE_REACH_KM : reachFor(Math.max(orbit.apogeeKm, orbit.release.altitudeKm)));

export function OrbitLab() {
  const { progress, instructor, closed, attempt } = useSession<Release>();
  const player = usePlayer();
  const [mode, setMode] = useState<Mode>(instructor ? 'free' : 'missions');
  const [missionId, setMissionId] = useState<OrbitMissionId>(() => CORE_ORBIT_MISSIONS.find((id) => !progress.passed[id]) ?? 4);
  const mission = useMemo(() => orbitMission(missionId, progress.seed), [missionId, progress.seed]);
  const [inputs, setInputs] = useState<Release>(START_RELEASE);
  const [flight, setFlight] = useState<Flight | null>(null);
  const [done, setDone] = useState(false);
  const [passedBefore, setPassedBefore] = useState(false);

  const graded = mode === 'missions';
  const fixed = graded ? mission.fixedAltitudeKm : undefined;
  const release = useMemo(() => ({ ...inputs, altitudeKm: fixed ?? inputs.altitudeKm }), [inputs, fixed]);
  const orbit = useMemo(() => orbitFrom(release), [release]);
  const result = useMemo(() => (graded && flight ? gradeOrbit(mission, flight.orbit.release) : null), [graded, flight, mission]);
  const predicted = useMemo(() => (graded ? undefined : fly(orbit).path), [graded, orbit]);
  // In a mission, nothing about the orbit is shown until it has flown.
  const known = graded ? (done ? flight!.orbit : null) : orbit;

  const targets = graded ? targetsOf(mission) : [];
  const missionReach = graded ? Math.max(3200, (mission.apogeeKm ?? 0) + 200) : 3200;
  const reachKm = flight || !graded ? Math.max(missionReach, reachOf(orbit)) : missionReach;

  useEffect(() => {
    document.title = 'Orbital Mechanics Laboratory';
  }, []);

  const clear = () => {
    player.load({ rate: 1 });
    setFlight(null);
    setDone(false);
  };
  const change = (part: Partial<Release>) => {
    clear();
    setInputs((old) => ({ ...old, ...part }));
  };
  const open = (id: OrbitMissionId) => {
    clear();
    setMissionId(id);
    setInputs(START_RELEASE);
  };
  const launch = () => {
    const next = fly(orbit);
    const loops = next.end.kind === 'lap';
    setFlight(next);
    setDone(false);
    setPassedBefore(Boolean(progress.passed[mission.id]));
    player.load({ rate: paceOf(next.end.timeS), endS: next.end.timeS, stopAtEnd: !loops, onEnd: () => setDone(true) });
    if (graded) {
      attempt(mission.id, release, gradeOrbit(mission, release).passed);
    }
    if (prefersReducedMotion()) setDone(true);
    else player.play();
  };
  const skip = () => {
    setDone(true);
    if (flight!.end.kind !== 'lap') player.step(flight!.end.timeS);
  };

  // While flying, a first pass stays hidden: the tick would give the result away.
  const shownPasses = flight && !done && !passedBefore ? { ...progress.passed, [mission.id]: undefined } : progress.passed;
  const nextId = ORBIT_MISSION_IDS.find((id) => id > missionId);

  // When submissions close, a flight in progress may finish first.
  if (closed && !flight) return <Closed />;

  return (
    <LabShell
      title="Orbital Mechanics" names={MISSION_TEXT} current={missionId} passed={shownPasses} onPick={(id) => open(id as OrbitMissionId)} mode={mode}
      onMode={(m) => {
        clear();
        setMode(m);
      }}
    >
      {graded ? <Brief mission={mission} /> : <FreePlay orbit={orbit} />}

      <div className="grid min-h-0 flex-1 grid-cols-12 gap-4 max-lg:block max-lg:space-y-4">
        <Panel dark label="Orbital plane, side view" aside={<span className="label">Earth and orbit to scale</span>} className="col-span-8 max-lg:h-[560px]">
          <div className="relative flex min-h-0 flex-1 flex-col">
            <OrbitPlot orbit={orbit} targets={targets} reachKm={reachKm} predicted={predicted} flight={flight} done={done} player={player} />
            <div className="absolute left-4 top-3 w-[220px]">
              {!flight && graded && <LastAttempt mission={mission} last={progress.last[mission.id]} attempts={progress.attempts[mission.id] ?? 0} />}
              {!flight && !graded && <p className="text-[15px] leading-[21px]">The dashed line shows where this release would go.</p>}
              {flight && !(done && graded) && <Telemetry flight={flight} player={player} />}
              <div role="status">{done && result && <Result mission={mission} result={result} flight={flight!} coreDone={mission.id <= 3 && CORE_ORBIT_MISSIONS.every((id) => progress.passed[id])} />}</div>
            </div>
            <p className="absolute bottom-3 left-4 w-[170px] text-[13px] leading-[18px] text-instrument-2">Model: round Earth, no air drag, no rotation.</p>
            {flight && <Transport player={player} flight={flight} />}
          </div>
          <dl className="grid shrink-0 grid-cols-4 gap-4 border-t border-graphite-line px-4 py-3 short:py-1.5">
            <Readout label="Perigee" value={known && format(Math.abs(known.perigeeKm))} unit={known && known.perigeeKm < 0 ? 'km underground' : 'km'} />
            <Readout label="Apogee" value={known && (known.apogeeKm === null ? 'None' : format(known.apogeeKm))} unit={known?.apogeeKm === null ? undefined : 'km'} />
            <Readout label="Eccentricity" value={known && format(known.eccentricity, 3)} />
            <Readout label="Period" {...periodReadout(known)} />
          </dl>
        </Panel>

        <Panel label="Release settings" dropLabel className="col-span-4">
          <div className="flex min-h-0 flex-1 flex-col gap-1.5 overflow-y-auto px-4 pb-3 pt-2 short:gap-0.5 short:pb-1.5">
            <SliderField
              label="Altitude" unit="km" {...RELEASE_RANGES.altitudeKm} minor={200} marks={[200, 1000, 2000, 3000]}
              value={release.altitudeKm} disabled={fixed !== undefined} note={fixed !== undefined ? 'Fixed for this mission.' : undefined}
              onChange={(altitudeKm) => change({ altitudeKm })}
            />
            <SliderField
              label="Speed" unit="km/s" {...RELEASE_RANGES.speedKmS} minor={0.5} marks={[5, 6, 7, 8, 9, 10, 11, 12]}
              value={release.speedKmS} onChange={(speedKmS) => change({ speedKmS })}
            />
            <SliderField
              label="Angle above horizontal" unit="°" {...RELEASE_RANGES.angleDeg} minor={5} marks={[-20, -10, 0, 10, 20]} origin={0}
              value={release.angleDeg} onChange={(angleDeg) => change({ angleDeg })}
            />
            <div className="flex gap-3 pt-1">
              {!flight ? (
                <Button key="launch" variant="primary" className="flex-1" onClick={launch}>
                  Launch
                </Button>
              ) : !done ? (
                <Button key="skip" className="flex-1" onClick={skip}>
                  Skip to result
                </Button>
              ) : result?.passed && nextId ? (
                <Button key="next" variant="primary" className="flex-1" onClick={() => open(nextId)}>
                  Next mission
                </Button>
              ) : (
                <Button key="again" variant="primary" className="flex-1" onClick={clear}>
                  {result?.passed || !graded ? 'Launch again' : 'Adjust and try again'}
                </Button>
              )}
              <Button onClick={() => change(START_RELEASE)}>Reset</Button>
            </div>
            <Tools key={graded ? mission.id : 'free'} mission={mission.id} hints={graded ? MISSION_TEXT[mission.id].hints : undefined} />
          </div>
        </Panel>
      </div>
    </LabShell>
  );
}

function periodReadout(orbit: Orbit | null): { value: string | null; unit?: string } {
  if (!orbit) return { value: null };
  if (orbit.periodS === null || orbit.perigeeKm < 0) return { value: 'None' };
  const minutes = orbit.periodS / 60;
  return minutes < 600 ? { value: format(minutes, 1), unit: 'min' } : { value: format(minutes / 60, 1), unit: 'h' };
}

const Brief = ({ mission }: { mission: OrbitMission }) => <Strip label="Mission brief" text={MISSION_TEXT[mission.id].brief} items={goalsOf(mission)} />;

const FreePlay = ({ orbit }: { orbit: Orbit }) => (
  <Strip
    label="Free play"
    text="Nothing is graded here. Every value updates as you move the controls."
    items={[
      { name: 'Result', value: OUTCOME[outcomeOf(orbit)] },
      { name: 'Energy', value: `${format(orbit.energy, 1)} km²/s²` },
      { name: 'Angular momentum', value: `${format(orbit.angularMomentum)} km²/s` },
    ]}
  />
);

function LastAttempt({ mission, last, attempts }: { mission: OrbitMission; last?: Release; attempts: number }) {
  if (!last) return <p className="text-[15px] leading-[21px]">Your orbit appears here after launch.</p>;
  const { passed, orbit } = gradeOrbit(mission, last);
  return (
    <div className="text-[14px] leading-5 text-instrument-2">
      <h3 className="label">Attempt {attempts}</h3>
      <p className="num mt-1 text-instrument-text">
        {format(last.altitudeKm)} km, {format(last.speedKmS, 2)} km/s, {format(last.angleDeg, 1)}°
      </p>
      <p className="mt-0.5">
        {passed ? 'Passed' : OUTCOME[outcomeOf(orbit)]}
        {orbit.perigeeKm >= 0 && orbit.apogeeKm !== null && `: perigee ${format(orbit.perigeeKm)} km, apogee ${format(orbit.apogeeKm)} km`}
      </p>
    </div>
  );
}

function Telemetry({ flight, player }: { flight: Flight; player: Player }) {
  const timeS = useTime(player);
  const s = stateAt(flight.orbit, timeS);
  const rows: [string, string][] = [
    ['Time', duration(timeS)],
    ['Altitude', `${format(Math.max(0, s.altitudeKm))} km`],
    ['Speed', `${format(s.speedKmS, 2)} km/s`],
  ];
  return (
    <dl className="space-y-1.5">
      {rows.map(([name, value]) => (
        <div key={name}>
          <dt className="label text-instrument-2">{name}</dt>
          <dd className="num text-[18px] leading-6">{value}</dd>
        </div>
      ))}
    </dl>
  );
}

function Transport({ player, flight }: { player: Player; flight: Flight }) {
  const playing = usePlaying(player);
  const small = 'h-8 rounded-control border border-instrument-2 px-3 text-[14px] hover:bg-instrument-text hover:text-ink';
  return (
    <div className="absolute bottom-3 right-4 flex flex-col items-end gap-1.5">
      <span className="text-[13px] text-instrument-2">Shown {format(Number(player.rate.toPrecision(2)))}× faster</span>
      <div className="flex gap-2">
        {!playing && (
          <button type="button" className={small} onClick={() => player.step(flight.end.timeS / 40)}>
            Step
          </button>
        )}
        <button type="button" className={small} onClick={player.toggle}>
          {playing ? 'Pause' : 'Play'}
        </button>
      </div>
    </div>
  );
}

function Result({ mission, result, flight, coreDone }: { mission: OrbitMission; result: OrbitResult; flight: Flight; coreDone: boolean }) {
  if (result.passed)
    return (
      <>
        <Stamp>MISSION COMPLETE</Stamp>
        <p className="mt-3 text-[15px] leading-[21px]">{explainPass(mission, result.orbit)}</p>
        {coreDone && <p className="mt-2 text-[15px] leading-[21px]">All three required missions are done. The other two are extra.</p>}
        <Confirmation mission={mission.id} />
      </>
    );
  const { title, lines } = explainFailure(result, flight.end.kind === 'impact' ? flight.end.timeS : null);
  return <Miss title={title} kind={result.outcome === 'unsafe' ? 'warning' : 'failure'} lines={lines} />;
}
