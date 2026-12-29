import { useEffect, useState, type ReactNode } from 'react';
import { Choice } from '../components/Choice';
import { Link } from '../router';
import { usePlaying, type Player } from '../viz/player';
import type { DemoInfo } from './demo-library';

export type DetailMode = 'visual' | 'engineering';

interface Toggle {
  name: string;
  on: boolean;
  set: (on: boolean) => void;
}

interface Props {
  demo: DemoInfo;
  player: Player;
  mode: DetailMode;
  setMode: (m: DetailMode) => void;
  toggles: Toggle[];
  onReset: () => void;
  plot: ReactNode;
  controls: ReactNode;
  readouts: ReactNode;
  /** Shown only in Engineering mode. */
  equations: ReactNode;
  graph?: ReactNode;
  assumptions: string;
}

/** Shared frame for every demonstration, sized to be read from the back of the room. */
export function DemoFrame({ demo, player, mode, setMode, toggles, onReset, plot, controls, readouts, equations, graph, assumptions }: Props) {
  const playing = usePlaying(player);
  const [speed, setSpeed] = useState(player.speed);
  const detailed = mode === 'engineering';
  const zoom = useScreenZoom();

  useEffect(() => {
    document.title = demo.name;
  }, [demo.name]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey || (e.target as HTMLElement).closest('input, button, a, select')) return;
      if (e.key === ' ') player.toggle();
      else if (e.key === 'r') onReset();
      else if (e.key === 'm') setMode(detailed ? 'visual' : 'engineering');
      else if (e.key === 'f') toggleFullScreen();
      else return;
      e.preventDefault();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const button = 'h-11 rounded-control border border-ink px-5 text-[20px] hover:bg-ink hover:text-paper';
  return (
    <div className="flex min-h-[600px] flex-col" style={{ zoom, height: `calc(100dvh / ${zoom})` }}>
      <header className="flex shrink-0 items-center gap-5 border-b border-ink px-5 py-2.5">
        <Link href="/demos" className="text-[20px]">
          ← All
        </Link>
        <h1 className="flex-1 text-[30px]">{demo.name}</h1>
        <Choice
          large
          label="Detail"
          value={mode}
          options={[
            { value: 'visual', name: 'Visual' },
            { value: 'engineering', name: 'Engineering' },
          ]}
          onChange={setMode}
        />
        <button type="button" className={button} onClick={toggleFullScreen}>
          Full screen
        </button>
      </header>

      <main className="grid min-h-0 flex-1 grid-cols-[minmax(0,1fr)_440px] gap-4 p-4">
        <div className="flex min-h-0 flex-col gap-3">
          <section aria-label="Demonstration" className="on-graphite relative flex min-h-0 flex-1 flex-col rounded-panel bg-graphite text-instrument-text">
            {plot}
            <p className="absolute bottom-2 left-4 text-[16px] text-instrument-2">{assumptions}</p>
          </section>
          {detailed && (
            <section aria-label="Engineering detail" className="flex h-[200px] shrink-0 gap-6 border-t border-ink pt-2">
              <div className="min-w-0 flex-1 space-y-1.5 text-[20px] leading-7">{equations}</div>
              {graph && <div className="flex w-[52%] flex-col">{graph}</div>}
            </section>
          )}
        </div>
        <div className="min-h-0 overflow-y-auto">
          <div className="projection flex flex-col gap-3 px-4">
            {controls}
            <dl className="on-graphite grid grid-cols-2 gap-x-3 gap-y-2.5 rounded-panel bg-graphite px-3 py-2.5 text-instrument-text">{readouts}</dl>
          </div>
        </div>
      </main>

      <footer className="flex shrink-0 flex-wrap items-center gap-x-5 gap-y-2 border-t border-rule px-5 py-2.5">
        <button type="button" className={`${button} w-28 bg-ink text-paper`} onClick={player.toggle}>
          {playing ? 'Pause' : 'Play'}
        </button>
        <button type="button" className={button} onClick={onReset}>
          Reset
        </button>
        <Choice
          large
          label="Animation speed"
          value={speed}
          options={[0.25, 0.5, 1, 2, 4].map((value) => ({ value, name: `${value === 0.25 ? '¼' : value === 0.5 ? '½' : value}×` }))}
          onChange={(v) => {
            player.speed = v;
            setSpeed(v);
          }}
        />
        {toggles.map((t) => (
          <label key={t.name} className="flex items-center gap-2 text-[20px]">
            <input type="checkbox" className="size-5 accent-ink" checked={t.on} onChange={(e) => t.set(e.target.checked)} />
            {t.name}
          </label>
        ))}
      </footer>
    </div>
  );
}

/** Designed at 1280 × 720 and enlarged to fill bigger screens, so text is as readable on any projector. */
export function useScreenZoom(height = 700): number {
  const read = () => Math.max(1, Math.floor(Math.min(window.innerWidth / 1280, window.innerHeight / height) * 100) / 100);
  const [zoom, setZoom] = useState(read);
  useEffect(() => {
    const update = () => setZoom(read());
    window.addEventListener('resize', update);
    return () => window.removeEventListener('resize', update);
  }, []);
  return zoom;
}

export function toggleFullScreen() {
  if (document.fullscreenElement) void document.exitFullscreen();
  else void document.documentElement.requestFullscreen?.().catch(() => {});
}

/** An equation, with its live value if there is one. */
export function Eq({ children, value }: { children: ReactNode; value?: ReactNode }) {
  return (
    <p className="font-mono">
      {children}
      {value !== undefined && <span className="font-medium whitespace-nowrap text-orange-text"> = {value}</span>}
    </p>
  );
}

