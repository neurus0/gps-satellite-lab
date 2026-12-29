import { LABS } from '@lab/sim';
import { useState, type ReactNode } from 'react';
import { LinkButton } from '../components/Button';
import { Calculator, type Constant } from '../components/Calculator';
import { Choice } from '../components/Choice';
import { LabPatch } from '../components/LabPatch';
import { Status, StatusIcon, type StatusKind } from '../components/Status';
import { useStudent } from '../student/student';
import { useSession } from './session';

export type Mode = 'missions' | 'free';

export function Closed() {
  const { lab } = useSession();
  return (
    <main className="mx-auto max-w-[1680px] px-5 pt-12">
      <LabPatch lab={lab} size={120} />
      <h1 className="mt-5 text-[40px]">This laboratory has closed</h1>
      <p className="mb-6 mt-3">Your attempts are saved. The instructor will say what comes next.</p>
      <LinkButton href="/">Engineer Console</LinkButton>
    </main>
  );
}

/** The page of a lab: title, missions, then whatever the lab shows. Fits the screen without scrolling. */
export function LabShell({ title, names, current, passed, onPick, mode, onMode, children }: {
  title: string;
  names: Record<number, { name: string }>;
  current: number;
  passed: Partial<Record<number, true>>;
  onPick: (id: number) => void;
  mode: Mode;
  onMode: (m: Mode) => void;
  children: ReactNode;
}) {
  const { lab, instructor, closed } = useSession();
  const { missions, core } = LABS.find((l) => l.id === lab)!;
  return (
    <main className="mx-auto flex h-[calc(var(--screen,100dvh)-48px)] min-h-[560px] w-full max-w-[1680px] flex-col gap-3 px-5 pb-4 pt-3 short:gap-2 short:pb-2.5 short:pt-2 max-lg:h-auto">
      <div className="flex shrink-0 flex-wrap items-end justify-between gap-x-4 gap-y-2">
        <h1 className="flex items-center gap-2.5 text-[28px]">
          <LabPatch lab={lab} size={34} />
          {title}
        </h1>
        {mode === 'missions' && (
          <nav aria-label="Missions" className="flex items-end gap-1">
            {missions.map((id) => (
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
                {names[id]!.name}
                {!core.includes(id) && <span className="text-[13px] text-ink-2">(extra)</span>}
              </button>
            ))}
          </nav>
        )}
        {closed && <Status kind="locked">Submissions closed</Status>}
        {instructor && (
          <Choice
            label="Mode"
            value={mode}
            options={[
              { value: 'missions', name: 'Missions' },
              { value: 'free', name: 'Free play' },
            ]}
            onChange={onMode}
          />
        )}
      </div>
      {children}
    </main>
  );
}

export function Strip({ label, text, items = [], children }: { label: string; text: string; items?: { name: string; value: string }[]; children?: ReactNode }) {
  return (
    <section aria-label={label} className="flex shrink-0 flex-wrap items-center justify-between gap-x-10 gap-y-2 border-y border-rule py-2.5 short:py-1">
      <p className="max-w-[76ch] flex-1 basis-[380px]">{text}</p>
      {children}
      {items.length > 0 && (
        <dl className="flex gap-8">
          {items.map((g) => (
            <div key={g.name}>
              <dt className="label text-ink-2">{g.name}</dt>
              <dd className="num text-[18px] leading-6">{g.value}</dd>
            </div>
          ))}
        </dl>
      )}
    </section>
  );
}

/** What went wrong, on graphite: an icon and words, never colour alone. */
export function Miss({ title, kind = 'failure', lines }: { title: string; kind?: StatusKind; lines: string[] }) {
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
export function Confirmation({ mission }: { mission: number }) {
  const { progress, instructor } = useSession();
  const verdict = progress.latest[mission]?.verdict;
  const { link } = useStudent();
  if (instructor) return null;
  return (
    <div className="mt-2">
      {!verdict && (
        <Status kind="standby" dark>
          Provisional{link !== 'online' && '. Will send when online'}
        </Status>
      )}
      {verdict?.accepted && (
        <Status kind={verdict.passed ? 'success' : 'failure'} dark>
          {verdict.passed ? `Confirmed${verdict.late ? ', late' : ''}` : 'Not confirmed. Try it again'}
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

/** Hints and calculator share one space, so both fit on a small laptop. Pass no hints for Free play. */
export function Tools({ mission, hints, constants, example }: { mission: number; hints?: readonly string[]; constants?: Constant[]; example?: string }) {
  const [tab, setTab] = useState<'hints' | 'calculator'>(hints ? 'hints' : 'calculator');
  const tabStyle = 'h-8 border-b-2 border-transparent text-[16px] font-medium text-ink-2-panel hover:text-ink aria-pressed:border-orange aria-pressed:text-ink';
  return (
    <section aria-label="Help" className="mt-1 border-t border-rule pt-1.5 short:pt-0">
      <div className="mb-2 flex gap-5 short:mb-1">
        {hints && (
          <button type="button" className={tabStyle} aria-pressed={tab === 'hints'} onClick={() => setTab('hints')}>
            Hints
          </button>
        )}
        <button type="button" className={tabStyle} aria-pressed={tab === 'calculator'} onClick={() => setTab('calculator')}>
          Calculator
        </button>
      </div>
      {hints && (
        <div hidden={tab !== 'hints'}>
          <Hints mission={mission} hints={hints} />
        </div>
      )}
      <div hidden={tab !== 'calculator'}>
        <Calculator constants={constants} example={example} />
      </div>
    </section>
  );
}

function Hints({ mission, hints }: { mission: number; hints: readonly string[] }) {
  const { progress, instructor, openHint } = useSession();
  const opened = progress.hints[mission] ?? 0;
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
            disabled={!instructor && n > opened + 1}
            onClick={() => {
              if (n > opened) openHint(mission, n);
              setShown(shown === n ? 0 : n);
            }}
            className="num h-8 w-9 rounded-control border border-ink text-[14px] hover:bg-paper aria-pressed:bg-ink aria-pressed:text-paper disabled:border-rule disabled:text-ink-2-panel disabled:hover:bg-transparent"
          >
            {n}
          </button>
        ))}
      </div>
      <p className="mt-2 min-h-[63px] text-[15px] leading-[21px] short:mt-1" aria-live="polite">
        {shown > 0 ? hints[shown - 1] : <span className="text-ink-2-panel">Stuck? Open them in order, one at a time.</span>}
      </p>
    </>
  );
}
