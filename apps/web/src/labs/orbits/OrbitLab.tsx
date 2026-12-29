import {
  CORE_ORBIT_MISSIONS, flightEnd, gradeOrbit, ORBIT_MISSION_IDS, orbitFrom, orbitMission, outcomeOf, pathOf, RELEASE_RANGES, stateAt, START_RELEASE,
  type Orbit, type OrbitMission, type OrbitMissionId, type OrbitResult, type Release,
} from '@lab/sim';
import { useEffect, useMemo, useState } from 'react';
import { Button } from '../../components/Button';
import { Calculator } from '../../components/Calculator';
import { Choice } from '../../components/Choice';
import { Stamp } from '../../components/Messages';
import { format } from '../../components/numeric';
import { Panel, Readout } from '../../components/Panel';
import { SliderField } from '../../components/SliderField';
import { Status, StatusIcon, type StatusKind } from '../../components/Status';
import { prefersReducedMotion, usePlayer, usePlaying, useTime, type Player } from '../../viz/player';
import { OrbitPlot, type Flight } from './OrbitPlot';
import { sendAttempt, useStudent } from '../../student/student';
import { updateProgress, useProgress } from './progress';
import { duration, ESCAPE_REACH_KM, explainFailure, explainPass, goalsOf, limitRadius, MISSION_TEXT, OUTCOME, reachFor, targetsOf } from './text';

type Mode = 'missions' | 'free';

const fly = (orbit: Orbit): Flight => {
  const end = flightEnd(orbit, limitRadius(orbit));
  return { orbit, end, path: pathOf(orbit, end) };
};

/** Simulated seconds per real second: a full orbit takes about 8 s, and short falls aren't over in a blink. */
const paceOf = (seconds: number) => Math.max(Math.min(700, seconds / 2.5), seconds / 8);

/** Altitude the view needs to show this orbit whole. */
const reachOf = (orbit: Orbit) => (orbit.apogeeKm === null ? ESCAPE_REACH_KM : reachFor(Math.max(orbit.apogeeKm, orbit.release.altitudeKm)));

export function OrbitLab() {
  const progress = useProgress();
  const player = usePlayer();
  const [wanted, setMode] = useState<Mode>('missions');
  const [missionId, setMissionId] = useState<OrbitMissionId>(() => CORE_ORBIT_MISSIONS.find((id) => !progress.passed[id]) ?? 4);
  const mission = useMemo(() => orbitMission(missionId, progress.seed), [missionId, progress.seed]);
  const [inputs, setInputs] = useState<Release>(START_RELEASE);
  const [flight, setFlight] = useState<Flight | null>(null);
  const [done, setDone] = useState(false);
  const [passedBefore, setPassedBefore] = useState(false);

  // When submissions close, a flight in progress may finish. After that only free play is left.
  const closed = useStudent().state?.labs.orbits === 'closed';
  const mode: Mode = closed && !(wanted === 'missions' && flight) ? 'free' : wanted;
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
      sendAttempt(mission.id, release, progress.hints[mission.id] ?? 0, gradeOrbit(mission, release).passed);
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

  return (
    <main className="mx-auto flex h-[calc(100dvh-48px)] min-h-[560px] w-full max-w-[1680px] flex-col gap-3 px-5 pb-4 pt-3 short:gap-2 short:pb-2.5 short:pt-2 max-lg:h-auto">
      <div className="flex shrink-0 flex-wrap items-end justify-between gap-x-4 gap-y-2">
        <h1 className="text-[28px]">Orbital Mechanics</h1>
        {graded && <MissionPicker current={missionId} passed={shownPasses} onPick={open} />}
        {closed ? (
          <Status kind="locked">Submissions closed. Free play is open</Status>
        ) : (
          <Choice
            label="Mode"
            value={mode}
            options={[
              { value: 'missions', name: 'Missions' },
              { value: 'free', name: 'Free play' },
            ]}
            onChange={(m) => {
              clear();
              setMode(m);
            }}
          />
        )}
      </div>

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
            <Tools key={graded ? mission.id : 'free'} mission={graded ? mission : null} />
          </div>
        </Panel>
      </div>
    </main>
  );
}

function periodReadout(orbit: Orbit | null): { value: string | null; unit?: string } {
  if (!orbit) return { value: null };
  if (orbit.periodS === null || orbit.perigeeKm < 0) return { value: 'None' };
  const minutes = orbit.periodS / 60;
  return minutes < 600 ? { value: format(minutes, 1), unit: 'min' } : { value: format(minutes / 60, 1), unit: 'h' };
}

