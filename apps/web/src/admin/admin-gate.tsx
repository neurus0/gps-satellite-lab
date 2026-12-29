import { useEffect, useState, type FormEvent, type ReactNode } from 'react';
import { api, Refused } from '../api';
import { Button } from '../components/Button';
import { Problem, TextField } from '../components/Field';
import { NightSky } from '../viz/NightSky';

/** Shows its content only to a signed-in instructor. Keep this file's name: admin-* stays out of student downloads. */
export function AdminGate({ title, worksOffline = false, children }: { title: string; /** Demonstrations must run with no network. */ worksOffline?: boolean; children: ReactNode }) {
  const [access, setAccess] = useState<'checking' | 'in' | 'out' | 'unreachable'>('checking');
  const check = () => {
    setAccess('checking');
    api('/admin/session').then(
      () => setAccess('in'),
      (e) => setAccess(e instanceof Refused ? 'out' : worksOffline ? 'in' : 'unreachable'),
    );
  };
  useEffect(check, []);
  if (access === 'in') return children;
  if (access === 'checking') return <p className="p-8">Checking your sign-in…</p>;
  return (
    <main className="relative min-h-dvh overflow-hidden px-[8vw] py-[14vh]">
      <NightSky className="pointer-events-none absolute inset-y-0 right-0 h-full w-[62%] max-lg:hidden" />
      <div className="relative">
      <h1 className="text-[64px] leading-none">{title}</h1>
      <div className="stripe mt-6 w-[200px]" />
      {access === 'out' ? (
        <SignIn onDone={() => setAccess('in')} />
      ) : (
        <>
          <p className="mb-5 mt-3">The server can’t be reached. Check your connection.</p>
          <Button variant="primary" onClick={check}>
            Try again
          </Button>
        </>
      )}
      </div>
    </main>
  );
}

function SignIn({ onDone }: { onDone: () => void }) {
  const [password, setPassword] = useState('');
  const [problem, setProblem] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setProblem(null);
    try {
      await api('/admin/login', { password });
      onDone();
    } catch (error) {
      setProblem((error as Error).message);
      setBusy(false);
    }
  };
  return (
    <form onSubmit={submit} className="mt-6 max-w-[380px] space-y-4">
      <TextField label="Instructor password" type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} />
      <Problem>{problem}</Problem>
      <Button type="submit" variant="primary" disabled={busy}>
        {busy ? 'Signing in…' : 'Sign in'}
      </Button>
    </form>
  );
}
