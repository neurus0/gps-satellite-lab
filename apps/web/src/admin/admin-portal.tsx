import type { AdminAction, AdminParticipant, ExportKind, LabState, Overview, WorkshopId, WorkshopStatus } from '@lab/server/types';
import { LABS } from '@lab/sim';
import { useCallback, useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { api, Refused } from '../api';
import { Button, LinkButton } from '../components/Button';
import { Choice } from '../components/Choice';
import { Problem, TextField } from '../components/Field';
import { Announcement } from '../components/Messages';
import { LabPatch } from '../components/LabPatch';
import { Panel, Readout } from '../components/Panel';
import { Status, type StatusKind } from '../components/Status';
import { clock, minutesLeft } from '../time';
import { AdminGate } from './admin-gate';
import { Results } from './class-results';

const LAB_STATUS: Record<LabState, { kind: StatusKind; name: string }> = {
  locked: { kind: 'locked', name: 'Locked' },
  open: { kind: 'active', name: 'Open' },
  closed: { kind: 'standby', name: 'Submissions closed' },
};
const WORKSHOP: Record<WorkshopStatus, string> = { waiting: 'Not started', running: 'Running', ended: 'Ended' };
const FILES: Record<ExportKind, string> = { attendance: 'Attendance', completion: 'Lab completion', submissions: 'All submissions', summary: 'Summary' };
const READY_MADE = [...LABS.map((_, i) => `Lab ${i + 1} is open. Choose Open laboratory on your console.`), 'Five minutes left in this lab.', 'Break time. Be back in 10 minutes.', 'Eyes on the front screen, please.'];

const REMEMBER = 'admin-workshop';
const remembered = (): WorkshopId => {
  try {
    return localStorage.getItem(REMEMBER) === 'live' ? 'live' : 'test';
  } catch {
    return 'test';
  }
};

export default function AdminPortal() {
  useEffect(() => {
    document.title = 'Mission Control';
  }, []);
  return (
    <AdminGate title="Mission Control">
      <MissionControl />
    </AdminGate>
  );
}

function MissionControl() {
  const [id, setId] = useState<WorkshopId>(remembered);
  const [data, setData] = useState<Overview | null>(null);
  const [link, setLink] = useState<'online' | 'offline'>('online');
  const [problem, setProblem] = useState<string | null>(null);
  const [projecting, setProjecting] = useState<'view' | 'results' | null>(null);
  const wanted = useRef(id);
  wanted.current = id;

  const refresh = useCallback(async () => {
    try {
      const next = await api<Overview>(`/admin/overview?w=${id}`);
      if (wanted.current === id) setData(next);
      setLink('online');
    } catch (e) {
      if (e instanceof Refused && e.status === 401) return window.location.reload(); // back to the sign-in form
      setLink('offline');
    }
  }, [id]);
  useEffect(() => {
    void refresh();
    const timer = setInterval(refresh, 8000);
    return () => clearInterval(timer);
  }, [refresh]);

  const act = async (action: AdminAction): Promise<boolean> => {
    setProblem(null);
    try {
      const next = await api<Overview>(`/admin/state?w=${id}`, action);
      if (wanted.current === id) setData(next);
      setLink('online');
      return true;
    } catch (e) {
      setProblem((e as Error).message);
      return false;
    }
  };
  const choose = (next: WorkshopId) => {
    setId(next);
    setData(null);
    setProblem(null);
    try {
      localStorage.setItem(REMEMBER, next);
    } catch {
      // Storage is blocked. The choice lasts until the page closes.
    }
  };
  const signOut = async () => {
    await api('/admin/logout', {}).catch(() => {});
    window.location.reload();
  };

  if (projecting === 'view' && data) return <Projection data={data} onClose={() => setProjecting(null)} />;
  if (projecting === 'results' && data) return <Results workshop={id} isTest={data.workshop.isTest} onClose={() => setProjecting(null)} />;
  return (
    <>
      <header>
        <div className="mx-auto flex max-w-[1680px] flex-wrap items-center gap-x-5 gap-y-2 px-5 py-2.5">
          <h1 className="text-[24px]">Mission Control</h1>
          <Choice
            label="Workshop" value={id} onChange={choose}
            options={[
              { value: 'test', name: 'Test' },
              { value: 'live', name: 'Live' },
            ]}
          />
          {link === 'online' ? <Status kind="ready">Online</Status> : <Status kind="warning">Offline. Showing older data</Status>}
          <span className="flex-1" />
          <Button disabled={!data} onClick={() => setProjecting('view')}>
            Projection view
          </Button>
          <Button disabled={!data} onClick={() => setProjecting('results')}>
            Class results
          </Button>
          <LinkButton href="/demos">Labs and demonstrations</LinkButton>
          <Button onClick={signOut}>Sign out</Button>
        </div>
        <div className="stripe" />
      </header>
      {!data ? (
        <p className="mx-auto max-w-[1680px] px-5 pt-8">Loading the workshop…</p>
      ) : (
        <main key={id} className="mx-auto grid w-full max-w-[1680px] grid-cols-12 gap-5 px-5 pb-10 pt-4 max-lg:block max-lg:space-y-5">
          <div className="col-span-5 space-y-5">
            {data.workshop.isTest ? (
              <p className="border-l-4 border-amber bg-paper-2 px-4 py-2">
                <span className="font-medium">Test workshop.</span> Everything here is test data. Switch to Live on the day.
              </p>
            ) : (
              <p className="border-l-4 border-orange bg-paper-2 px-4 py-2">
                <span className="font-medium">Live workshop.</span> Students see changes in about 12 seconds.
              </p>
            )}
            <Problem>{problem}</Problem>
            <AttentionControl data={data} act={act} />
            <Labs data={data} act={act} />
            <Announce data={data} act={act} />
            <Entry data={data} act={act} />
            <Closing data={data} act={act} />
          </div>
          <Engineers data={data} act={act} />
        </main>
      )}
    </>
  );
}

type Act = (action: AdminAction) => Promise<boolean>;
interface Part {
  data: Overview;
  act: Act;
}

const Section = ({ title, aside, children }: { title: string; aside?: ReactNode; children: ReactNode }) => (
  <section className="border-t border-ink pt-3">
    <div className="mb-3 flex items-center justify-between gap-4">
      <h2 className="text-[20px]">{title}</h2>
      {aside}
    </div>
    {children}
  </section>
);

function AttentionControl({ data, act }: Part) {
  const { attentionS } = data.workshop;
  const [end, setEnd] = useState(0);
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    setEnd(attentionS > 0 ? Date.now() + attentionS * 1000 : 0);
    setNow(Date.now());
  }, [data, attentionS]);
  useEffect(() => {
    if (!end) return;
    const timer = setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(timer);
  }, [end]);
  const on = end > now;
  return (
    <Section title="Eyes on me" aside={on ? <Status kind="active">On, {minutesLeft((end - now) / 1000)} left</Status> : <Status kind="ready">Off</Status>}>
      <div className="flex items-center gap-4">
        <Button variant={on ? 'primary' : 'secondary'} disabled={!on && data.workshop.status === 'ended'} onClick={() => act({ action: 'attention', on: !on })}>
          {on ? 'Give screens back' : 'Pause every screen'}
        </Button>
        <p className="flex-1 text-[14px] leading-5 text-ink-2">Takes up to 12 seconds to reach everyone, so say it aloud too. Ends by itself after 5 minutes.</p>
      </div>
    </Section>
  );
}

