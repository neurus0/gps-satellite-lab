import { POWER, powerAt, type Broken } from '@lab/sim';
import { useEffect, useState } from 'react';
import { Choice } from '../components/Choice';
import { format } from '../components/numeric';
import { Readout } from '../components/Panel';
import { INK } from '../viz/plot';
import { prefersReducedMotion, usePlayer, useTime, type Player } from '../viz/player';
import { DemoFrame, Eq, type DetailMode } from './DemoFrame';
import { Stage } from './Stage';
import type { DemoProps } from './demo-library';

const PARTS = [
  { id: 'panels', name: 'Solar panels', does: 'Turn sunlight into electricity.', fails: 'The battery runs flat, and everything stops.' },
  { id: 'battery', name: 'Battery', does: 'Stores power for the dark part of each orbit.', fails: 'The satellite switches off every time it enters Earth’s shadow.' },
  { id: 'payload', name: 'Payload', does: 'The reason it was launched: a camera, a radio relay or a navigation signal.', fails: 'It still flies, but it does no useful work.' },
  { id: 'antenna', name: 'Antennas', does: 'Send data down and receive commands.', fails: 'Nobody can hear it or control it.' },
  { id: 'computer', name: 'Computer', does: 'Runs commands, watches every part and stores data.', fails: 'It usually restarts in a safe mode and waits for help.' },
  { id: 'pointing', name: 'Pointing control', does: 'Wheels inside spin to turn the satellite the other way, so it faces where it should.', fails: 'It tumbles. Panels lose the Sun, and antennas lose Earth.' },
  { id: 'engine', name: 'Engine', does: 'Small pushes to keep or change its orbit.', fails: 'It slowly drifts, and can’t dodge debris.' },
] as const;
type PartId = (typeof PARTS)[number]['id'];
const LAPS = 10;

