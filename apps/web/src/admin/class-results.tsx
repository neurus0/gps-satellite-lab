import type { ClassResults, WorkshopId } from '@lab/server/types';
import { LABS, scatterOf, type LabId } from '@lab/sim';
import { useEffect, useState } from 'react';
import { api } from '../api';
import { Button } from '../components/Button';
import { Choice } from '../components/Choice';
import { LabPatch } from '../components/LabPatch';
import { format } from '../components/numeric';
import { MISSION_TEXT as ORBITS } from '../labs/orbits/text';
import { MISSION_TEXT as POSITIONING } from '../labs/positioning/text';
import { MISSION_TEXT as TIMING } from '../labs/timing/text';
import { INK } from '../viz/plot';

const NAMES: Record<LabId, Record<number, { name: string }>> = { orbits: ORBITS, positioning: POSITIONING, timing: TIMING };
const ENOUGH = 5;
const REACH_KM = 10;

/** For the projector: whole-class numbers only, never a name or an ID. */
export function Results({ workshop, isTest, onClose }: { workshop: WorkshopId; isTest: boolean; onClose: () => void }) {
  const [lab, setLab] = useState<LabId>('orbits');
  const [data, setData] = useState<ClassResults | null>(null);
  const [offline, setOffline] = useState(false);
  useEffect(() => {
    const load = () =>
      api<ClassResults>(`/admin/results?w=${workshop}`).then(
        (d) => (setData(d), setOffline(false)),
        () => setOffline(true),
      );
    void load();
    const timer = setInterval(load, 10_000);
    return () => clearInterval(timer);
  }, [workshop]);
  const rows = data?.missions.filter((m) => m.lab === lab) ?? [];
  const most = Math.max(1, ...rows.map((r) => r.tried));
  return (
    <main className="flex min-h-dvh flex-col px-14 py-8 text-[22px]">
      <div className="flex items-center gap-6">
        <LabPatch lab={lab} size={92} />
        <div className="flex-1">
          <p className="label text-[16px]! text-amber">
            Class results{isTest && ', test data'}
            {offline && '. Offline, showing older numbers'}
          </p>
          <h1 className="text-[48px]">{LABS.find((l) => l.id === lab)!.name}</h1>
        </div>
        <Choice large label="Laboratory" value={lab} onChange={setLab} options={LABS.map((l, i) => ({ value: l.id, name: `Lab ${i + 1}` }))} />
        <Button onClick={onClose}>Close</Button>
      </div>
      <div className="stripe my-6" />
      {!data ? (
        <p>{offline ? 'Mission Control can’t be reached.' : 'Counting…'}</p>
      ) : (
        <div className="grid flex-1 grid-cols-[2fr_3fr] gap-14">
          <section>
            <h2 className="mb-4 text-[28px]">Missions</h2>
            <ul className="space-y-5">
              {rows.map((r) => (
                <li key={r.mission}>
                  <div className="flex items-baseline justify-between gap-4">
                    <span>{NAMES[lab][r.mission]!.name}</span>
                    <span className="num">
                      {r.tried ? `${r.passed} of ${r.tried} passed` : 'No answers'}
                    </span>
                  </div>
                  <div className="mt-1.5 h-4 bg-graphite">
                    <div className="h-full border-2 border-ink" style={{ width: `${(100 * r.tried) / most}%`, minWidth: r.tried ? undefined : 0, borderWidth: r.tried ? undefined : 0 }}>
                      <div className="h-full bg-orange" style={{ width: `${r.tried ? (100 * r.passed) / r.tried : 0}%` }} />
                    </div>
                  </div>
                  <p className="mt-1 text-[18px] text-ink-2">{!r.tried ? '' : r.typicalTries === null ? 'Nobody has passed yet' : `Usually ${format(r.typicalTries, r.typicalTries % 1 ? 1 : 0)} ${r.typicalTries === 1 ? 'try' : 'tries'} to pass`}</p>
                </li>
              ))}
            </ul>
          </section>
          {lab === 'positioning' && <Scatter errors={data.errorsKm} />}
          {lab === 'timing' && <Finds {...data.firstFinds} />}
        </div>
      )}
    </main>
  );
}

