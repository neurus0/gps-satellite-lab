import { beamWidthDeg, wavelengthM } from '@lab/sim';
import { useEffect, useState } from 'react';
import { Choice } from '../components/Choice';
import { format } from '../components/numeric';
import { Readout } from '../components/Panel';
import { SliderField } from '../components/SliderField';
import { INK, Tag } from '../viz/plot';
import { prefersReducedMotion, usePlayer, useTime, type Player } from '../viz/player';
import { DemoFrame, Eq, type DetailMode } from './DemoFrame';
import { Headline, Row, Stage, type Size } from './Stage';
import type { DemoProps } from './demo-library';

/** Typical pairs, rounded. The uplink is higher, because it is easier to send more power from the ground. */
const BANDS = { C: { up: 6, down: 4 }, Ku: { up: 14, down: 12 }, Ka: { up: 30, down: 20 } } as const;
type Band = keyof typeof BANDS;
const GEO_KM = 35_786;
/** Seconds of the story: up, three jobs on board, down. */
const UP = 1.6;
const JOB = 0.9;
const LAP = UP + 3 * JOB + UP + 0.6;
const JOBS = ['1. Receive', '2. Change frequency', '3. Amplify'];

export default function UplinkDownlink({ demo }: DemoProps) {
  const player = usePlayer();
  const [mode, setMode] = useState<DetailMode>('visual');
  const [band, setBand] = useState<Band>('Ku');
  const [dish, setDish] = useState(1.2);
  const { up, down } = BANDS[band];
  const width = beamWidthDeg(up, dish);
  const spotKm = 2 * GEO_KM * Math.tan((width * Math.PI) / 360);
  useEffect(() => {
    player.rate = 1;
    if (!prefersReducedMotion()) player.play();
  }, [player]);
  const place = ({ w, h }: Size) => ({ a: [w * 0.13, h - 62] as const, b: [w * 0.87, h - 62] as const, s: [w / 2, 116] as const });
  return (
    <DemoFrame
      demo={demo} player={player} mode={mode} setMode={setMode} toggles={[]}
      onReset={() => {
        player.restart();
        setBand('Ku');
        setDish(1.2);
      }}
      assumptions="Not to scale, and slowed down. The uplink beam is drawn at its true width."
      plot={
        <Stage summary={`Uplink at ${up} GHz, downlink at ${down} GHz, through a satellite that changes the frequency and amplifies the signal.`} live={(size) => <Story player={player} {...place(size)} />}>
          {(size) => {
            const { a, b, s } = place(size);
            const long = Math.hypot(s[0] - a[0], s[1] - a[1]);
            const aim = Math.atan2(s[1] - a[1], s[0] - a[0]);
            const half = (width * Math.PI) / 360;
            const edge = (d: number) => `${a[0] + long * Math.cos(aim + d)} ${a[1] - 20 + long * Math.sin(aim + d)}`;
            return (
              <>
                <Headline>Up on one frequency, down on another</Headline>
                <path d={`M${a[0]} ${a[1] - 20}L${edge(-half)}L${edge(half)}z`} fill={INK.input} fillOpacity="0.35" stroke={INK.input} />
                <path d={`M${s[0]} ${s[1]}L${b[0]} ${b[1] - 20}`} stroke={INK.target} strokeWidth="2" strokeDasharray="7 5" />
                <path d={`M0 ${a[1] + 24}H${size.w}`} stroke={INK.quiet} strokeWidth="2" />
                <Dish x={a[0]} y={a[1]} size={14 + dish * 5} tilt={45} />
                <Dish x={b[0]} y={b[1]} size={22} tilt={-45} />
                <rect x={s[0] - 26} y={s[1] - 22} width="52" height="44" fill={INK.ground} stroke={INK.actual} strokeWidth="3" />
                {[-1, 1].map((d) => (
                  <path key={d} d={`M${s[0] + d * 26} ${s[1]}h${d * 14}M${s[0] + d * 40} ${s[1] - 15}h${d * 62}v30h${-d * 62}z`} fill="none" stroke={INK.actual} strokeWidth="3" />
                ))}
                <Tag x={(a[0] + s[0]) / 2 - 24} y={(a[1] + s[1]) / 2 - 10} color={INK.input} end>
                  Up {up} GHz
                </Tag>
                <Tag x={(b[0] + s[0]) / 2 + 24} y={(b[1] + s[1]) / 2 - 10} color={INK.target}>
                  Down {down} GHz
                </Tag>
              </>
            );
          }}
        </Stage>
      }
      controls={
        <>
          <Row label="Band">
            <Choice label="Band" value={band} onChange={setBand} options={(Object.keys(BANDS) as Band[]).map((b) => ({ value: b, name: b }))} />
          </Row>
          <SliderField label="Sending dish" unit="m" min={0.6} max={5} step={0.1} decimals={1} minor={0.5} marks={[1, 2, 3, 4, 5]} value={dish} onChange={setDish} />
          <p className="text-[15px] leading-5">A bigger dish or a higher frequency makes a narrower beam, so less power misses the satellite.</p>
        </>
      }
      readouts={
        <>
          <Readout label="Beam width" value={format(width, 1)} unit="°" />
          <Readout label="Wavelength up" value={format(wavelengthM(up) * 100, 1)} unit="cm" />
          <Readout label="Beam at GEO" value={format(spotKm)} unit="km wide" />
          <Readout label="Shift" value={format(up - down)} unit="GHz" />
        </>
      }
      equations={
        <>
          <Eq value={`${format(width, 1)}°`}>beam width ≈ 70° × λ / dish diameter</Eq>
          <p>The part that does this is a transponder. It sends billions of times more power than it receives. On the same frequency, it would drown out the faint signal coming up.</p>
        </>
      }
    />
  );
}

const Dish = ({ x, y, size, tilt }: { x: number; y: number; size: number; tilt: number }) => (
  <g stroke={INK.actual} strokeWidth="3" fill="none">
    <path d={`M${x - 12} ${y + 24}L${x} ${y}L${x + 12} ${y + 24}`} />
    <path d={`M${-size} ${-size * 0.45}Q0 ${size * 0.55} ${size} ${-size * 0.45}M0 0V${-size * 0.8}`} transform={`translate(${x} ${y}) rotate(${tilt})`} fill={INK.ground} />
  </g>
);

function Story({ player, a, b, s }: { player: Player; a: readonly [number, number]; b: readonly [number, number]; s: readonly [number, number] }) {
  const t = useTime(player) % LAP;
  const job = Math.floor((t - UP) / JOB);
  const along = (p: readonly [number, number], q: readonly [number, number], f: number, color: string, r: number) => <circle cx={p[0] + (q[0] - p[0]) * f} cy={p[1] + (q[1] - p[1]) * f} r={r} fill={color} stroke={INK.ground} strokeWidth="2" />;
  const [ground, end] = [[a[0], a[1] - 20] as const, [b[0], b[1] - 20] as const];
  const downAt = t - UP - 3 * JOB;
  return (
    <>
      {t < UP && along(ground, s, t / UP, INK.input, 9 - 5 * (t / UP))}
      {job >= 0 && job < 3 && t >= UP && (
        <>
          <circle cx={s[0]} cy={s[1]} r={job === 2 ? 14 : 6} fill={job === 0 ? INK.input : INK.target} />
          <text x={s[0]} y={s[1] - 34} textAnchor="middle" fill={INK.warning} fontSize="22">
            {JOBS[job]}
          </text>
        </>
      )}
      {downAt >= 0 && downAt < UP && along(s, end, downAt / UP, INK.target, 12 - 7 * (downAt / UP))}
    </>
  );
}
