import { useEffect, useState, type ReactNode } from 'react';
import { NightSky } from '../viz/NightSky';
import { holdPlayers } from '../viz/player';
import { minutesLeft } from '../time';
import { useStudent } from './student';

/** Covers the page while the instructor wants everyone's eyes. Work underneath is paused, not lost, and it always ends by itself. */
export function Attention({ children }: { children: ReactNode }) {
  const { attentionUntil } = useStudent();
  const [now, setNow] = useState(Date.now);
  const leftS = (attentionUntil - now) / 1000;
  // More than five minutes means the laptop's clock was changed. Don't trap the student.
  const on = leftS > 0 && leftS <= 301;
  useEffect(() => {
    setNow(Date.now());
    if (attentionUntil <= Date.now()) return;
    const timer = setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(timer);
  }, [attentionUntil]);
  useEffect(() => {
    holdPlayers(on);
    return () => holdPlayers(false);
  }, [on]);
  return (
    <>
      <div inert={on}>{children}</div>
      {on && (
        <div role="alertdialog" aria-modal="true" aria-labelledby="attention" className="fixed inset-0 z-50 overflow-hidden bg-graphite text-instrument-text">
          <NightSky className="absolute inset-y-0 right-0 h-full w-[54%] max-lg:hidden" />
          <div className="relative flex h-full flex-col justify-center px-[8vw]">
            <p className="label text-[16px]! text-amber">Attention from Mission Control</p>
            <h1 id="attention" className="mt-3 text-[clamp(48px,9vw,128px)] leading-none">
              Eyes on
              <br />
              the front
            </h1>
            <div className="stripe my-6 w-[280px]" />
            <p className="max-w-[44ch] text-[20px]">Your work is paused and safe. This screen goes away when the instructor is ready, or by itself in {minutesLeft(leftS)}.</p>
          </div>
        </div>
      )}
    </>
  );
}