const TooFew = ({ count, what }: { count: number; what: string }) => (
  <p className="text-ink-2">
    {count} {count === 1 ? 'answer' : 'answers'} so far. {what} appears after {ENOUGH}.
  </p>
);

function Scatter({ errors }: { errors: { x: number; y: number }[] }) {
  const near = errors.filter((e) => Math.abs(e.x) <= REACH_KM && Math.abs(e.y) <= REACH_KM);
  const far = errors.length - near.length;
  const s = scatterOf(near);
  const k = 230 / REACH_KM;
  return (
    <section>
      <h2 className="mb-1 text-[28px]">Imperfect signals: everyone’s first answer</h2>
      <p className="mb-3 text-[18px] text-ink-2">How far each answer was from that student’s true position, and in which direction.</p>
      {errors.length < ENOUGH ? (
        <TooFew count={errors.length} what="The chart" />
      ) : (
        <div className="flex items-start gap-8">
          <svg viewBox="-300 -250 548 540" className="min-w-0 flex-1 max-h-[62vh] rounded-panel bg-graphite font-mono text-[16px]" role="img" aria-label={`${near.length} first answers scattered around the true position.`}>
            {[-10, -5, 0, 5, 10].map((v) => (
              <g key={v} stroke={INK.line}>
                <path d={`M${v * k} -230V230M-230 ${v * k}H230`} strokeOpacity={v ? 0.6 : 1} />
                <text x={v * k} y="250" textAnchor="middle" fill={INK.quiet} stroke="none">{format(v)}</text>
                <text x="-236" y={-v * k + 5} textAnchor="end" fill={INK.quiet} stroke="none">{format(v)}</text>
              </g>
            ))}
            <text y="276" textAnchor="middle" fill={INK.quiet}>East of the true position, km</text>
            <text textAnchor="middle" fill={INK.quiet} transform="translate(-280 0) rotate(-90)">North, km</text>
            {near.map((e, i) => (
              <circle key={i} cx={e.x * k} cy={-e.y * k} r="6" fill={INK.input} fillOpacity="0.8" stroke={INK.ground} />
            ))}
            <circle r="11" fill="none" stroke={INK.target} strokeWidth="3" strokeDasharray="5 4" />
            <path d={`M${s.meanX * k - 10} ${-s.meanY * k}h20M${s.meanX * k} ${-s.meanY * k - 10}v20`} stroke={INK.actual} strokeWidth="3" />
          </svg>
          <dl className="w-[230px] shrink-0 space-y-4">
            <Fact name="Answers" value={String(near.length)} note={far ? `${far} more than ${REACH_KM} km out, not counted` : undefined} />
            <Fact name="Average error (+)" value={`${format(s.biasKm, 1)} km`} note="Small means no bias" />
            <Fact name="Spread" value={`${format(s.spreadKm, 1)} km`} note="Small means precise" />
          </dl>
        </div>
      )}
    </section>
  );
}

function Finds({ found, total }: { found: number; total: number }) {
  return (
    <section>
      <h2 className="mb-1 text-[28px]">Find the bad clock: first answers</h2>
      <p className="mb-3 text-[18px] text-ink-2">How many named the faulty satellite the first time.</p>
      {total < ENOUGH ? (
        <TooFew count={total} what="The share" />
      ) : (
        <>
          <p className="num text-[120px] leading-none text-amber">{format((100 * found) / total)}%</p>
          <p className="mt-3">
            {found} of {total}. The largest residual often belongs to a healthy satellite.
          </p>
        </>
      )}
    </section>
  );
}

const Fact = ({ name, value, note }: { name: string; value: string; note?: string }) => (
  <div>
    <dt className="text-[18px] text-ink-2">{name}</dt>
    <dd className="num text-[40px] leading-[46px]">{value}</dd>
    {note && <dd className="text-[16px] text-ink-2">{note}</dd>}
  </div>
);
