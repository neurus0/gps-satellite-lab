import { CORE_POSITION_MISSIONS, distanceKm, gradePosition, POSITION_MISSION_IDS, positionMission, type Point, type PositionAnswer, type PositionMission, type PositionMissionId, type PositionResult } from '@lab/sim';
import { useEffect, useMemo, useState } from 'react';
import { Button } from '../../components/Button';
import type { Constant } from '../../components/Calculator';
import { Choice } from '../../components/Choice';
import { Stamp } from '../../components/Messages';
import { NumberBox } from '../../components/NumberBox';
import { format } from '../../components/numeric';
import { Panel } from '../../components/Panel';
import { useSession } from '../session';
import { Closed, Confirmation, LabShell, Miss, Strip, Tools, type Mode } from '../shared';
import { PositionFree } from './PositionFree';
import { PositionMap, placeName } from './PositionMap';
import { COUNTS, MISSION_TEXT, STEPS } from './text';

const LIGHT: Constant[] = [{ symbol: 'c', name: 'speed of light', value: 299_792.458, text: 'c = 299,792.458 km/s' }];
const COORDINATE = { min: 0, max: 100, step: 0.1, decimals: 1 };
const RADIUS = { min: 0, max: 200, step: 0.01, decimals: 2 };

/** A finished attempt keeps its own mission, because asking for new numbers moves the round on. */
interface Try {
  mission: PositionMission;
  answer: PositionAnswer;
  result: PositionResult;
}

