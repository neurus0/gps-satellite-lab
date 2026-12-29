import { labOf, type LabId } from '@lab/sim';
import { lazy, Suspense, useState, type ReactNode } from 'react';
import { LinkButton } from './components/Button';
import { LabPatch } from './components/LabPatch';
import { Status } from './components/Status';
import { StudentLab } from './labs';
import { useOffline, useOnline } from './offline/offline';
import { Dashboard } from './pages/Dashboard';
import { Link, usePath } from './router';
import { Attention } from './student/Attention';
import { Registration, SaveYourCode } from './student/Registration';
import { askForHelp, useStudent } from './student/student';
import { clock } from './time';

/** Named demo-* and admin-* so the build keeps them out of the students' download. */
const DemoLibrary = lazy(() => import('./demos/demo-library'));
const AdminPortal = lazy(() => import('./admin/admin-portal'));
/** Component sheet for development. Not included in the built app. */
const Components = import.meta.env.DEV ? lazy(() => import('./pages/Components')) : null;

export function App() {
  const path = usePath();
  if (path === '/demos' || path.startsWith('/demos/'))
    return (
      <Suspense fallback={<p className="p-8">Opening the demonstrations…</p>}>
        <DemoLibrary id={path.split('/')[2]} />
      </Suspense>
    );
  if (path === '/admin')
    return (
      <Suspense fallback={<p className="p-8">Opening Mission Control…</p>}>
        <AdminPortal />
      </Suspense>
    );
  const lab = path.startsWith('/lab/') ? labOf(path.slice(5)) : undefined;
  return (
    <Attention>
      <Header inLab={path.startsWith('/lab/')} />
      {path === '/' && (
        <Registered>
          <Dashboard />
        </Registered>
      )}
      {lab && (
        <Registered inLab>
          <Opened lab={lab.id}>
            <StudentLab key={lab.id} lab={lab.id} />
          </Opened>
        </Registered>
      )}
      {path === '/components' && Components && (
        <Suspense>
          <Components />
        </Suspense>
      )}
      {!lab && !['/', ...(Components ? ['/components'] : [])].includes(path) && <NotFound />}
    </Attention>
  );
}

/** Students register first. Being signed out never interrupts a lab: the header says so instead. */
function Registered({ inLab = false, children }: { inLab?: boolean; children: ReactNode }) {
  const { state, link, rejoinCode, codeSaved } = useStudent();
  if (!state) return link === 'checking' ? <p className="mx-auto max-w-[1680px] px-5 pt-12">Contacting Mission Control…</p> : <Registration />;
  if (link === 'signed-out' && !inLab) return <Registration />;
  if (rejoinCode && !codeSaved) return <SaveYourCode />;
  return children;
}

function Opened({ lab, children }: { lab: LabId; children: ReactNode }) {
  if (useStudent().state!.labs[lab] !== 'locked') return children;
  return (
    <main className="mx-auto max-w-[1680px] px-5 pt-12">
      <LabPatch lab={lab} size={120} earned={false} />
      <h1 className="mt-5 text-[40px]">This laboratory is not open yet</h1>
      <p className="mb-6 mt-3">The instructor will open it when it is time. This page updates by itself.</p>
      <LinkButton href="/">Engineer Console</LinkButton>
    </main>
  );
}

function Header({ inLab }: { inLab: boolean }) {
  return (
    <header>
      <div className="mx-auto flex h-[42px] max-w-[1680px] items-center justify-between gap-6 px-5">
        <Link href="/" className="shrink-0 font-heading font-medium tracking-tight">
          {inLab && <span aria-hidden="true">← </span>}
          {inLab ? 'Engineer Console' : 'Virtual Space Engineering Laboratory'}
        </Link>
        {inLab && <LatestNotice />}
        <HelpButton />
        <Connection />
      </div>
      <div className="stripe" />
    </header>
  );
}

/** In a lab, the newest message sits in the header so it never covers or moves the simulation. */
function LatestNotice() {
  const notice = useStudent().state?.announcements[0];
  const [hidden, setHidden] = useState(0);
  if (!notice || notice.id === hidden) return null;
  return (
    <div role="status" className="flex min-w-0 flex-1 items-center gap-3 border-l-4 border-orange bg-paper-2 px-3 py-1 text-[14px] leading-[18px]">
      <span className="label shrink-0 text-orange-text">Mission Control · {clock(notice.at)}</span>
      <span className="min-w-0 flex-1">{notice.text}</span>
      <button type="button" className="shrink-0 underline" onClick={() => setHidden(notice.id)}>
        Hide
      </button>
    </div>
  );
}

function HelpButton() {
  const { state, link } = useStudent();
  const [problem, setProblem] = useState(false);
  const [busy, setBusy] = useState(false);
  if (!state || link === 'signed-out') return null;
  const ask = async (on: boolean) => {
    setBusy(true);
    setProblem(false);
    await askForHelp(on).catch(() => setProblem(true));
    setBusy(false);
  };
  return (
    <div role="status" className="ml-auto flex shrink-0 items-center gap-3 text-[14px]">
      {problem && <span>Not sent. Raise your hand instead.</span>}
      {state.help && <Status kind="active">Help is on its way</Status>}
      <button type="button" disabled={busy} onClick={() => ask(!state.help)} className="h-7 rounded-control border border-ink px-2.5 font-medium hover:bg-ink hover:text-paper disabled:opacity-60">
        {state.help ? 'Cancel' : 'Need help?'}
      </button>
    </div>
  );
}

function Connection() {
  const online = useOnline();
  const { state, link } = useStudent();
  const offline = useOffline();
  return (
    <div className={`flex shrink-0 items-center gap-5 ${state ? '' : 'ml-auto'}`}>
      {offline.kind === 'saving' && <Status kind="standby">Saving for offline {offline.percent}%</Status>}
      {offline.kind === 'ready' && <Status kind="success">Ready for offline use</Status>}
      {offline.kind === 'stalled' && <Status kind="warning">Offline copy incomplete</Status>}
      {state && link === 'signed-out' ? (
        <Link href="/">
          <Status kind="warning">Signed out. Rejoin</Status>
        </Link>
      ) : link === 'offline' || !online ? (
        <Status kind="warning">Offline</Status>
      ) : (
        <Status kind="ready">Online</Status>
      )}
    </div>
  );
}

function NotFound() {
  return (
    <main className="mx-auto max-w-[1680px] px-5 pt-12">
      <h1 className="text-[32px]">There is no page here</h1>
      <p className="mb-6 mt-3">The address may be mistyped.</p>
      <LinkButton href="/" variant="primary">
        Go to the Engineer Console
      </LinkButton>
    </main>
  );
}
