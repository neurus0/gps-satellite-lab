import { metresOf, nanosecondsOf, noise, pdop, randomFrom, slantDelayM, solveFix } from '@lab/sim';
import { useMemo, useState } from 'react';
import { Button } from '../../components/Button';
import { format } from '../../components/numeric';
import { Panel, Readout } from '../../components/Panel';
import { SliderField } from '../../components/SliderField';
import { ErrorMap, Sky } from './SkyPlots';
import { nameOf, WARM_UPS, type PanelId } from './text';

const SKY = [20, 50, 75, 100, 130, 160];
const signed = (v: number, decimals = 1) => `${v > 0 ? '+' : ''}${format(v, decimals)}`;

/** Students answer one question here before each mission. The instructor can open any panel at any time. */
export function Explore({ panel, onReady }: { panel: PanelId; /** Students only: called when they start the mission. */ onReady?: () => void }) {
  const [receiverUs, setReceiver] = useState(0);
  const [satelliteNs, setSatellite] = useState(0);
  const [reach, setReach] = useState(70);
  const [sigmaM, setSigma] = useState(3);
  const [zenithM, setZenith] = useState(0);
  const [bounceM, setBounce] = useState(0);
  const text = WARM_UPS[panel];

  const sky = panel === 'B' ? [90 - reach, 90 - reach / 3, 90 + reach / 3, 90 + reach] : SKY;
  const errors = sky.map((e, i) =>
    panel === 'A' ? metresOf(receiverUs * 1000) + (i === 1 ? metresOf(satelliteNs) : 0) : panel === 'C' ? slantDelayM(zenithM, e) + (i === 0 ? bounceM : 0) : 0,
  );
  const fix = solveFix(sky, errors)!;
  const unit = useMemo(() => {
    const random = randomFrom('noise');
    return Array.from({ length: 200 }, () => sky.map(() => noise(random, 1, 3)));
  }, [sky.length]);
  const cloud = panel === 'B' ? unit.map((u) => solveFix(sky, u.map((v) => v * sigmaM))!) : undefined;
  const typical = cloud && Math.sqrt(cloud.reduce((s, c) => s + c.xM ** 2 + c.yM ** 2, 0) / cloud.length);

  return (
    <div className="grid min-h-0 flex-1 grid-cols-12 gap-4 max-lg:block max-lg:space-y-4">
      <Panel dark label="Satellites from the side" aside={<span className="label">Directions to scale, distances not</span>} className="col-span-8 max-lg:h-[560px]">
        <div className="relative flex min-h-0 flex-1">
          <Sky elevationsDeg={sky} used={sky.map(() => true)} />
          <ErrorMap fix={cloud ? undefined : fix} cloud={cloud} />
        </div>
        <p className="px-4 pb-2 text-[13px] leading-[18px] text-instrument-2">Model: 2D slice, very distant satellites, small errors. Real GPS is 3D and needs at least 4 satellites.</p>
        <dl className="grid shrink-0 grid-cols-3 gap-4 border-t border-graphite-line px-4 py-3 short:py-1.5">
          {panel === 'B' ? (
            <>
              <Readout symbol label="Range noise, σ" value={format(sigmaM, 1)} unit="m" />
              <Readout label="Typical position error" value={format(typical!, 1)} unit="m" />
              <Readout label="Geometry, PDOP" value={format(pdop(sky), 2)} />
            </>
          ) : (
            <>
              <Readout label="Position error" value={format(Math.hypot(fix.xM, fix.yM), 2)} unit="m" />
              <Readout label="Of that, height" value={signed(fix.yM, 2)} unit="m" />
              <Readout label="Put down to receiver clock" value={signed(nanosecondsOf(fix.clockM) / 1000, 3)} unit="µs" />
            </>
          )}
        </dl>
      </Panel>

      <Panel label={text.name} className="col-span-4">
        <div className="flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto px-4 pb-3 pt-2 short:gap-1">
          {panel === 'A' && (
            <>
              <SliderField label="Receiver clock error" unit="µs" min={-1000} max={1000} step={10} decimals={0} minor={250} marks={[-1000, -500, 0, 500, 1000]} origin={0} value={receiverUs} onChange={setReceiver} />
              <SliderField label="Clock error of S2" unit="ns" min={-500} max={500} step={10} decimals={0} minor={125} marks={[-500, -250, 0, 250, 500]} origin={0} value={satelliteNs} onChange={setSatellite} note="1 µs is 1000 ns." />
            </>
          )}
          {panel === 'B' && (
            <>
              <SliderField label="Spread of satellites" unit="°" min={10} max={75} step={1} decimals={0} minor={5} marks={[10, 25, 40, 55, 75]} value={reach} onChange={setReach} note="Either side of straight up." />
              <SliderField label="Range noise, σ" unit="m" min={0} max={10} step={0.5} decimals={1} minor={1} marks={[0, 2, 4, 6, 8, 10]} value={sigmaM} onChange={setSigma} />
            </>
          )}
          {panel === 'C' && (
            <>
              <SliderField label="Delay straight up" unit="m" min={0} max={10} step={0.5} decimals={1} minor={1} marks={[0, 2, 4, 6, 8, 10]} value={zenithM} onChange={setZenith} />
              <SliderField label="Reflection on S1" unit="m" min={0} max={50} step={1} decimals={0} minor={5} marks={[0, 10, 20, 30, 40, 50]} value={bounceM} onChange={setBounce} />
              <dl className="grid grid-cols-6 text-center">
                {sky.map((e, i) => (
                  <div key={e}>
                    <dt className="label text-ink-2-panel">{nameOf(i)}</dt>
                    <dd className="num text-[14px] leading-5">{format(errors[i]!, 1)}</dd>
                  </div>
                ))}
              </dl>
              <p className="text-center text-[13px] leading-4 text-ink-2-panel">Extra distance, m</p>
            </>
          )}
          {onReady && <Question key={panel} panel={panel} onReady={onReady} />}
        </div>
      </Panel>
    </div>
  );
}

function Question({ panel, onReady }: { panel: PanelId; onReady: () => void }) {
  const { question, options, answer, wrong, right, mission } = WARM_UPS[panel];
  const [picked, setPicked] = useState<number | null>(null);
  const correct = picked === answer;
  return (
    <fieldset className="mt-1 border-t border-rule pt-2 short:mt-0 short:pt-1">
      <legend className="float-left mb-1 w-full font-medium">{question}</legend>
      <div className="clear-both flex flex-wrap gap-2">
        {options.map((o, i) => (
          <button
            key={o} type="button" aria-pressed={picked === i} disabled={correct && i !== answer} onClick={() => setPicked(i)}
            className="rounded-control border border-ink bg-paper px-2.5 py-1 text-[15px] hover:bg-ink hover:text-paper aria-pressed:bg-ink aria-pressed:text-paper disabled:border-rule disabled:bg-paper-2 disabled:text-ink-2-panel"
          >
            {o}
          </button>
        ))}
      </div>
      <p role="status" className={`mt-2 text-[15px] leading-[21px] ${picked !== null && !correct ? 'text-rust-text' : ''}`}>
        {picked !== null && (correct ? right : wrong)}
      </p>
      {correct && (
        <Button variant="primary" className="mt-2 w-full" onClick={onReady}>
          Start Mission {mission}
        </Button>
      )}
    </fieldset>
  );
}
