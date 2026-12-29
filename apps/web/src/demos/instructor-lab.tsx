import type { LabId } from '@lab/sim';
import type { CSSProperties } from 'react';
import { Button } from '../components/Button';
import { LAB_VIEWS } from '../labs';
import { SessionProvider, useInstructorSession } from '../labs/session';
import { BACKUP, Link } from '../router';
import { toggleFullScreen, useScreenZoom } from './DemoFrame';

/** A student lab for the instructor: Free play, every hint, and nothing sent or saved. */
export function InstructorLab({ lab }: { lab: LabId }) {
  const zoom = useScreenZoom(800);
  const session = useInstructorSession(lab);
  const View = LAB_VIEWS[lab];
  return (
    <div style={{ zoom, '--screen': `calc(100dvh / ${zoom})` } as CSSProperties}>
      <header>
        <div className="mx-auto flex h-[42px] max-w-[1680px] items-center gap-6 px-5">
          {BACKUP ? <Link href="/demos">← All labs and demonstrations</Link> : <Link href="/admin">← Mission Control</Link>}
          <p className="flex-1 text-right text-ink-2">Instructor copy. Nothing here is recorded.</p>
          <Button className="h-8!" onClick={toggleFullScreen}>
            Full screen
          </Button>
        </div>
        <div className="stripe" />
      </header>
      <SessionProvider value={session}>
        <View />
      </SessionProvider>
    </div>
  );
}
