import { distanceKm, hdop, noise, randomFrom, solvePosition, type Beacon, type Point } from '@lab/sim';
import { useMemo, useState } from 'react';
import { Button } from '../../components/Button';
import { Choice } from '../../components/Choice';
import { format } from '../../components/numeric';
import { Panel, Readout } from '../../components/Panel';
import { SliderField } from '../../components/SliderField';
import { Strip } from '../shared';
import { PositionMap } from './PositionMap';

const BEACONS: Beacon[] = [
  { name: 'A', xKm: 15, yKm: 20 },
  { name: 'B', xKm: 85, yKm: 25 },
  { name: 'C', xKm: 45, yKm: 90 },
  { name: 'D', xKm: 92, yKm: 80 },
  { name: 'E', xKm: 8, yKm: 68 },
];
const FEW = ['', 'One distance: anywhere on the circle.', 'Two distances: two places fit.'];

/** Instructor only: move the receiver and watch what the measurements say. */
export function PositionFree() {
  const [count, setCount] = useState(3);
  const [truth, setTruth] = useState<Point>({ xKm: 52, yKm: 45 });
  const [sigmaKm, setSigma] = useState(0);
  const [extraKm, setExtra] = useState(0);
  const [draw, setDraw] = useState(1);
  const errors = useMemo(() => {
    const random = randomFrom(`free/${draw}`);
    return BEACONS.map(() => noise(random, 1, 2));
  }, [draw]);

  const beacons = BEACONS.slice(0, count);
  const measured = beacons.map((b, i) => Math.max(0, distanceKm(b, truth) + sigmaKm * errors[i]! + (i === 0 ? extraKm : 0)));
  const best = count >= 3 ? solvePosition(beacons, measured) : null;
  return (
    <>
      <Strip label="Free play" text={`Nothing is graded here. Click the map to move the receiver. ${FEW[count] ?? 'Three or more distances: one best estimate.'}`} />
      <div className="grid min-h-0 flex-1 grid-cols-12 gap-4 max-lg:block max-lg:space-y-4">
        <Panel dark label="Map from above" aside={<span className="label">To scale</span>} className="col-span-8 max-lg:h-[560px]">
          <div className="relative flex min-h-0 flex-1 flex-col">
            <PositionMap beacons={beacons} measured={measured} truth={truth} marker={best} markerName="Best estimate" onPlace={setTruth} />
            <p className="absolute bottom-3 left-4 w-[200px] text-[13px] leading-[18px] text-instrument-2">Teaching model: flat, 2D, fixed beacons, perfect clocks.</p>
          </div>
          <dl className="grid shrink-0 grid-cols-4 gap-4 border-t border-graphite-line px-4 py-3 short:py-1.5">
            <Readout label="True position" value={`${format(truth.xKm, 1)}, ${format(truth.yKm, 1)}`} unit="km" />
            <Readout label="Best estimate" value={best && `${format(best.xKm, 1)}, ${format(best.yKm, 1)}`} unit="km" />
            <Readout label="Position error" value={best && format(distanceKm(best, truth), 2)} unit="km" />
            <Readout label="Geometry, HDOP" value={count >= 2 ? format(hdop(beacons, truth), 2) : null} />
          </dl>
        </Panel>
        <Panel label="Signals" className="col-span-4">
          <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto px-4 pb-3 pt-2">
            <div className="flex items-center justify-between gap-3">
              <span className="font-medium">Beacons</span>
              <Choice label="Beacons" value={count} onChange={setCount} options={[1, 2, 3, 4, 5].map((v) => ({ value: v, name: String(v) }))} />
            </div>
            <SliderField label="Random range error, σ" unit="km" min={0} max={5} step={0.1} decimals={1} minor={0.5} marks={[0, 1, 2, 3, 4, 5]} value={sigmaKm} onChange={setSigma} />
            <SliderField label="Beacon A reads too far by" unit="km" min={0} max={20} step={0.5} decimals={1} minor={2.5} marks={[0, 5, 10, 15, 20]} value={extraKm} onChange={setExtra} />
            <div className="flex gap-3">
              <Button className="flex-1" disabled={sigmaKm === 0} onClick={() => setDraw((d) => d + 1)}>
                New random errors
              </Button>
              <Button
                onClick={() => {
                  setCount(3);
                  setTruth({ xKm: 52, yKm: 45 });
                  setSigma(0);
                  setExtra(0);
                }}
              >
                Reset
              </Button>
            </div>
            <table className="text-[15px]">
              <thead>
                <tr className="border-b border-ink text-left">
                  <th className="label pb-1">Beacon</th>
                  <th className="label pb-1 text-right">Distance</th>
                  <th className="label pb-1 text-right">Signal time</th>
                </tr>
              </thead>
              <tbody className="num">
                {beacons.map((b, i) => (
                  <tr key={b.name} className="border-b border-rule">
                    <td>{b.name}</td>
                    <td className="text-right">{format(measured[i]!, 2)} km</td>
                    <td className="text-right">{format(measured[i]! / 0.299792458, 2)} µs</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Panel>
      </div>
    </>
  );
}
