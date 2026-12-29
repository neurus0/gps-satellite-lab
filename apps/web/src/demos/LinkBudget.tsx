import { linkBudget, wattsOf, type Link } from '@lab/sim';
import { useEffect, useState } from 'react';
import { NumberBox } from '../components/NumberBox';
import { format } from '../components/numeric';
import { Readout } from '../components/Panel';
import { INK } from '../viz/plot';
import { usePlayer, useTime, type Player } from '../viz/player';
import { DemoFrame, Eq, type DetailMode } from './DemoFrame';
import { Headline, Stage, type Size } from './Stage';
import type { DemoProps } from './demo-library';

/** Round, typical numbers. */
const EXAMPLES: { name: string; link: Link }[] = [
  { name: 'GPS to phone', link: { powerDbm: 44, sendGainDbi: 13, receiveGainDbi: 0, frequencyMHz: 1575, distanceKm: 20_200, otherLossDb: 1, sensitivityDbm: -145 } },
  { name: 'TV dish', link: { powerDbm: 50, sendGainDbi: 32, receiveGainDbi: 36, frequencyMHz: 12_000, distanceKm: 38_000, otherLossDb: 2, sensitivityDbm: -96 } },
  { name: 'Small satellite', link: { powerDbm: 30, sendGainDbi: 2, receiveGainDbi: 14, frequencyMHz: 437, distanceKm: 1000, otherLossDb: 3, sensitivityDbm: -115 } },
];
const FIELDS: { key: keyof Link; label: string; unit: string; min: number; max: number; step: number }[] = [
  { key: 'powerDbm', label: 'Power sent', unit: 'dBm', min: 0, max: 70, step: 1 },
  { key: 'sendGainDbi', label: 'Send gain', unit: 'dBi', min: 0, max: 60, step: 1 },
  { key: 'distanceKm', label: 'Distance', unit: 'km', min: 100, max: 400_000, step: 100 },
  { key: 'frequencyMHz', label: 'Frequency', unit: 'MHz', min: 100, max: 40_000, step: 1 },
  { key: 'otherLossDb', label: 'Rain and others', unit: 'dB', min: 0, max: 40, step: 1 },
  { key: 'receiveGainDbi', label: 'Receive gain', unit: 'dBi', min: 0, max: 70, step: 1 },
  { key: 'sensitivityDbm', label: 'Weakest usable', unit: 'dBm', min: -170, max: -60, step: 1 },
];
const COUNT = 5;
const verdict = (margin: number) => (margin >= 6 ? 'Heard clearly' : margin >= 0 ? 'Only just heard' : 'Too weak to hear');
const signed = (v: number) => `${v > 0 ? '+' : ''}${format(v)}`;

