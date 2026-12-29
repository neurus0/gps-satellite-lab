import { CORE_TIMING_MISSIONS, gradeTiming, MAX_ERROR_NS, nanosecondsOf, solveFix, TIMING_MISSION_IDS, timingMission, type Cause, type TimingAnswer, type TimingMission, type TimingMissionId, type TimingResult } from '@lab/sim';
import { useEffect, useMemo, useState } from 'react';
import { Button } from '../../components/Button';
import type { Constant } from '../../components/Calculator';
import { Choice } from '../../components/Choice';
import { Stamp } from '../../components/Messages';
import { NumberBox } from '../../components/NumberBox';
import { format } from '../../components/numeric';
import { Panel, Readout } from '../../components/Panel';
import { useSession } from '../session';
import { Closed, Confirmation, LabShell, Miss, Strip, Tools, type Mode } from '../shared';
import { Explore } from './Explore';
import { ResidualBars, ResidualHistory, Sky } from './SkyPlots';
import { CAUSE, MISSION_TEXT, nameOf, WARM_UPS, type PanelId } from './text';

const LIGHT: Constant[] = [{ symbol: 'c', name: 'speed of light', value: 299_792_458, text: 'c = 299,792,458 m/s' }];
const PANELS: PanelId[] = ['A', 'B', 'C'];
const signed = (v: number, decimals: number) => `${v > 0 ? '+' : ''}${format(v, decimals)}`;

/** A finished attempt keeps its own mission, because a failure moves on to a new fault. */
interface Try {
  mission: TimingMission;
  result: TimingResult;
}