export function PositionLab() {
  const { progress, instructor, closed, attempt, setRound } = useSession<PositionAnswer>();
  const [mode, setMode] = useState<Mode>(instructor ? 'free' : 'missions');
  const [missionId, setMissionId] = useState<PositionMissionId>(() => CORE_POSITION_MISSIONS.find((id) => !progress.passed[id]) ?? 4);
  const round = progress.rounds[missionId] ?? 0;
  const current = useMemo(() => positionMission(missionId, progress.seed, round), [missionId, progress.seed, round]);
  const [last, setLast] = useState<Try | null>(null);
  const [revealed, setRevealed] = useState<PositionMission | null>(null);
  const [x, setX] = useState<number | null>(null);
  const [y, setY] = useState<number | null>(null);
  const [circles, setCircles] = useState<(number | null)[]>([]);
  const [faulty, setFaulty] = useState<number | null>(null);
  /** Mission 1: how many beacons have been earned by answering the question. */
  const [step, setStep] = useState(0);
  const [problem, setProblem] = useState('');

  useEffect(() => {
    document.title = 'GNSS Positioning Laboratory';
  }, []);

  const mission = revealed ?? current;
  const passed = last?.result.passed ?? false;
  const over = passed || revealed !== null;
  const asking = missionId === 1 && step < STEPS.length && !over;
  const shown = asking ? step + 1 : mission.beacons.length;
  const beacons = mission.beacons.slice(0, shown);
  const marker: Point | null = x !== null && y !== null ? { xKm: x, yKm: y } : null;
  const nextId = POSITION_MISSION_IDS.find((id) => id > missionId);

  const clear = () => {
    setLast(null);
    setRevealed(null);
    setX(null);
    setY(null);
    setCircles([]);
    setFaulty(null);
    setProblem('');
  };
  const open = (id: PositionMissionId) => {
    clear();
    setStep(0);
    setMissionId(id);
  };
  const place = (p: Point) => {
    setX(p.xKm);
    setY(p.yKm);
  };
  const submit = () => {
    if (!marker || (missionId === 4 && faulty === null)) return;
    const answer: PositionAnswer = { round, ...marker, ...(missionId === 4 ? { faulty: faulty! } : {}) };
    const result = gradePosition(current, answer);
    setLast({ mission: current, answer, result });
    attempt(missionId, answer, result.passed);
  };
  const reveal = () => {
    setRevealed(current);
    setRound(missionId, round + 1);
  };
  const newNumbers = () => {
    if (passed) setRound(missionId, round + 1);
    clear();
  };

  if (closed && !last) return <Closed />;
  const missing = !marker ? 'Click the map or type a position first.' : missionId === 4 && faulty === null ? 'Choose the faulty beacon first.' : '';

  return (
    <LabShell
      title="GNSS Positioning" names={MISSION_TEXT} current={missionId} passed={progress.passed} onPick={(id) => open(id as PositionMissionId)} mode={mode}
      onMode={(m) => {
        clear();
        setMode(m);
      }}
    >
      {mode === 'free' ? (
        <PositionFree />
      ) : (
        <>
          <Strip label="Mission brief" text={MISSION_TEXT[missionId].brief} items={[{ name: 'Needs', value: MISSION_TEXT[missionId].needs }]} />
          <div className="grid min-h-0 flex-1 grid-cols-12 gap-4 max-lg:block max-lg:space-y-4">
            <Panel dark label="Map from above" aside={<span className="label">To scale</span>} className="col-span-8 max-lg:h-[560px]">
              <div className="relative flex min-h-0 flex-1 flex-col">
                <PositionMap
                  beacons={beacons} drawn={circles} marker={marker} onPlace={over || asking ? undefined : place}
                  truth={over ? mission.truth : undefined} best={over && missionId >= 3 ? mission.best : undefined}
                />
                <div className="absolute left-4 top-3 w-[212px]" role="status">
                  {revealed ? (
                    <Revealed mission={revealed} />
                  ) : last ? (
                    <Result last={last} coreDone={missionId <= 3 && CORE_POSITION_MISSIONS.every((id) => progress.passed[id])} />
                  ) : (
                    <p className="text-[15px] leading-[21px]">{asking ? 'Draw each beacon’s circle, then answer the question.' : 'Draw circles from the beacons. Then click the map where you think the receiver is.'}</p>
                  )}
                </div>
                <p className="absolute bottom-3 left-4 w-[200px] text-[13px] leading-[18px] text-instrument-2">
                  Teaching model: flat, 2D, fixed beacons, perfect clocks. Real GPS is 3D, with moving satellites and an unknown receiver clock error.
                </p>
              </div>
            </Panel>

            <Panel label="Measurements" dropLabel className="col-span-4">
              <div className="flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto px-4 pb-3 pt-2 short:gap-1 short:pb-1.5">
                <table className="w-full text-[14px]">
                  <thead>
                    <tr className="border-b border-ink text-left">
                      <Th>Beacon</Th>
                      <Th right>{missionId === 2 ? 'Time' : 'Distance'}</Th>
                      <Th right>Circle</Th>
                      <Th right>Last try</Th>
                      {missionId === 4 && <Th right>Faulty</Th>}
                    </tr>
                  </thead>
                  <tbody>
                    {beacons.map((b, i) => (
                      <tr key={b.name} className="border-b border-rule">
                        <td className="num whitespace-nowrap py-0.5">
                          {b.name} <span className="text-[13px] font-normal text-ink-2-panel">({b.xKm}, {b.yKm})</span>
                        </td>
                        <td className="num whitespace-nowrap py-0.5 text-right">{mission.delaysUs ? `${format(mission.delaysUs[i]!, 2)} µs` : `${format(mission.rangesKm[i]!, 2)} km`}</td>
                        <td className="py-0.5 pl-2 text-right">
                          <NumberBox
                            label={`Circle radius for beacon ${b.name}, km`} unit="km" className="w-[92px]" {...RADIUS} value={circles[i] ?? null} disabled={over}
                            onChange={(v) => setCircles((old) => mission.beacons.map((_, k) => (k === i ? v : (old[k] ?? null))))}
                          />
                        </td>
                        <td className="num whitespace-nowrap py-0.5 pl-2 text-right">{last && !revealed ? `${last.result.residualsKm[i]! >= 0 ? '+' : ''}${format(last.result.residualsKm[i]!, 1)}` : ''}</td>
                        {missionId === 4 && (
                          <td className="py-0.5 text-right">
                            <input type="radio" name="faulty" aria-label={`Beacon ${b.name} is faulty`} className="size-4 accent-ink" checked={faulty === i} disabled={over} onChange={() => setFaulty(i)} />
                          </td>
                        )}
                      </tr>
                    ))}
                  </tbody>
                </table>

                {asking ? (
                  <div>
                    <p className="font-medium">
                      With {step === 0 ? 'beacon A alone' : step === 1 ? 'A and B' : 'A, B and C'}, how many places could the receiver be?
                    </p>
                    <div className="mt-1.5 flex">
                      <Choice
                        label="Possible places" value={null} options={[...COUNTS]}
                        onChange={(v) => {
                          const right = v === STEPS[step]!.answer;
                          setProblem(right ? '' : `Not quite. ${STEPS[step]!.wrong}`);
                          if (right) setStep(step + 1);
                        }}
                      />
                    </div>
                    <p role="alert" className="mt-1 min-h-10 text-[14px] leading-5 text-rust-text">
                      {problem}
                    </p>
                  </div>
                ) : (
                  <>
                    <div className="flex items-center gap-2">
                      <span className="flex-1 font-medium">Your position</span>
                      <NumberBox label="x" unit="x km" className="w-[104px]" {...COORDINATE} value={x} disabled={over} onChange={setX} />
                      <NumberBox label="y" unit="y km" className="w-[104px]" {...COORDINATE} value={y} disabled={over} onChange={setY} />
                    </div>
                    <div className="flex gap-3">
                      {!over ? (
                        <>
                          <Button variant="primary" className="flex-1" disabled={missing !== ''} onClick={submit}>
                            Submit position
                          </Button>
                          {last && <Button onClick={reveal}>Reveal answer</Button>}
                        </>
                      ) : passed && nextId ? (
                        <>
                          <Button variant="primary" className="flex-1" onClick={() => open(nextId)}>
                            Next mission
                          </Button>
                          <Button onClick={newNumbers}>New numbers</Button>
                        </>
                      ) : (
                        <Button variant="primary" className="flex-1" onClick={newNumbers}>
                          Try new numbers
                        </Button>
                      )}
                    </div>
                    {!over && missing && <p className="text-[14px] leading-5 text-ink-2-panel">{missing}</p>}
                  </>
                )}
                <Tools key={missionId} mission={missionId} hints={MISSION_TEXT[missionId].hints} constants={LIGHT} example="√(5² + 7)" />
              </div>
            </Panel>
          </div>
        </>
      )}
    </LabShell>
  );
}