export default function LinkBudget({ demo }: DemoProps) {
  const player = usePlayer();
  const [mode, setMode] = useState<DetailMode>('visual');
  const [link, setLink] = useState(EXAMPLES[0]!.link);
  const { lossDb, receivedDbm, marginDb } = linkBudget(link);
  const change = (key: keyof Link, v: number) => setLink((l) => ({ ...l, [key]: v }));
  // Double or halve distance and frequency, because each doubling costs the same 6 dB.
  const nudge = (f: (typeof FIELDS)[number], up: boolean) => {
    const big = f.key === 'distanceKm' || f.key === 'frequencyMHz';
    const v = big ? link[f.key] * (up ? 2 : 0.5) : link[f.key] + (up ? 1 : -1);
    change(f.key, Math.round(Math.min(f.max, Math.max(f.min, v)) / f.step) * f.step);
  };
  const steps = [
    { name: 'Sent', change: link.powerDbm },
    { name: 'Antenna', change: link.sendGainDbi },
    { name: 'Space', change: -lossDb },
    { name: 'Rain', change: -link.otherLossDb },
    { name: 'Antenna', change: link.receiveGainDbi },
  ];
  const levels = steps.reduce<number[]>((l, s) => [...l, (l.at(-1) ?? 0) + s.change], []);
  const low = Math.floor((Math.min(link.sensitivityDbm, ...levels) - 12) / 50) * 50;
  const high = Math.ceil((Math.max(...levels) + 8) / 50) * 50;
  const scale = ({ w, h }: Size) => {
    const [left, right, top, bottom] = [66, w - 150, 62, h - 64];
    return { left, right, top, bottom, y: (v: number) => top + ((high - v) / (high - low)) * (bottom - top), column: (right - left) / steps.length };
  };
  useEffect(() => player.load({ rate: 1, endS: COUNT, stopAtEnd: true }), [player]);

  return (
    <DemoFrame
      demo={demo} player={player} mode={mode} setMode={setMode} toggles={[]}
      onReset={() => {
        setLink(EXAMPLES[0]!.link);
        player.load({ rate: 1, endS: COUNT, stopAtEnd: true });
      }}
      assumptions="Free space. Typical example values. Every step of 10 dB is ten times the power."
      plot={
        <Stage summary={`The signal arrives at ${format(receivedDbm, 1)} dBm, ${format(Math.abs(marginDb), 1)} dB ${marginDb >= 0 ? 'above' : 'below'} the weakest the receiver can use.`} live={(size) => <Steps player={player} steps={steps} levels={levels} {...scale(size)} />}>
          {(size) => {
            const { left, right, top, bottom, y } = scale(size);
            const ticks = Array.from({ length: (high - low) / 50 + 1 }, (_, i) => low + i * 50);
            return (
              <>
                <Headline>
                  {verdict(marginDb)}: {format(Math.abs(marginDb), 1)} dB {marginDb >= 0 ? 'to spare' : 'short'}
                </Headline>
                {ticks.map((t) => (
                  <g key={t}>
                    <path d={`M${left} ${y(t)}H${right}`} stroke={INK.line} />
                    <text x={left - 8} y={y(t) + 6} textAnchor="end" fill={INK.quiet} fontSize="16">
                      {format(t)}
                    </text>
                  </g>
                ))}
                <text x={left} y={top - 8} fill={INK.quiet} fontSize="16">
                  dBm
                </text>
                <path d={`M${left} ${y(link.sensitivityDbm)}H${right}`} stroke={INK.warning} strokeWidth="3" strokeDasharray="8 6" />
                <text x={right + 8} y={y(link.sensitivityDbm) + 6} fill={INK.warning} fontSize="16">
                  Weakest usable
                </text>
                <path d={`M${left} ${top}V${bottom}`} stroke={INK.quiet} />
              </>
            );
          }}
        </Stage>
      }
      controls={
        <>
          <div className="flex gap-1" role="group" aria-label="Examples">
            {EXAMPLES.map((e) => (
              <button key={e.name} type="button" aria-pressed={FIELDS.every((f) => e.link[f.key] === link[f.key])} onClick={() => setLink(e.link)} className="h-8 flex-auto rounded-control border border-ink bg-paper px-1 text-[14px] hover:bg-paper-2 aria-pressed:bg-ink aria-pressed:text-paper">
                {e.name}
              </button>
            ))}
          </div>
          <div className="space-y-1">
            {FIELDS.map((f) => (
              <div key={f.key} className="flex items-center gap-1">
                <span className="flex-1 text-[14px]">{f.label}</span>
                {[false, true].map((up) => (
                  <button key={String(up)} type="button" aria-label={`${up ? 'More' : 'Less'}: ${f.label}`} onClick={() => nudge(f, up)} className={`num h-7 w-7 rounded-control border border-ink hover:bg-ink hover:text-paper ${up ? 'order-3' : 'order-1'}`}>
                    {up ? '+' : '−'}
                  </button>
                ))}
                <NumberBox label={f.label} unit={f.unit} className="order-2 w-[112px]" min={f.min} max={f.max} step={f.step} decimals={0} value={link[f.key]} onChange={(v) => v !== null && change(f.key, v)} />
              </div>
            ))}
          </div>
        </>
      }
      readouts={
        <>
          <Readout label="Arrives at" value={format(receivedDbm, 1)} unit="dBm" />
          <Readout label="Margin" value={format(marginDb, 1)} unit="dB" />
        </>
      }
      equations={
        <>
          <Eq value={`${format(lossDb, 1)} dB`}>loss = 32.45 + 20 log km + 20 log MHz</Eq>
          <Eq value={`${format(receivedDbm, 1)} dBm`}>arrives = sent + gains − losses</Eq>
          <p>
            dBm is power compared with 1 mW, so {format(link.powerDbm)} dBm is {format(wattsOf(link.powerDbm), wattsOf(link.powerDbm) < 10 ? 2 : 0)} W. dBi is antenna gain compared with one that sends equally in every direction. dB is a ratio.
          </p>
        </>
      }
    />
  );
}

function Steps({ player, steps, levels, left, column, y, bottom }: { player: Player; steps: { name: string; change: number }[]; levels: number[]; left: number; column: number; y: (v: number) => number; bottom: number }) {
  const t = useTime(player);
  const shown = t === 0 ? steps.length : t;
  return (
    <>
      {steps.map((s, i) => {
        const part = Math.min(1, Math.max(0, shown - i));
        if (part === 0) return null;
        const before = i ? levels[i - 1]! : null;
        const now = before === null ? levels[i]! : before + s.change * part;
        const x = left + column * i + column * 0.18;
        const wide = column * 0.64;
        const [top, end] = before === null ? [now, now] : [Math.max(before, now), Math.min(before, now)];
        const tall = y(end) - y(top) > 40;
        const color = i === 0 ? INK.actual : s.change < 0 ? INK.warning : INK.target;
        return (
          <g key={i}>
            <rect x={x} y={y(top) - 2} width={wide} height={Math.max(4, y(end) - y(top) + 4)} fill={color} />
            {part === 1 && i < steps.length - 1 && <path d={`M${x + wide} ${y(levels[i]!)}h${column * 0.36}`} stroke={INK.actual} strokeDasharray="3 4" />}
            <text x={x + wide / 2} y={tall ? y((top + end) / 2) + 6 : y(top) - 10} textAnchor="middle" fill={tall ? INK.ground : INK.actual} fontSize="17">
              {i ? signed(s.change) : format(s.change)}
            </text>
            <text x={x + wide / 2} y={bottom + 24} textAnchor="middle" fill={INK.quiet} fontSize="16">
              {s.name}
            </text>
          </g>
        );
      })}
    </>
  );
}