export function TimingLab() {
  const { progress, instructor, closed, attempt, setRound, setReady } = useSession<TimingAnswer>();
  const [mode, setMode] = useState<Mode>(instructor ? 'free' : 'missions');
  const [panel, setPanel] = useState<PanelId>('A');
  const [missionId, setMissionId] = useState<TimingMissionId>(() => CORE_TIMING_MISSIONS.find((id) => !progress.passed[id]) ?? 3);
  const round = progress.rounds[missionId] ?? 0;
  const current = useMemo(() => timingMission(missionId, progress.seed, round), [missionId, progress.seed, round]);
  const [last, setLast] = useState<Try | null>(null);
  const [off, setOff] = useState<number[]>([]);
  const [chosen, setChosen] = useState<number[]>([]);
  const [satellite, setSatellite] = useState<number | null>(null);
  const [errorNs, setErrorNs] = useState<number | null>(null);
  const [cause, setCause] = useState<Cause | null>(null);

  useEffect(() => {
    document.title = 'Precision Timing Laboratory';
  }, []);

  // Mission 2 keeps the same sky after a failure, so its result does not end the mission.
  const over = last !== null && (last.result.passed || missionId !== 2);
  const mission = over ? last.mission : current;
  const sky = mission.elevationsDeg;
  const used = sky.map((_, i) => (missionId === 2 ? chosen.includes(i) : !off.includes(i)));
  const count = used.filter(Boolean).length;
  const fixes = useMemo(() => mission.errorsM.map((e) => solveFix(sky, e, used)), [mission, off]);
  const total = fixes.length && fixes.every(Boolean) ? Math.sqrt(fixes.reduce((s, f) => s + f!.totalM ** 2, 0) / fixes.length) : null;
  const nextId = TIMING_MISSION_IDS.find((id) => id > missionId);
  const warmUp = PANELS.find((p) => WARM_UPS[p].mission === missionId)!;
  const warming = mode === 'missions' && !instructor && !progress.ready[missionId] && !progress.passed[missionId] && !progress.attempts[missionId];

  const clear = () => {
    setLast(null);
    setOff([]);
    setChosen([]);
    setSatellite(null);
    setErrorNs(null);
    setCause(null);
  };
  const open = (id: TimingMissionId) => {
    clear();
    setMissionId(id);
  };
  const toggle = (i: number) => {
    if (missionId !== 2) return setOff((o) => (o.includes(i) ? o.filter((v) => v !== i) : [...o, i]));
    if (over) return;
    setLast(null);
    setChosen((c) => (c.includes(i) ? c.filter((v) => v !== i) : c.length < 4 ? [...c, i] : c));
  };

  const answer: TimingAnswer | null =
    missionId === 2 ? (chosen.length === 4 ? { round, chosen: [...chosen].sort((a, b) => a - b) } : null)
    : satellite === null ? null
    : missionId === 1 ? (errorNs === null ? null : { round, satellite, errorNs })
    : cause === null ? null : { round, satellite, cause };
  const submit = () => {
    if (!answer) return;
    const result = gradeTiming(current, answer);
    setLast({ mission: current, result });
    attempt(missionId, answer, result.passed);
  };
  const again = () => {
    if (last?.result.passed) setRound(missionId, round + 1);
    clear();
  };

  if (closed && !last) return <Closed />;
  const missing = missionId === 2 ? `Choose ${4 - chosen.length} more.` : missionId === 1 ? 'Choose the faulty satellite and give its error.' : 'Choose the faulty satellite and the cause.';

  return (
    <LabShell
      title="Precision Timing" names={MISSION_TEXT} current={missionId} passed={progress.passed} onPick={(id) => open(id as TimingMissionId)} mode={mode}
      onMode={(m) => {
        clear();
        setMode(m);
      }}
    >
      {mode === 'free' ? (
        <>
          <Strip label="Free play" text={`Nothing is graded here. ${WARM_UPS[panel].task}`}>
            <Choice label="Panel" value={panel} onChange={setPanel} options={PANELS.map((p) => ({ value: p, name: WARM_UPS[p].name }))} />
          </Strip>
          <Explore panel={panel} />
        </>
      ) : warming ? (
        <>
          <Strip label="Warm-up" text={`Warm-up for Mission ${missionId}. ${WARM_UPS[warmUp].task} Then answer the question.`} />
          <Explore key={warmUp} panel={warmUp} onReady={() => setReady(missionId)} />
        </>
      ) : (
        <>
          <Strip label="Mission brief" text={MISSION_TEXT[missionId].brief} items={[{ name: 'Needs', value: MISSION_TEXT[missionId].needs }]} />
          <div className="grid min-h-0 flex-1 grid-cols-12 gap-4 max-lg:block max-lg:space-y-4">
            <Panel dark label="Satellites from the side" aside={<span className="label">Directions to scale, distances not</span>} className="col-span-8 max-lg:h-[560px]">
              <div className="relative flex min-h-0 flex-1">
                <div className="flex min-w-0 flex-1 flex-col">
                  <Sky elevationsDeg={sky} used={used} onToggle={toggle} />
                </div>
                <div className="flex min-w-0 flex-1 flex-col">
                  <div role="status" className={last ? 'px-2 pb-2 pr-4 pt-2' : ''}>
                    {last && <Result last={last} coreDone={missionId <= 2 && CORE_TIMING_MISSIONS.every((id) => progress.passed[id])} />}
                  </div>
                  {missionId === 1 && <ResidualBars residualsM={fixes[0]?.residualsM ?? null} used={used} />}
                  {missionId === 3 && <ResidualHistory seriesM={fixes.map((f) => f?.residualsM ?? null)} used={used} />}
                  {missionId === 2 && !last && <p className="px-4 pt-6 text-[15px] leading-[21px]">Click a satellite to use it, or tick it in the list. PDOP is shown after you submit.</p>}
                </div>
              </div>
              <p className="px-4 pb-2 text-[13px] leading-[18px] text-instrument-2">
                Model: 2D slice, very distant satellites, small errors.{missionId === 3 ? ' Simplified: clock faults are steady, and reflections vary and reach only low satellites.' : ' Real GPS is 3D and needs at least 4 satellites.'}
              </p>
              {missionId !== 2 && (
                <dl className="grid shrink-0 grid-cols-2 gap-4 border-t border-graphite-line px-4 py-3 short:py-1.5">
                  <Readout label="Total residual of satellites in use" value={total === null ? null : format(total, 1)} unit="m" />
                  <Readout label="Satellites in use" value={`${count} of ${sky.length}`} unit={count < 3 ? 'too few for a position' : count === 3 ? 'always fit perfectly' : undefined} />
                </dl>
              )}
            </Panel>

            <Panel label="Satellites" dropLabel className="col-span-4">
              <div className="flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto px-4 pb-3 pt-2 short:gap-1 short:pb-1.5">
                <table className="w-full text-[15px] leading-[21px] short:leading-[19px]">
                  <thead>
                    <tr className="border-b border-ink text-left">
                      <th scope="col" className="label pb-1">Use</th>
                      <th scope="col" className="label pb-1 text-right">Elevation</th>
                      {missionId === 1 && <th scope="col" className="label pb-1 text-right">Residual</th>}
                    </tr>
                  </thead>
                  <tbody>
                    {sky.map((e, i) => (
                      <tr key={i} className="border-b border-rule">
                        <td>
                          <label className="num flex items-center gap-2">
                            <input type="checkbox" className="size-4 accent-ink" checked={used[i]} disabled={missionId === 2 && (over || (!used[i] && chosen.length === 4))} onChange={() => toggle(i)} />
                            {nameOf(i)}
                          </label>
                        </td>
                        <td className="num text-right">{e}°</td>
                        {missionId === 1 && <td className="num text-right">{fixes[0] ? `${signed(fixes[0].residualsM[i]!, 1)} m` : ''}</td>}
                      </tr>
                    ))}
                  </tbody>
                </table>

                {missionId !== 2 && (
                  <div className="flex items-center gap-3">
                    <label className="flex items-center gap-2 font-medium">
                      Faulty
                      <select
                        aria-label="Faulty satellite" className="h-8 rounded-control border border-ink bg-paper px-1.5 text-[15px] short:h-7" disabled={over} value={satellite ?? ''}
                        onChange={(e) => setSatellite(e.target.value === '' ? null : Number(e.target.value))}
                      >
                        <option value="">Choose</option>
                        {sky.map((_, i) => (
                          <option key={i} value={i}>
                            {nameOf(i)}
                          </option>
                        ))}
                      </select>
                    </label>
                    {missionId === 1 ? (
                      <label className="flex flex-1 items-center justify-end gap-2 font-medium">
                        Timing error
                        <NumberBox label="Timing error" unit="ns" className="w-[96px]" min={-MAX_ERROR_NS} max={MAX_ERROR_NS} step={1} decimals={0} value={errorNs} disabled={over} onChange={setErrorNs} />
                      </label>
                    ) : (
                      <Choice label="Cause" value={cause} onChange={(c) => !over && setCause(c)} options={[{ value: 'clock', name: 'Clock' }, { value: 'reflection', name: 'Reflection' }]} />
                    )}
                  </div>
                )}
                {missionId === 1 && !over && <p className="text-[14px] leading-5 text-ink-2-panel">Use + if its signal seems late (range too long), − if early.</p>}

                <div className="flex gap-3">
                  {!over ? (
                    <Button variant="primary" className="flex-1" disabled={!answer} onClick={submit}>
                      Submit answer
                    </Button>
                  ) : last.result.passed && nextId ? (
                    <>
                      <Button variant="primary" className="flex-1" onClick={() => open(nextId)}>
                        Next mission
                      </Button>
                      <Button onClick={again}>Another</Button>
                    </>
                  ) : (
                    <Button variant="primary" className="flex-1" onClick={again}>
                      {last.result.passed ? 'Try another' : 'Try a new fault'}
                    </Button>
                  )}
                </div>
                {!over && !answer && <p className="text-[14px] leading-5 text-ink-2-panel">{missing}</p>}
                <Tools key={missionId} mission={missionId} hints={MISSION_TEXT[missionId].hints} constants={LIGHT} example="√(5² + 7)" />
              </div>
            </Panel>
          </div>
        </>
      )}
    </LabShell>
  );
}

