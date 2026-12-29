import { balanceRadiusKm, clockRates, EARTH_RADIUS_KM as R, orbitalPeriod, rangeErrorKm } from '@lab/sim';
import { useEffect, useState } from 'react';
import { format } from '../components/numeric';
import { Readout } from '../components/Panel';
import { SliderField } from '../components/SliderField';
import { Globe, INK } from '../viz/plot';
import { prefersReducedMotion, usePlayer, useTime, type Player } from '../viz/player';
import { DemoFrame, Eq, type DetailMode } from './DemoFrame';
import { Dot, Graph } from './Graph';
import { Headline, Stage, type Size } from './Stage';
import type { DemoProps } from './demo-library';

const DAY = 86_400;
const GPS_KM = 20_190;
const signed = (v: number, d = 1) => `${v > 0 ? '+' : ''}${format(v, d)}`;

export default function Relativity({ demo }: DemoProps) {
  const player = usePlayer();
  const [mode, setMode] = useState<DetailMode>('visual');
  const [altitude, setAltitude] = useState(GPS_KM);
  const [corrected, setCorrected] = useState(false);
  const rates = clockRates(R + altitude, R);
  const start = () => player.load({ rate: DAY / 6, endS: 7 * DAY, stopAtEnd: true });
  useEffect(() => {
    player.load({ rate: DAY / 6, endS: 7 * DAY, stopAtEnd: true });
    if (!prefersReducedMotion()) player.play();
  }, [player]);
  const bars = [
    { name: 'Weaker gravity', value: rates.gravityUs, color: INK.target },
    { name: 'Moving fast', value: rates.speedUs, color: INK.warning },
    { name: 'Together', value: rates.netUs, color: INK.input },
  ];
  const layout = ({ w, h }: Size) => {
    const k = Math.min(w * 0.17, h / 2 - 62) / (R + Math.max(altitude, 8000));
    return { k, cx: w * 0.2, cy: h / 2 + 10 };
  };
  return (
    <DemoFrame
      demo={demo} player={player} mode={mode} setMode={setMode} toggles={[{ name: 'Clock corrected before launch', on: corrected, set: setCorrected }]}
      onReset={() => {
        start();
        setAltitude(GPS_KM);
        setCorrected(false);
      }}
      assumptions="Orbit to scale. Circular orbit. Earth’s spin is left out: it changes the total by about 0.1 µs a day."
      plot={
        <Stage
          summary={`At ${format(altitude)} km, weaker gravity gains ${format(rates.gravityUs, 1)} µs a day, speed loses ${format(-rates.speedUs, 1)}, so the clock is ${signed(rates.netUs)} µs a day off.`}
          live={(size) => {
            const { k, cx, cy } = layout(size);
            return <Orbiting player={player} cx={cx} cy={cy} r={(R + altitude) * k} period={orbitalPeriod(R + altitude)} />;
          }}
        >
          {(size) => {
            const { k, cx, cy } = layout(size);
            const [left, right] = [size.w * 0.42, size.w - 24];
            const mid = left + (right - left) * 0.4;
            const s = (right - mid - 74) / 62;
            const gap = Math.min(82, (size.h - 130) / 3);
            const top = Math.max(80, size.h / 2 - gap * 1.2);
            return (
              <>
                <Headline>{Math.abs(rates.netUs) < 0.3 ? 'Here the two effects cancel' : rates.netUs > 0 ? 'The satellite’s clock runs fast' : 'The satellite’s clock runs slow'}</Headline>
                <circle cx={cx} cy={cy} r={(R + altitude) * k} fill="none" stroke={INK.quiet} strokeDasharray="4 5" />
                <Globe cx={cx} cy={cy} radius={R * k} />
                {bars.map((b, i) => (
                  <g key={b.name}>
                    <text x={left} y={top + i * gap - 6} fill={INK.actual}>
                      {b.name}
                    </text>
                    <rect x={mid + Math.min(0, b.value) * s} y={top + i * gap + 4} width={Math.max(1, Math.abs(b.value) * s)} height={gap * 0.38} fill={b.color} />
                    <text x={mid + Math.max(0, b.value) * s + 8} y={top + i * gap + 4 + gap * 0.27} fill={INK.actual}>
                      {signed(b.value)}
                    </text>
                  </g>
                ))}
                <path d={`M${mid} ${top - 2}V${top + gap * 2.5}`} stroke={INK.quiet} strokeWidth="2" />
                <text x={left} y={top + gap * 2.5 + 26} fill={INK.quiet}>
                  Microseconds gained each day
                </text>
              </>
            );
          }}
        </Stage>
      }
      controls={
        <>
          <SliderField label="Orbit height" unit="km" min={200} max={36_000} step={10} decimals={0} minor={5000} marks={[200, 20_000, 36_000]} value={altitude} onChange={setAltitude} />
          <div className="flex gap-1.5" role="group" aria-label="Examples">
            {([['Space station', 400], ['Cancels', Math.round((balanceRadiusKm(R) - R) / 10) * 10], ['GPS', GPS_KM]] as const).map(([name, v]) => (
              <button key={name} type="button" aria-pressed={altitude === v} onClick={() => setAltitude(v)} className="h-9 flex-auto rounded-control border border-ink bg-paper px-1.5 text-[15px] hover:bg-paper-2 aria-pressed:bg-ink aria-pressed:text-paper">
                {name}
              </button>
            ))}
          </div>
          <p className="text-[14px] leading-[19px]">Range error is not position error. An offset shared by every satellite mostly goes into the receiver’s clock.</p>
        </>
      }
      readouts={<Drift player={player} perDayUs={corrected ? 0 : rates.netUs} />}
      equations={
        <>
          <Eq value={`${signed(rates.gravityUs)} µs`}>μ/c²·(1/R − 1/r)</Eq>
          <Eq value={`${signed(rates.speedUs)} µs`}>−v²/2c²</Eq>
          <p>Per day: gravity, then speed. GPS clocks are set to tick slow before launch. Receivers make smaller corrections.</p>
        </>
      }
      graph={
        <Graph
          summary="Clock gain rises with height, from slow in low orbits to fast in high ones."
          x={{ label: 'Height (thousand km)', min: 0.2, max: 36, ticks: [10, 20, 30] }} y={{ label: 'Gain (µs a day)', min: -30, max: 50, ticks: [-25, 0, 25, 50] }}
          curve={(v) => clockRates(R + v * 1000, R).netUs}
        >
          {(v) => <Dot x={v.x(altitude / 1000)} y={v.y(rates.netUs)} />}
        </Graph>
      }
    />
  );
}

function Orbiting({ player, cx, cy, r, period }: { player: Player; cx: number; cy: number; r: number; period: number }) {
  const a = (useTime(player) / period) * 2 * Math.PI;
  return <rect x={cx + r * Math.sin(a) - 7} y={cy - r * Math.cos(a) - 7} width="14" height="14" fill={INK.input} stroke={INK.ground} strokeWidth="2" />;
}

function Drift({ player, perDayUs }: { player: Player; perDayUs: number }) {
  const days = useTime(player) / DAY;
  const offset = perDayUs * days;
  return (
    <>
      <Readout label="Time" value={format(days, 1)} unit="days" />
      <Readout label="Clock off by" value={signed(offset)} unit="µs" />
      <Readout label="Range error" value={format(Math.abs(rangeErrorKm(offset)), 1)} unit="km" />
      <Readout label="Each day" value={format(Math.abs(rangeErrorKm(perDayUs)), 1)} unit="km" />
    </>
  );
}
