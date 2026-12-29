import { useState, type ReactNode } from 'react';
import { Button } from '../components/Button';
import { Announcement, Progress, Stamp } from '../components/Messages';
import { Panel, Readout } from '../components/Panel';
import { SliderField } from '../components/SliderField';
import { Status, type StatusKind } from '../components/Status';

const KINDS: StatusKind[] = ['ready', 'active', 'standby', 'locked', 'success', 'warning', 'failure'];

function Row({ name, children }: { name: string; children: ReactNode }) {
  return (
    <section className="grid grid-cols-12 gap-6 border-t border-rule py-6">
      <h2 className="col-span-3 text-[20px]">{name}</h2>
      <div className="col-span-9">{children}</div>
    </section>
  );
}

/** Development only: every shared component with sample content. */
export default function Components() {
  const [speed, setSpeed] = useState(7.67);
  return (
    <main className="mx-auto max-w-[1100px] px-5 py-10">
      <h1 className="mb-8 text-[36px]">Component sheet</h1>
      <Row name="Buttons">
        <div className="flex gap-3">
          <Button variant="primary">Launch</Button>
          <Button>Reset</Button>
          <Button disabled>Submit</Button>
        </div>
      </Row>
      <Row name="Slider and number field">
        <div className="max-w-[420px]">
          <SliderField label="Speed" unit="km/s" min={5} max={12} step={0.01} decimals={2} minor={0.5} marks={[5, 6, 7, 8, 9, 10, 11, 12]} value={speed} onChange={setSpeed} />
        </div>
      </Row>
      <Row name="Statuses">
        <div className="flex flex-wrap gap-6">{KINDS.map((k) => <Status key={k} kind={k}>{k}</Status>)}</div>
        <div className="mt-4 flex flex-wrap gap-6 bg-graphite p-4">{KINDS.map((k) => <Status key={k} kind={k} dark>{k}</Status>)}</div>
      </Row>
      <Row name="Instrument panel">
        <Panel dark label="Telemetry">
          <dl className="grid grid-cols-3 gap-4 p-4">
            <Readout label="Altitude" value="400" unit="km" />
            <Readout label="Delay μ, σ, Δ" value="1.33" unit="μs" />
            <Readout label="Period" value={null} unit="min" />
          </dl>
          <div className="p-4"><Stamp>MISSION COMPLETE</Stamp></div>
        </Panel>
      </Row>
      <Row name="Messages">
        <div className="space-y-5">
          <Announcement from="Mission Control" time="11:15">Sample announcement. Orbital Mechanics is now open.</Announcement>
          <Progress label="Sample download" percent={43} />
        </div>
      </Row>
    </main>
  );
}
