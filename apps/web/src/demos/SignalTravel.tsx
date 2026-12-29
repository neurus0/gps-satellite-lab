import { travelMs, wavelengthM } from '@lab/sim';
import { useEffect, useState } from 'react';
import { Button } from '../components/Button';
import { format } from '../components/numeric';
import { Readout } from '../components/Panel';
import { SliderField } from '../components/SliderField';
import { INK } from '../viz/plot';
import { usePlayer, useTime, type Player } from '../viz/player';
import { DemoFrame, Eq, type DetailMode } from './DemoFrame';
import { Headline, Stage, type Size } from './Stage';
import type { DemoProps } from './demo-library';

const TARGETS = [
  { name: 'Space station', km: 400 },
  { name: 'GPS', km: 20_200 },
  { name: 'GEO', km: 35_786 },
  { name: 'Moon', km: 384_400 },
];
const SHOWN_S = 4;
const timeText = (ms: number) => (ms < 1000 ? { value: format(ms, ms < 10 ? 2 : 0), unit: 'ms' } : { value: format(ms / 1000, 2), unit: 's' });
const lengthText = (m: number) => (m < 1 ? { value: format(m * 100, m < 0.1 ? 1 : 0), unit: 'cm' } : { value: format(m, 2), unit: 'm' });

export default function SignalTravel({ demo }: DemoProps) {
  const player = usePlayer();
  const [mode, setMode] = useState<DetailMode>('visual');
  const [target, setTarget] = useState(2);
  const [ghz, setGhz] = useState(1.5);
  const { name, km } = TARGETS[target]!;
  const ms = travelMs(km);
  const wave = wavelengthM(ghz);
  const slower = SHOWN_S / (ms / 1000);
  const ready = (km: number) => player.load({ rate: travelMs(km) / 1000 / SHOWN_S, endS: travelMs(km) / 1000, stopAtEnd: true });
  useEffect(() => ready(km), [player, km]);
  const send = () => {
    ready(km);
    player.play();
  };
  const track = ({ w, h }: Size) => ({ from: 74, to: w - 84, y: h * 0.36 });
  return (
    <DemoFrame
      demo={demo} player={player} mode={mode} setMode={setMode} toggles={[]}
      onReset={() => {
        setTarget(2);
        setGhz(1.5);
        ready(TARGETS[2]!.km);
      }}
      assumptions={`Shown about ${format(Number(slower.toPrecision(2)))}× slower than real. In a vacuum. The wave below is drawn against a real 1 m.`}
      plot={
        <Stage summary={`A signal takes ${timeText(ms).value} ${timeText(ms).unit} to travel ${format(km)} km. Its waves are ${lengthText(wave).value} ${lengthText(wave).unit} long.`} live={(size) => <Pulse player={player} total={ms / 1000} {...track(size)} />}>
          {(size) => {
            const { from, to, y } = track(size);
            const base = Math.min(size.h * 0.72, size.h - 112);
            const high = Math.min(34, size.h * 0.09);
            const width = to - from;
            const cycles = 1 / wave;
            const points = Math.max(200, Math.ceil(cycles * 14));
            const line = Array.from({ length: points + 1 }, (_, i) => `${(from + (width * i) / points).toFixed(1)} ${(base - high * Math.sin((2 * Math.PI * cycles * i) / points)).toFixed(1)}`).join('L');
            return (
              <>
                <Headline>Every radio wave travels at 299,792 km/s</Headline>
                <path d={`M${from} ${y}H${to}`} stroke={INK.line} strokeWidth="2" strokeDasharray="3 7" />
                <path d={`M${from - 26} ${y + 22}h34l-17 -30z`} fill={INK.quiet} />
                <circle cx={from - 9} cy={y - 12} r="6" fill={INK.actual} />
                <rect x={to + 4} y={y - 11} width="22" height="22" fill={INK.actual} />
                <path d={`M${to - 14} ${y}h58`} stroke={INK.actual} strokeWidth="5" />
                <text x={from - 26} y={y + 46} fill={INK.actual}>
                  Ground
                </text>
                <text x={to + 44} y={y + 46} textAnchor="end" fill={INK.actual}>
                  {name}, {format(km)} km
                </text>
                <path d={`M${line}`} fill="none" stroke={INK.input} strokeWidth="2" />
                <path d={`M${from} ${base + high + 12}v14M${to} ${base + high + 12}v14M${from} ${base + high + 19}H${to}`} stroke={INK.quiet} strokeWidth="2" />
                <text x={(from + to) / 2} y={base + high + 40} textAnchor="middle" fill={INK.actual}>
                  1 metre of the wave at {format(ghz, 1)} GHz
                </text>
              </>
            );
          }}
        </Stage>
      }
      controls={
        <>
          <div className="grid grid-cols-2 gap-1.5" role="group" aria-label="Send to">
            {TARGETS.map((t, i) => (
              <button key={t.name} type="button" aria-pressed={i === target} onClick={() => setTarget(i)} className="h-9 rounded-control border border-ink bg-paper text-[16px] hover:bg-paper-2 aria-pressed:bg-ink aria-pressed:text-paper">
                {t.name}
              </button>
            ))}
          </div>
          <SliderField label="Frequency" unit="GHz" min={0.5} max={30} step={0.5} decimals={1} minor={5} marks={[1, 10, 20, 30]} value={ghz} onChange={setGhz} />
          <Button variant="primary" onClick={send}>
            Send a pulse
          </Button>
        </>
      }
      readouts={
        <>
          <Readout label="Distance" value={format(km)} unit="km" />
          <Clock player={player} />
          <Readout label="Takes" {...timeText(ms)} />
          <Readout label="Wavelength" {...lengthText(wave)} />
        </>
      }
      equations={
        <>
          <Eq value={`${timeText(ms).value} ${timeText(ms).unit}`}>time = distance / c</Eq>
          <Eq value={`${lengthText(wave).value} ${lengthText(wave).unit}`}>λ = c / f</Eq>
          <p>Changing the frequency changes the length of each wave. The speed, and so the arrival time, stay the same.</p>
        </>
      }
    />
  );
}

function Pulse({ player, total, from, to, y }: { player: Player; total: number; from: number; to: number; y: number }) {
  const t = useTime(player);
  if (t === 0) return null;
  const x = from + (to - from) * Math.min(1, t / total);
  return (
    <>
      <path d={`M${from} ${y}H${x}`} stroke={INK.input} strokeWidth="3" />
      {[0, 9, 18].map((d, i) => x - d > from && <path key={d} d={`M${x - d} ${y - 20 + i * 5}q10 ${20 - i * 5} 0 ${40 - i * 10}`} fill="none" stroke={INK.input} strokeWidth="4" />)}
    </>
  );
}

function Clock({ player }: { player: Player }) {
  return <Readout label="Time so far" {...timeText(useTime(player) * 1000)} />;
}