export default function SatelliteParts({ demo }: DemoProps) {
  const player = usePlayer();
  const [mode, setMode] = useState<DetailMode>('visual');
  const [part, setPart] = useState<PartId>('panels');
  const [broken, setBroken] = useState<Broken>('none');
  const chosen = PARTS.find((p) => p.id === part)!;
  const start = () => {
    player.load({ rate: (POWER.lapMin * 60) / 12, endS: LAPS * POWER.lapMin * 60, stopAtEnd: true });
    if (!prefersReducedMotion()) player.play();
  };
  useEffect(start, [player, broken]);
  const hit = (id: PartId) => ({ onClick: () => setPart(id), style: { cursor: 'pointer' }, fill: part === id ? INK.input : 'var(--color-paper-2)', stroke: INK.actual, strokeWidth: 3 });
  return (
    <DemoFrame
      demo={demo} player={player} mode={mode} setMode={setMode} toggles={[]}
      onReset={() => {
        setPart('panels');
        setBroken('none');
        start();
      }}
      assumptions="A typical small satellite, cut open. Not to scale. Power numbers are round examples."
      plot={
        <Stage summary={`Satellite with seven parts. ${chosen.name}: ${chosen.does}`} live={(size) => <Sun player={player} broken={broken} {...size} />}>
          {({ w, h }) => {
            const k = Math.min(w / 780, (h - 90) / 330);
            return (
              <>
                <g transform={`translate(${w / 2} ${h / 2 + 6}) scale(${k})`} strokeLinejoin="round">
                  <g {...hit('panels')}>
                    {[-1, 1].map((d) => (
                      <g key={d}>
                        <path d={`M${d * 92} 0h${d * 36}`} strokeWidth="6" />
                        <path d={`M${d * 128} -62h${d * 214}v124h${-d * 214}z`} />
                        <path d={`M${d * 181} -62v124M${d * 235} -62v124M${d * 289} -62v124M${d * 128} 0h${d * 214}`} fill="none" stroke={part === 'panels' ? INK.ground : INK.quiet} strokeWidth="2" />
                      </g>
                    ))}
                  </g>
                  <rect x="-92" y="-104" width="184" height="208" fill={INK.ground} stroke={INK.actual} strokeWidth="4" />
                  <rect x="-78" y="42" width="72" height="48" {...hit('battery')} />
                  <path d="M-66 54v24M-54 54v24" stroke={part === 'battery' ? INK.ground : INK.quiet} strokeWidth="4" pointerEvents="none" />
                  <rect x="6" y="42" width="72" height="48" {...hit('computer')} />
                  <path d="M20 56h30M20 66h44M20 76h22" stroke={part === 'computer' ? INK.ground : INK.quiet} strokeWidth="4" pointerEvents="none" />
                  <g {...hit('pointing')}>
                    <circle cx="-42" cy="-2" r="30" />
                    <circle cx="-42" cy="-2" r="8" fill={INK.ground} />
                    <path d="M-60 -18a24 24 0 0 1 30 -4" fill="none" stroke={part === 'pointing' ? INK.ground : INK.quiet} strokeWidth="4" />
                  </g>
                  <g {...hit('payload')}>
                    <rect x="6" y="-86" width="72" height="112" />
                    <circle cx="42" cy="-30" r="23" fill={INK.ground} />
                    <circle cx="42" cy="-30" r="10" fill={INK.quiet} />
                  </g>
                  <g {...hit('antenna')}>
                    <path d="M-42 -104v-16" strokeWidth="6" />
                    <path d="M-84 -158Q-42 -92 0 -158z" />
                    <path d="M-42 -128v-36" fill="none" />
                  </g>
                  <path d="M-24 104h48l16 34h-80z" {...hit('engine')} />
                </g>
                <text x={18} y={34} fill={INK.input} fontSize="26">
                  {chosen.name}
                </text>
              </>
            );
          }}
        </Stage>
      }
      controls={
        <>
          <div className="grid grid-cols-2 gap-1" role="group" aria-label="Parts">
            {PARTS.map((p) => (
              <button key={p.id} type="button" aria-pressed={p.id === part} onClick={() => setPart(p.id)} className="h-7 rounded-control border border-ink bg-paper text-[14px] hover:bg-paper-2 aria-pressed:bg-ink aria-pressed:text-paper">
                {p.name}
              </button>
            ))}
          </div>
          <div aria-live="polite" className="min-h-[98px] text-[15px] leading-[20px]">
            <p>{chosen.does}</p>
            <p className="mt-1.5">
              <span className="font-medium">If it fails: </span>
              {chosen.fails}
            </p>
          </div>
          <div>
            <p className="mb-1 font-medium">Break something</p>
            <Choice label="Break" value={broken} onChange={setBroken} options={[{ value: 'none', name: 'Nothing' }, { value: 'panels', name: 'Panels' }, { value: 'battery', name: 'Battery' }]} />
          </div>
        </>
      }
      readouts={<PowerNow player={player} broken={broken} />}
      equations={
        <>
          <Eq value={`${format(POWER.panelsW - POWER.usedW)} W spare in sunlight`}>
            {format(POWER.panelsW)} W in − {format(POWER.usedW)} W used
          </Eq>
          <Eq value={`${format((POWER.usedW * (POWER.lapMin - POWER.sunMin)) / 60)} Wh`}>
            night: {format(POWER.usedW)} W × {POWER.lapMin - POWER.sunMin} min
          </Eq>
          <p>
            Each lap takes {POWER.lapMin} minutes, and {POWER.lapMin - POWER.sunMin} of them are in Earth’s shadow. The battery holds {format(POWER.batteryWh)} Wh, so it is never drained in one night.
          </p>
        </>
      }
    />
  );
}

/** Sunlight or shadow, and whether the satellite still has power. */
function Sun({ player, broken, w, h }: { player: Player; broken: Broken; w: number; h: number }) {
  const s = powerAt(useTime(player) / 60, broken);
  return (
    <>
      {!s.sunlit && <rect width={w} height={h} fill={INK.ground} fillOpacity="0.55" />}
      <text x={w - 18} y={34} textAnchor="end" fill={s.sunlit ? INK.warning : INK.quiet} fontSize="22">
        {s.sunlit ? 'In sunlight' : 'In Earth’s shadow'}
      </text>
      <text x={w - 18} y={62} textAnchor="end" fill={s.running ? INK.target : 'var(--color-rust-light)'} fontSize="22">
        {s.running ? '✓ Working' : '✕ No power'}
      </text>
    </>
  );
}

function PowerNow({ player, broken }: { player: Player; broken: Broken }) {
  const s = powerAt(useTime(player) / 60, broken);
  return (
    <>
      <Readout label="Power in" value={format(s.fromPanelsW)} unit="W" />
      <Readout label="Battery" value={format(100 * s.charge)} unit="%" />
    </>
  );
}
