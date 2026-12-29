import { LABS, type LabId } from '@lab/sim';
import { useEffect, type ComponentType, type ReactNode } from 'react';
import { AdminGate } from '../admin/admin-gate';
import { LinkButton } from '../components/Button';
import { LabPatch } from '../components/LabPatch';
import { BACKUP, Link } from '../router';
import { InstructorLab } from './instructor-lab';
import { KeplerFirst, KeplerSecond, KeplerThird } from './kepler';
import LinkBudget from './LinkBudget';
import MessageRelay from './MessageRelay';
import Multipath from './Multipath';
import NewtonsCannon from './NewtonsCannon';
import OrbitComparison from './OrbitComparison';
import Relativity from './Relativity';
import SatelliteGeometry from './SatelliteGeometry';
import SatelliteParts from './SatelliteParts';
import SignalTravel from './SignalTravel';
import Trilateration from './Trilateration';
import UplinkDownlink from './UplinkDownlink';

export interface DemoInfo {
  id: string;
  name: string;
  shows: string;
}
export interface DemoProps {
  demo: DemoInfo;
}

const DEMOS: (DemoInfo & { view: ComponentType<DemoProps> })[] = [
  { id: 'D01', name: 'Newton’s Cannon', shows: 'Fire faster and faster: it falls, then orbits, then escapes.', view: NewtonsCannon },
  { id: 'D02', name: 'Kepler’s First Law', shows: 'Orbits are ellipses, with Earth at a focus and not at the centre.', view: KeplerFirst },
  { id: 'D03', name: 'Kepler’s Second Law', shows: 'Equal areas in equal times, so satellites speed up near Earth.', view: KeplerSecond },
  { id: 'D04', name: 'Kepler’s Third Law', shows: 'Bigger orbits take longer, and T² grows with a³.', view: KeplerThird },
  { id: 'D05', name: 'Satellite Subsystems', shows: 'What each part does, and what happens when it fails.', view: SatelliteParts },
  { id: 'D06', name: 'Orbit Comparison', shows: 'What LEO, MEO and GEO trade against each other.', view: OrbitComparison },
  { id: 'D07', name: 'Signal Propagation', shows: 'Radio is fast, but not instant. Frequency changes the wave, never its speed.', view: SignalTravel },
  { id: 'D08', name: 'Uplink and Downlink', shows: 'Up on one frequency, down on another, and why.', view: UplinkDownlink },
  { id: 'D09', name: 'Message Relay', shows: 'Type a message and see how long space makes you wait.', view: MessageRelay },
  { id: 'D10', name: 'RF Link Budget', shows: 'Follow a signal’s power across space. Will it be heard?', view: LinkBudget },
  { id: 'D12', name: 'GPS Trilateration', shows: 'One circle, two, three: then a wrong clock spoils it, and one more satellite fixes it.', view: Trilateration },
  { id: 'D13', name: 'Satellite Geometry', shows: 'Same signals, different sky: why spread-out satellites are better.', view: SatelliteGeometry },
  { id: 'D14', name: 'Multipath', shows: 'An echo off a building travels further and fools the receiver.', view: Multipath },
  { id: 'D15', name: 'Relativity and GPS', shows: 'Einstein in your phone: clocks in orbit run about 38 µs a day fast.', view: Relativity },
];

const LAB_ABOUT: Record<LabId, string> = {
  orbits: 'Release a satellite and choose its speed and angle.',
  positioning: 'Find a hidden receiver from distances and signal times.',
  timing: 'Find the satellite with the wrong clock.',
};

export default function DemoLibrary({ id }: { id?: string }) {
  return (
    <AdminGate title="Demonstrations" worksOffline>
      <Library id={id} />
    </AdminGate>
  );
}

export function Library({ id }: { id?: string }) {
  const demo = DEMOS.find((d) => d.id === id);
  const lab = LABS.find((l) => l.id === id);
  if (lab) return <InstructorLab key={lab.id} lab={lab.id} />;
  return demo ? <demo.view key={demo.id} demo={demo} /> : <DemoList />;
}

function DemoList() {
  useEffect(() => {
    document.title = 'Demonstrations';
  }, []);
  return (
    <main className="mx-auto max-w-[1100px] px-6 py-10">
      <div className="flex items-end justify-between">
        <h1 className="text-[52px] leading-none">{BACKUP ? 'Labs and demonstrations' : 'Demonstrations'}</h1>
        {!BACKUP && <LinkButton href="/admin">Mission Control</LinkButton>}
      </div>
      {/* Online, the labs open from Mission Control. The backup has no Mission Control. */}
      {BACKUP && (
        <>
          <p className="mt-4 max-w-[70ch]">
            This is the no-internet backup, made on {import.meta.env.VITE_MADE}. Nothing is recorded. Do the labs together on the projector.
          </p>
          <ul aria-label="Labs" className="mt-8 border-t-2 border-ink">
            {LABS.map((l) => (
              <Row key={l.id} id={l.id} code={<LabPatch lab={l.id} size={52} />} name={l.name} shows={`${LAB_ABOUT[l.id]} With free play and every hint.`} />
            ))}
          </ul>
        </>
      )}
      <ul className="mt-8 border-t-2 border-ink">
        {DEMOS.map((d) => (
          <Row key={d.id} id={d.id} code={d.id} name={d.name} shows={d.shows} />
        ))}
      </ul>
      <p className="mt-6 text-ink-2">In a demonstration: Space plays or pauses, R resets, M switches between Visual and Engineering, F fills the screen.</p>
    </main>
  );
}

const Row = ({ id, code, name, shows }: { id: string; code: ReactNode; name: string; shows: string }) => (
  <li className="border-b border-rule">
    <Link href={`/demos/${id}`} className="grid grid-cols-[72px_1fr] items-baseline gap-y-1 px-2 py-4 hover:bg-paper-2">
      <span className="num row-span-2 self-center text-[18px] text-ink-2">{code}</span>
      <span className="font-heading text-[24px] font-medium tracking-tight">{name}</span>
      <span className="col-start-2 text-[18px]">{shows}</span>
    </Link>
  </li>
);