function Result({ last: { mission, result }, coreDone }: { last: Try; coreDone: boolean }) {
  const name = mission.faulty === undefined ? '' : nameOf(mission.faulty);
  const errorNs = mission.faultM === undefined ? '' : `${signed(nanosecondsOf(mission.faultM), 0)} ns`;
  if (!result.passed) {
    if (mission.id === 2) return <Miss title="Not good enough" lines={[`Your four give a PDOP of ${format(result.pdop!, 2)}. A better choice exists: change some and submit again.`]} />;
    // This fault is finished with, so naming it helps and gives nothing away.
    const parts =
      mission.id === 1
        ? [result.satelliteOk ? `You found the right satellite, ${name}.` : `The faulty satellite was ${name}.`, `Its timing error was ${errorNs}.`]
        : [result.satelliteOk ? `You found the right satellite, ${name}.` : `The faulty satellite was ${name}.`, `The cause was a ${CAUSE[mission.cause!].toLowerCase()}.`];
    return <Miss title="Not quite" lines={[`${parts.join(' ')} Switch it off to see the others agree, then try a new fault.`]} />;
  }
  const lesson =
    mission.id === 1 ? `${name} was off by ${errorNs}. Its error leaked into the other satellites, so only leaving it out showed the truth.`
    : mission.id === 2 ? `Your four give a PDOP of ${format(result.pdop!, 2)}. The best possible here is ${format(mission.bestPdop!, 2)}.`
    : mission.cause === 'clock' ? `${name} had a clock fault. Its offset stayed steady the whole time.`
    : `The signal from ${name} was reflected. Its extra distance kept changing, and was always longer.`;
  return (
    <>
      <Stamp>MISSION COMPLETE</Stamp>
      <p className="mt-3 text-[15px] leading-[21px]">{lesson}</p>
      {coreDone && <p className="mt-2 text-[15px] leading-[21px]">Both required missions are done. The last one is extra.</p>}
      <Confirmation mission={mission.id} />
    </>
  );
}
