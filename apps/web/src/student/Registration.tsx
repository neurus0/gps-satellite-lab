import { useEffect, useState, type FormEvent } from 'react';
import { Refused } from '../api';
import { Button } from '../components/Button';
import { Choice } from '../components/Choice';
import { Problem, SelectField, TextField } from '../components/Field';
import { OrbitHeights } from '../viz/OrbitHeights';
import { register, rejoin, useStudent, confirmCodeSaved, type Details } from './student';

/** Shown in the registration form. Confirmed by the instructor. */
const BRANCHES = ['Computer Science', 'Information Technology', 'Electronics and Computer Science', 'Electronics and Telecommunication', 'Mechanical', 'Automobile'];
const YEARS = ['First Year', 'Second Year', 'Third Year', 'Final Year', 'Other'];

export function Registration() {
  const { link, rejoinCode } = useStudent();
  // A laptop that was signed in before only needs to rejoin.
  const returning = link === 'signed-out' && rejoinCode !== null;
  const [mode, setMode] = useState<'new' | 'back'>(returning ? 'back' : 'new');

  useEffect(() => {
    document.title = 'Register';
  }, []);

  return (
    <main className="mx-auto grid w-full max-w-[1680px] grid-cols-12 gap-6 px-5 pb-8 pt-8 short:pt-5 max-lg:block max-lg:space-y-8">
      <div className="col-span-5 pr-6">
        <p className="label text-amber-text">Alegria 2027, Satellite and GPS workshop</p>
        <h1 className="mt-2 text-[52px] leading-[1.02] short:text-[38px]">{mode === 'new' ? 'Join the ground crew' : 'Welcome back, engineer'}</h1>
        <p className="mt-2 text-[18px] short:hidden">{mode === 'new' ? 'Register here. Then launch satellites, find a hidden receiver and hunt a faulty clock.' : 'Enter your code to carry on where you stopped.'}</p>
        {returning && <p className="mt-3">This laptop has been signed out. Rejoin to carry on where you stopped.</p>}
        <div className="mb-5 mt-5 flex">
          <Choice
            label="Registration"
            value={mode}
            options={[
              { value: 'new', name: 'New here' },
              { value: 'back', name: 'Already registered' },
            ]}
            onChange={setMode}
          />
        </div>
        {mode === 'new' ? <NewForm onBack={() => setMode('back')} /> : <BackForm />}
      </div>
      <OrbitHeights className="col-span-7" />
    </main>
  );
}

/** Runs one request at a time and keeps the reason it failed. */
function useRequest() {
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const run = async (work: () => Promise<void>, onRefused?: (code: string) => boolean) => {
    setBusy(true);
    setProblem(null);
    try {
      await work();
    } catch (e) {
      if (!(e instanceof Refused && onRefused?.(e.code))) setProblem((e as Error).message);
      setBusy(false);
    }
  };
  return { busy, problem, run };
}

function NewForm({ onBack }: { onBack: () => void }) {
  const [details, setDetails] = useState<Details>(() => ({ name: '', branch: '', year: '', eventCode: new URLSearchParams(window.location.search).get('code') ?? '' }));
  const [exists, setExists] = useState(false);
  const { busy, problem, run } = useRequest();
  const change = (part: Partial<Details>) => {
    setExists(false);
    setDetails((d) => ({ ...d, ...part }));
  };
  const send = (confirmNew: boolean) => run(() => register(details, confirmNew), (code) => (code === 'exists' ? (setExists(true), true) : false));
  const submit = (e: FormEvent) => {
    e.preventDefault();
    void send(false);
  };
  return (
    <form onSubmit={submit} className="space-y-4 short:space-y-2.5">
      <TextField label="Full name" required maxLength={80} autoComplete="name" value={details.name} onChange={(e) => change({ name: e.target.value })} />
      <div className="grid grid-cols-2 gap-4">
        <SelectField label="Branch" required empty="Choose" options={BRANCHES} value={details.branch} onChange={(e) => change({ branch: e.target.value })} />
        <SelectField label="Year" required empty="Choose" options={YEARS} value={details.year} onChange={(e) => change({ year: e.target.value })} />
      </div>
      <TextField
        label="Event code" note="It is on the screen at the front." required maxLength={20} autoComplete="off" autoCapitalize="characters" spellCheck={false}
        value={details.eventCode} onChange={(e) => change({ eventCode: e.target.value })}
      />
      <Problem>{problem}</Problem>
      {exists ? (
        <div role="alert" className="border-l-4 border-amber bg-paper-2 px-4 py-3">
          <p className="font-medium">Have you already registered?</p>
          <p className="mt-1">Someone with this name, branch and year is on the list.</p>
          <div className="mt-3 flex gap-3">
            <Button variant="primary" onClick={onBack}>
              Yes, rejoin
            </Button>
            <Button disabled={busy} onClick={() => void send(true)}>
              No, that’s someone else
            </Button>
          </div>
        </div>
      ) : (
        <Button type="submit" variant="primary" disabled={busy}>
          {busy ? 'Registering…' : 'Register'}
        </Button>
      )}
    </form>
  );
}

function BackForm() {
  const [code, setCode] = useState(useStudent().rejoinCode ?? '');
  const { busy, problem, run } = useRequest();
  const submit = (e: FormEvent) => {
    e.preventDefault();
    void run(() => rejoin(code));
  };
  return (
    <form onSubmit={submit} className="space-y-4">
      <TextField
        label="Rejoin code" note="Eight letters and numbers. Lost it? The instructor can give you a new one." required maxLength={20} autoComplete="off" autoCapitalize="characters" spellCheck={false}
        value={code} onChange={(e) => setCode(e.target.value)}
      />
      <Problem>{problem}</Problem>
      <Button type="submit" variant="primary" disabled={busy}>
        {busy ? 'Rejoining…' : 'Rejoin'}
      </Button>
    </form>
  );
}

/** Shown once, straight after registering. */
export function SaveYourCode() {
  const { state, rejoinCode } = useStudent();
  return (
    <main className="mx-auto w-full max-w-[1680px] px-5 pt-12 short:pt-6">
      <h1 className="text-[52px] leading-none">Welcome aboard, {state!.me.name}</h1>
      <p className="mt-3 max-w-[56ch]">Take a photo of this screen. If your laptop restarts or you change to another one, the rejoin code brings your work back.</p>
      <dl className="on-graphite my-7 inline-grid grid-cols-2 gap-x-16 rounded-panel bg-graphite px-8 py-6 text-instrument-text">
        <dt className="label text-instrument-2">Engineer ID</dt>
        <dt className="label text-instrument-2">Rejoin code</dt>
        <dd className="num mt-1 text-[40px] leading-[52px]">{state!.me.engineerId}</dd>
        <dd className="num mt-1 text-[40px] leading-[52px]">
          {rejoinCode!.slice(0, 4)} {rejoinCode!.slice(4)}
        </dd>
      </dl>
      <div>
        <Button variant="primary" onClick={confirmCodeSaved}>
          I have saved my code
        </Button>
      </div>
    </main>
  );
}