/** Longest wait first. */
function HelpQueue({ data, act }: Part) {
  const waiting = data.participants.filter((p) => p.helpS !== null).sort((a, b) => b.helpS! - a.helpS!);
  if (!waiting.length) return null;
  return (
    <section aria-label="Help requests" className="border-l-4 border-orange bg-paper-2 px-4 py-3">
      <h2 className="text-[20px]">
        {waiting.length} {waiting.length === 1 ? 'student needs' : 'students need'} help
      </h2>
      <ul className="mt-1.5 max-h-[190px] overflow-auto">
        {waiting.map((p) => (
          <li key={p.id} className="flex items-center gap-4 border-t border-rule py-1.5">
            <span className="num">{p.engineerId}</span>
            <span className="min-w-0 flex-1">{p.name}</span>
            <span className="text-ink-2-panel">{p.helpS! < 60 ? 'Just now' : `${Math.floor(p.helpS! / 60)} min`}</span>
            <button type="button" className="underline" aria-label={`${p.engineerId} has been helped`} onClick={() => act({ action: 'helped', id: p.id })}>
              Helped
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}

function Labs({ data, act }: Part) {
  const ended = data.workshop.status === 'ended';
  return (
    <Section title="Laboratories">
      <ul className="space-y-4">
        {data.labs.map((lab, i) => (
          <li key={lab.id} aria-label={lab.name}>
            <div className="flex items-center justify-between">
              <h3 className="text-[18px]">
                Lab {i + 1}. {lab.name}
              </h3>
              <Status kind={LAB_STATUS[lab.state].kind}>{LAB_STATUS[lab.state].name}</Status>
            </div>
            <p className="mb-2.5 mt-1 text-ink-2">
              {lab.started} started, {lab.completed} completed
            </p>
            <div className="flex flex-wrap gap-3">
              {lab.state !== 'open' && (
                <Button variant={lab.state === 'locked' ? 'primary' : 'secondary'} disabled={ended} onClick={() => act({ action: 'lab', lab: lab.id, state: 'open' })}>
                  {lab.state === 'locked' ? 'Open lab' : 'Take submissions again'}
                </Button>
              )}
              {lab.state === 'open' && (
                <Button disabled={ended} onClick={() => act({ action: 'lab', lab: lab.id, state: 'closed' })}>
                  Close submissions
                </Button>
              )}
              {lab.state !== 'locked' && (
                <Button disabled={ended} onClick={() => act({ action: 'lab', lab: lab.id, state: 'locked' })}>
                  Lock
                </Button>
              )}
              <LinkButton href={`/demos/${lab.id}`}>Open my copy</LinkButton>
            </div>
          </li>
        ))}
      </ul>
      {ended && <p className="mt-2 text-ink-2">The workshop has ended. Reopen it to change the labs.</p>}
    </Section>
  );
}

function Announce({ data, act }: Part) {
  const [text, setText] = useState('');
  const latest = data.announcements[0];
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (await act({ action: 'announce', text })) setText('');
  };
  return (
    <Section title="Announcements">
      <form onSubmit={submit}>
        <TextField label="Message to every student" required maxLength={140} value={text} onChange={(e) => setText(e.target.value)} />
        <div className="my-3 flex flex-wrap gap-2" role="group" aria-label="Ready-made messages">
          {READY_MADE.map((m) => (
            <button key={m} type="button" onClick={() => setText(m)} className="rounded-control border border-ink px-2.5 py-1 text-left text-[14px] hover:bg-ink hover:text-paper">
              {m}
            </button>
          ))}
        </div>
        <Button type="submit" disabled={!text.trim()}>
          Send
        </Button>
      </form>
      {latest && (
        <div className="mt-3">
          <Announcement from="Last sent" time={clock(latest.at)}>
            {latest.text}
          </Announcement>
        </div>
      )}
    </Section>
  );
}

function Entry({ data, act }: Part) {
  const { eventCode, registrationOpen } = data.workshop;
  const [code, setCode] = useState<string | null>(null);
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (code !== null && (await act({ action: 'code', code }))) setCode(null);
  };
  return (
    <Section title="Registration" aside={registrationOpen ? <Status kind="ready">Open</Status> : <Status kind="locked">Closed</Status>}>
      <form onSubmit={submit} className="flex items-end gap-3">
        <TextField label="Event code" className="min-w-0 flex-1" maxLength={12} autoComplete="off" spellCheck={false} value={code ?? eventCode} onChange={(e) => setCode(e.target.value.toUpperCase())} />
        <Button type="submit" disabled={code === null || code === eventCode}>
          Save code
        </Button>
        <Button onClick={() => act({ action: 'registration', open: !registrationOpen })}>{registrationOpen ? 'Close registration' : 'Open registration'}</Button>
      </form>
      <p className="mt-2 text-[14px] text-ink-2">Registered students can always rejoin, even when registration is closed.</p>
    </Section>
  );
}

function Closing({ data, act }: Part) {
  const { id, isTest, status } = data.workshop;
  return (
    <Section title="Records" aside={<Status kind={status === 'ended' ? 'locked' : status === 'running' ? 'active' : 'ready'}>{WORKSHOP[status]}</Status>}>
      <ul className="mb-4 flex flex-wrap gap-x-5 gap-y-1">
        {(Object.keys(FILES) as ExportKind[]).map((kind) => (
          <li key={kind}>
            <a className="underline" href={`/api/admin/export?w=${id}&kind=${kind}`} download>
              {FILES[kind]} (CSV)
            </a>
          </li>
        ))}
      </ul>
      <div className="flex flex-wrap gap-3">
        {status === 'ended' ? (
          <Button onClick={() => act({ action: 'reopen' })}>Reopen workshop</Button>
        ) : (
          <Confirm name="End workshop" warning="No more attempts will be accepted." onYes={() => act({ action: 'end' })} />
        )}
        {isTest && <Confirm name="Reset test workshop" warning={`This deletes its ${data.participants.length} engineers and all their attempts.`} onYes={() => act({ action: 'reset' })} />}
      </div>
    </Section>
  );
}

function Confirm({ name, warning, onYes }: { name: string; warning: string; onYes: () => void }) {
  const [asking, setAsking] = useState(false);
  if (!asking) return <Button onClick={() => setAsking(true)}>{name}</Button>;
  return (
    <div role="alertdialog" aria-label={name} className="w-full border-l-4 border-amber bg-paper-2 px-4 py-3">
      <p>{warning}</p>
      <div className="mt-2.5 flex gap-3">
        <Button
          onClick={() => {
            setAsking(false);
            onYes();
          }}
        >
          Yes, {name.toLowerCase()}
        </Button>
        <Button onClick={() => setAsking(false)}>Cancel</Button>
      </div>
    </div>
  );
}

function Engineers({ data, act }: Part) {
  const all = data.participants;
  const [search, setSearch] = useState('');
  const [branch, setBranch] = useState('');
  const [year, setYear] = useState('');
  const [issued, setIssued] = useState<{ engineerId: string; code: string } | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const find = search.trim().toLowerCase();
  const shown = all.filter((p) => (!branch || p.branch === branch) && (!year || p.year === year) && (!find || `${p.engineerId} ${p.name}`.toLowerCase().includes(find)));
  const newCode = async (p: AdminParticipant) => {
    setProblem(null);
    setIssued(null);
    try {
      setIssued({ engineerId: p.engineerId, code: (await api<{ code: string }>(`/admin/participants?w=${data.workshop.id}`, { id: p.id })).code });
    } catch (e) {
      setProblem((e as Error).message);
    }
  };
  const picker = (name: string, value: string, set: (v: string) => void, options: string[]) => (
    <select aria-label={name} className="h-9 rounded-control border border-ink bg-paper px-2 text-[15px]" value={value} onChange={(e) => set(e.target.value)}>
      <option value="">{name}: all</option>
      {[...new Set(options)].sort().map((o) => (
        <option key={o}>{o}</option>
      ))}
    </select>
  );
  return (
    <div className="col-span-7 space-y-4">
      <HelpQueue data={data} act={act} />
      <Panel dark>
        <dl className="grid grid-cols-3 gap-4 px-4 py-3">
          <Readout label="Registered" value={String(all.length)} />
          <Readout label="Online now, estimated" value={String(all.filter((p) => p.online).length)} />
          <Readout label="Started a lab" value={String(all.filter((p) => Object.keys(p.labs).length).length)} />
        </dl>
      </Panel>
      <div className="flex flex-wrap items-center gap-3">
        <h2 className="flex-1 text-[20px]">Engineers</h2>
        <input aria-label="Search by name or ID" placeholder="Name or ID" className="h-9 w-[180px] rounded-control border border-ink bg-paper px-2.5 text-[15px]" value={search} onChange={(e) => setSearch(e.target.value)} />
        {picker('Branch', branch, setBranch, all.map((p) => p.branch))}
        {picker('Year', year, setYear, all.map((p) => p.year))}
      </div>
      <Problem>{problem}</Problem>
      {issued && (
        <div role="status" className="flex items-center gap-4 border-l-4 border-orange bg-paper-2 px-4 py-2">
          <p className="flex-1">
            New rejoin code for {issued.engineerId}: <span className="num text-[20px]">{issued.code.slice(0, 4)} {issued.code.slice(4)}</span>. The old one no longer works.
          </p>
          <button type="button" className="underline" onClick={() => setIssued(null)}>
            Hide
          </button>
        </div>
      )}
      {shown.length === 0 ? (
        <p className="border-t border-rule pt-4 text-ink-2">{all.length ? 'Nobody matches these filters.' : 'Nobody has registered yet.'}</p>
      ) : (
        <div className="max-h-[calc(100dvh-280px)] min-h-[260px] overflow-auto border-t border-ink">
          <table className="w-full text-left text-[15px]">
            <thead className="sticky top-0 bg-paper">
              <tr className="border-b border-ink">
                {['ID', 'Name', 'Branch', 'Year', 'Seen', ...LABS.map((_, i) => `Lab ${i + 1}`), 'Rejoin code'].map((h) => (
                  <th key={h} scope="col" className="label px-2 py-2">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {shown.map((p) => (
                <tr key={p.id} className="border-b border-rule">
                  <td className="num px-2 py-1.5 whitespace-nowrap">{p.engineerId}</td>
                  <td className="px-2 py-1.5">{p.name}</td>
                  <td className="px-2 py-1.5">{p.branch}</td>
                  <td className="px-2 py-1.5">{p.year}</td>
                  <td className="px-2 py-1.5">{p.online ? 'Now' : 'Earlier'}</td>
                  {LABS.map((lab) => {
                    const done = p.labs[lab.id];
                    return (
                      <td key={lab.id} className="px-2 py-1.5">
                        {done ? `${lab.core.filter((m) => done.passed.includes(m)).length} of ${lab.core.length}, ${done.attempts} ${done.attempts === 1 ? 'try' : 'tries'}` : 'None'}
                      </td>
                    );
                  })}
                  <td className="px-2 py-1.5">
                    <button type="button" className="underline" aria-label={`New rejoin code for ${p.engineerId}`} onClick={() => newCode(p)}>
                      New code
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

/** Safe to project: no names, no rejoin codes, no controls. */
function Projection({ data, onClose }: { data: Overview; onClose: () => void }) {
  const { workshop, labs, announcements, participants } = data;
  const open = labs.findLast((l) => l.state === 'open');
  const notice = announcements[0];
  return (
    <main className="relative flex min-h-dvh flex-col px-14 py-10">
      <div className="flex items-start justify-between gap-8">
        <h1 className="text-[60px] leading-none">{workshop.isTest ? 'Test workshop' : 'Virtual Space Engineering Laboratory'}</h1>
        <Button onClick={onClose}>Close</Button>
      </div>
      <div className="stripe mt-8" />
      <dl className="grid grid-cols-[3fr_2fr] gap-10 pt-8 text-[22px]">
        <div>
          <dt>Open this address</dt>
          <dd className="num mt-2 text-[44px] leading-[52px] [overflow-wrap:anywhere]">{window.location.host}</dd>
        </div>
        <div>
          <dt>{workshop.registrationOpen ? 'Event code' : 'Registration is closed'}</dt>
          {workshop.registrationOpen && <dd className="num mt-2 text-[72px] leading-[76px] text-orange-text">{workshop.eventCode}</dd>}
        </div>
        <div>
          <dt>Now</dt>
          <dd className="mt-3 flex items-center gap-5 font-heading text-[40px] leading-[46px]">
            {open && <LabPatch lab={open.id} size={110} />}
            {open ? `${open.name} is open` : workshop.status === 'ended' ? 'The workshop has finished' : 'Waiting for the next laboratory'}</dd>
        </div>
        <div>
          <dt>Engineers registered</dt>
          <dd className="num mt-2 text-[52px] leading-[56px]">{participants.length}</dd>
        </div>
      </dl>
      {notice && (
        <p className="mt-auto border-l-8 border-orange bg-paper-2 px-6 py-4 text-[28px] leading-[36px]">
          <span className="num mr-4 text-[22px] text-orange-text">{clock(notice.at)}</span>
          {notice.text}
        </p>
      )}
    </main>
  );
}
