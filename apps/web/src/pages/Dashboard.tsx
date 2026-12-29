import { LABS, type Lab } from '@lab/sim';
import type { LabState, WorkshopStatus } from '@lab/server/types';
import { useEffect } from 'react';
import { LinkButton } from '../components/Button';
import { Announcement } from '../components/Messages';
import { Status, type StatusKind } from '../components/Status';
import { useProgress } from '../labs/orbits/progress';
import { applyUpdate } from '../offline/offline';
import { useStudent } from '../student/student';
import { clock } from '../time';
import { OrbitHeights } from '../viz/OrbitHeights';

const ABOUT: Record<Lab['id'], { path: string; text: string }> = {
  orbits: { path: '/lab/orbits', text: 'Release a satellite above Earth and choose the speed and angle that put it where it needs to be.' },
};
const LATER = [
  { name: 'GNSS Positioning', text: 'Find a hidden receiver from signal timing.' },
  { name: 'Precision Timing', text: 'Work out why a receiver is wrong, and fix it.' },
];
const WORKSHOP: Record<WorkshopStatus, string> = { waiting: 'Starting soon', running: 'In progress', ended: 'Finished' };

export function Dashboard() {
  const { state, rejoinCode, waiting } = useStudent();
  const { me, workshop, registered, announcements, labs } = state!;
  useEffect(() => {
    document.title = 'Engineer Console';
    applyUpdate(); // the only safe moment to switch versions
  }, []);

  const current = LABS.find((l) => labs[l.id] === 'open');
  const others = LABS.filter((l) => l !== current);
  const notice = announcements[0];
  return (
    <main className="mx-auto grid w-full max-w-[1680px] grid-cols-12 gap-6 px-5 pb-8 pt-8 short:pt-5 max-lg:block max-lg:space-y-10">
      <div className="col-span-5 pr-6">
        <h1 className="text-[36px]">Engineer Console</h1>
        <dl className="mt-4 flex flex-wrap gap-x-8 gap-y-2">
          <Fact label="Engineer" value={me.engineerId} />
          <Fact label="Workshop" value={WORKSHOP[workshop.status]} />
          <Fact label="Registered" value={String(registered)} />
          {rejoinCode && <Fact label="Rejoin code" value={`${rejoinCode.slice(0, 4)} ${rejoinCode.slice(4)}`} />}
        </dl>
        {workshop.isTest && <p className="mt-3 text-ink-2">This is a practice workshop. Its results are test data.</p>}
        {notice && (
          <div className="mt-5">
            <Announcement from="Mission Control" time={clock(notice.at)}>
              {notice.text}
            </Announcement>
          </div>
        )}
        {waiting > 0 && (
          <p className="mt-4">
            <Status kind="standby">
              {waiting} {waiting === 1 ? 'attempt' : 'attempts'} waiting to send
            </Status>
          </p>
        )}

        {current ? (
          <LabCard lab={current} state="open" />
        ) : (
          <p className="mt-7 border-t-2 border-ink pt-4">
            {workshop.status === 'ended' ? 'The workshop has finished. Thank you for flying with us.' : `Welcome, ${me.name}. The instructor will open each laboratory when it is time. This page updates by itself.`}
          </p>
        )}
        <ul className="mt-7">
          {others.map((lab) => (
            <li key={lab.id} className="border-t border-rule py-4">
              <LabRow lab={lab} state={labs[lab.id]} />
            </li>
          ))}
          {LATER.map((lab) => (
            <li key={lab.name} className="border-t border-rule py-4 short:py-2.5">
              <div className="flex items-center justify-between">
                <h2 className="text-[20px]">{lab.name}</h2>
                <Status kind="locked">Locked</Status>
              </div>
              <p className="mt-1 text-ink-2">{lab.text}</p>
            </li>
          ))}
        </ul>
      </div>
      <OrbitHeights className="col-span-7" />
    </main>
  );
}

const Fact = ({ label, value }: { label: string; value: string }) => (
  <div>
    <dt className="label text-ink-2">{label}</dt>
    <dd className="num text-[18px] leading-6">{value}</dd>
  </div>
);

function useLabStatus(lab: Lab, state: LabState): { kind: StatusKind; name: string } {
  const { passed, attempts } = useProgress();
  if (state === 'locked') return { kind: 'locked', name: 'Locked' };
  if (lab.core.every((m) => passed[m as keyof typeof passed])) return { kind: 'success', name: 'Completed' };
  if (state === 'closed') return { kind: 'locked', name: 'Closed' };
  return Object.keys(attempts).length ? { kind: 'active', name: 'In progress' } : { kind: 'ready', name: 'Ready' };
}

function LabCard({ lab, state }: { lab: Lab; state: LabState }) {
  const status = useLabStatus(lab, state);
  return (
    <section className="mt-7 border-t-2 border-ink pt-4 short:mt-5">
      <div className="flex items-center justify-between">
        <h2 className="text-[24px]">{lab.name}</h2>
        <Status kind={status.kind}>{status.name}</Status>
      </div>
      <p className="mb-5 mt-2 max-w-[46ch]">{ABOUT[lab.id].text}</p>
      <LinkButton href={ABOUT[lab.id].path} variant="primary">
        Open laboratory
      </LinkButton>
    </section>
  );
}

function LabRow({ lab, state }: { lab: Lab; state: LabState }) {
  const status = useLabStatus(lab, state);
  return (
    <>
      <div className="flex items-center justify-between">
        <h2 className="text-[20px]">{lab.name}</h2>
        <Status kind={status.kind}>{status.name}</Status>
      </div>
      <p className="mt-1 text-ink-2">{state === 'closed' ? 'Submissions have ended. Free play is still open.' : ABOUT[lab.id].text}</p>
      {state === 'closed' && (
        <LinkButton href={ABOUT[lab.id].path} className="mt-3">
          Free play
        </LinkButton>
      )}
    </>
  );
}
