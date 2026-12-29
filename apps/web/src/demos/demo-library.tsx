import { LABS } from '@lab/sim';
import { useEffect, type ComponentType, type ReactNode } from 'react';
import { AdminGate } from '../admin/admin-gate';
import { LinkButton } from '../components/Button';
import { LabPatch } from '../components/LabPatch';
import { Link } from '../router';
import { InstructorLab } from './instructor-lab';
import { KeplerFirst, KeplerSecond, KeplerThird } from './kepler';
import NewtonsCannon from './NewtonsCannon';
import OrbitComparison from './OrbitComparison';
import Trilateration from './Trilateration';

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
  { id: 'D06', name: 'Orbit Comparison', shows: 'What LEO, MEO and GEO trade against each other.', view: OrbitComparison },
  { id: 'D12', name: 'GPS Trilateration', shows: 'One circle, two, three: then a wrong clock spoils it, and one more satellite fixes it.', view: Trilateration },
];

export default function DemoLibrary({ id }: { id?: string }) {
  const demo = DEMOS.find((d) => d.id === id);
  const lab = LABS.find((l) => l.id === id);
  return (
    <AdminGate title="Labs and demonstrations" worksOffline>
      {lab ? <InstructorLab key={lab.id} lab={lab.id} /> : demo ? <demo.view key={demo.id} demo={demo} /> : <DemoList />}
    </AdminGate>
  );
}

function DemoList() {
  useEffect(() => {
    document.title = 'Labs and demonstrations';
  }, []);
  return (
    <main className="mx-auto max-w-[1100px] px-6 py-10">
      <div className="flex items-end justify-between">
        <h1 className="text-[52px] leading-none">Labs and demonstrations</h1>
        <LinkButton href="/admin">Mission Control</LinkButton>
      </div>
      <List title="Student labs, with free play">
        {LABS.map((l) => (
          <Row key={l.id} id={l.id} code={<LabPatch lab={l.id} size={56} />} name={l.name} shows="The same lab the students use, plus free play and every hint. Nothing is recorded." />
        ))}
      </List>
      <List title="Demonstrations">
        {DEMOS.map((d) => (
          <Row key={d.id} id={d.id} code={d.id} name={d.name} shows={d.shows} />
        ))}
      </List>
      <p className="mt-6 text-ink-2">In a demonstration: Space plays or pauses, R resets, M switches between Visual and Engineering, F fills the screen.</p>
    </main>
  );
}

const List = ({ title, children }: { title: string; children: ReactNode }) => (
  <section className="mt-8">
    <h2 className="mb-2 text-[20px]">{title}</h2>
    <ul className="border-t-2 border-ink">{children}</ul>
  </section>
);

const Row = ({ id, code, name, shows }: { id: string; code: ReactNode; name: string; shows: string }) => (
  <li className="border-b border-rule">
    <Link href={`/demos/${id}`} className="grid grid-cols-[72px_1fr] items-baseline gap-y-1 px-2 py-4 hover:bg-paper-2">
      <span className="num row-span-2 self-center text-[18px] text-ink-2">{code}</span>
      <span className="font-heading text-[24px] font-medium tracking-tight">{name}</span>
      <span className="col-start-2 text-[18px]">{shows}</span>
    </Link>
  </li>
);