function MissionPicker({ current, passed, onPick }: { current: OrbitMissionId; passed: Partial<Record<OrbitMissionId, true>>; onPick: (id: OrbitMissionId) => void }) {
  return (
    <nav aria-label="Missions" className="flex items-end gap-1">
      {ORBIT_MISSION_IDS.map((id) => (
        <button
          key={id}
          type="button"
          aria-current={id === current ? 'step' : undefined}
          onClick={() => onPick(id)}
          className="flex h-8 items-center gap-1.5 border-b-2 border-rule px-2.5 text-[15px] text-ink-2 hover:text-ink aria-[current]:border-orange aria-[current]:text-ink"
        >
          {passed[id] ? (
            <span className="text-olive-text">
              <StatusIcon kind="success" />
              <span className="sr-only">Completed. </span>
            </span>
          ) : (
            <span className="num text-[13px]">{id}</span>
          )}
          {MISSION_TEXT[id].name}
          {!CORE_ORBIT_MISSIONS.includes(id) && <span className="text-[13px] text-ink-2">(extra)</span>}
        </button>
      ))}
    </nav>
  );
}

function Strip({ label, text, items }: { label: string; text: string; items: { name: string; value: string }[] }) {
  return (
    <section aria-label={label} className="flex shrink-0 flex-wrap items-center justify-between gap-x-10 gap-y-2 border-y border-rule py-2.5 short:py-1">
      <p className="max-w-[62ch] flex-1 basis-[380px]">{text}</p>
      <dl className="flex gap-8">
        {items.map((g) => (
          <div key={g.name}>
            <dt className="label text-ink-2">{g.name}</dt>
            <dd className="num text-[18px] leading-6">{g.value}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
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
  const kind: StatusKind = result.outcome === 'unsafe' ? 'warning' : 'failure';
  return (
    <>
      <p className={`flex items-center gap-2 text-[18px] font-medium ${kind === 'warning' ? 'text-amber' : 'text-rust-light'}`}>
        <StatusIcon kind={kind} size={18} />
        {title}
      </p>
      {lines.map((line) => (
        <p key={line} className="mt-2 text-[15px] leading-[21px]">
          {line}
        </p>
      ))}
    </>
  );
}

/** Whether the server has checked this pass yet. */
function Confirmation({ mission }: { mission: OrbitMissionId }) {
  const verdict = useProgress().latest[mission]?.verdict;
  const { link } = useStudent();
  return (
    <div className="mt-2">
      {!verdict && (
        <Status kind="standby" dark>
          Provisional{link !== 'online' && '. Will send when online'}
        </Status>
      )}
      {verdict?.accepted && (
        <Status kind={verdict.passed ? 'success' : 'failure'} dark>
          {verdict.passed ? `Confirmed${verdict.late ? ', late' : ''}` : 'Not confirmed. Launch it again'}
        </Status>
      )}
      {verdict && !verdict.accepted && (
        <>
          <Status kind="failure" dark>
            Rejected
          </Status>
          <p className="mt-1 text-[15px] leading-[21px]">{verdict.reason}</p>
        </>
      )}
    </div>
  );
}

/** Hints and calculator share one space, so both fit on a small laptop. */
function Tools({ mission }: { mission: OrbitMission | null }) {
  const [tab, setTab] = useState<'hints' | 'calculator'>(mission ? 'hints' : 'calculator');
  const tabStyle = 'h-8 border-b-2 border-transparent text-[16px] font-medium text-ink-2-panel hover:text-ink aria-pressed:border-orange aria-pressed:text-ink';
  return (
    <section aria-label="Help" className="mt-1 border-t border-rule pt-1.5 short:pt-0">
      <div className="mb-2 short:mb-1 flex gap-5">
        {mission && (
          <button type="button" className={tabStyle} aria-pressed={tab === 'hints'} onClick={() => setTab('hints')}>
            Hints
          </button>
        )}
        <button type="button" className={tabStyle} aria-pressed={tab === 'calculator'} onClick={() => setTab('calculator')}>
          Calculator
        </button>
      </div>
      {mission && (
        <div hidden={tab !== 'hints'}>
          <Hints mission={mission} />
        </div>
      )}
      <div hidden={tab !== 'calculator'}>
        <Calculator />
      </div>
    </section>
  );
}

function Hints({ mission }: { mission: OrbitMission }) {
  const opened = useProgress().hints[mission.id] ?? 0;
  const [shown, setShown] = useState(0);
  return (
    <>
      <div className="flex gap-1.5">
        {[1, 2, 3].map((n) => (
          <button
            key={n}
            type="button"
            aria-pressed={shown === n}
            aria-label={`Hint ${n}`}
            disabled={n > opened + 1}
            onClick={() => {
              if (n > opened) updateProgress((p) => ({ hints: { ...p.hints, [mission.id]: n } }));
              setShown(shown === n ? 0 : n);
            }}
            className="num h-8 w-9 rounded-control border border-ink text-[14px] hover:bg-paper aria-pressed:bg-ink aria-pressed:text-paper disabled:border-rule disabled:text-ink-2-panel disabled:hover:bg-transparent"
          >
            {n}
          </button>
        ))}
      </div>
      <p className="mt-2 min-h-[63px] short:mt-1 text-[15px] leading-[21px]" aria-live="polite">
        {shown > 0 ? MISSION_TEXT[mission.id].hints[shown - 1] : <span className="text-ink-2-panel">Stuck? Open them in order, one at a time.</span>}
      </p>
    </>
  );
}