const Th = ({ children, right = false }: { children: string; right?: boolean }) => (
  <th scope="col" className={`label pb-1 ${right ? 'text-right' : ''}`}>
    {children}
  </th>
);

/** Never says how far off a failed answer was: a few of those distances would give the place away. */
function Result({ last: { mission, answer, result }, coreDone }: { last: Try; coreDone: boolean }) {
  if (!result.passed)
    return (
      <Miss
        title="Not there yet"
        lines={[
          mission.id === 4 ? 'The position, the faulty beacon or both are not right.' : 'Your position does not fit the measurements well enough.',
          `Last try, in km, is the measured distance minus the distance from ${placeName(answer)}. A plus means you are too close to that beacon.`,
        ]}
      />
    );
  const error = distanceKm(answer, mission.truth);
  const lesson: Record<PositionMissionId, string> = {
    1: `You were ${format(error, 1)} km from the true position. Only one place lies on all three circles.`,
    2: `You were ${format(error, 1)} km from the true position. Time multiplied by the speed of light is distance.`,
    3: `The best possible estimate is still ${format(distanceKm(mission.best, mission.truth), 1)} km from the true position. That gap comes from the signals, not from your work.`,
    4: `Beacon ${mission.beacons[mission.faulty ?? 0]!.name} read about 12 km too far. Without it, the others agree.`,
  };
  return (
    <>
      <Stamp>MISSION COMPLETE</Stamp>
      <p className="mt-3 text-[15px] leading-[21px]">{lesson[mission.id]}</p>
      {coreDone && <p className="mt-2 text-[15px] leading-[21px]">All three required missions are done. The last one is extra.</p>}
      <Confirmation mission={mission.id} />
    </>
  );
}

const Revealed = ({ mission }: { mission: PositionMission }) => (
  <div className="space-y-2 text-[15px] leading-[21px]">
    <p className="text-[18px] font-medium">Answer revealed</p>
    <p>The receiver was at {placeName(mission.truth)}.</p>
    {mission.id >= 3 && <p>The best estimate was {placeName(mission.best)}.</p>}
    {mission.faulty !== undefined && <p>Beacon {mission.beacons[mission.faulty]!.name} was faulty.</p>}
    <p>This one can no longer be submitted. Try again with new numbers.</p>
  </div>
);
