import { bounceHeightM, extraPathM, GPS_DEG_PER_S, GPS_L1_WAVELENGTH_M, mixedErrorM, mixedLimitsM, solveFix } from '@lab/sim';
import { useEffect, useState } from 'react';
import { Choice } from '../components/Choice';
import { format } from '../components/numeric';
import { Readout } from '../components/Panel';
import { SliderField } from '../components/SliderField';
import { Arrow, INK, Tag } from '../viz/plot';
import { prefersReducedMotion, usePlayer, useTime, type Player } from '../viz/player';
import { DemoFrame, Eq, type DetailMode } from './DemoFrame';
import { Dot, Graph } from './Graph';
import { Headline, Row, Stage } from './Stage';
import type { DemoProps } from './demo-library';

const WALL_TOP_M = 40;
const BLOCK_X = -12;
const STRENGTH = 0.5;
const SPAN_S = 600;
const OTHERS = [95, 120, 150];
type Arrives = 'both' | 'echo';
const signed = (v: number, d = 1) => `${v > 0 ? '+' : ''}${format(v, d)}`;

export default function Multipath({ demo }: DemoProps) {
  const player = usePlayer();
  const [mode, setMode] = useState<DetailMode>('visual');
  const [wall, setWall] = useState(18);
  const [elevation, setElevation] = useState(40);
  const [arrives, setArrives] = useState<Arrives>('echo');
  useEffect(() => {
    player.rate = 25;
    if (!prefersReducedMotion()) player.play();
  }, [player]);

  const bounce = bounceHeightM(wall, elevation);
  const echo = bounce < WALL_TOP_M;
  const elevationAt = (t: number) => elevation + GPS_DEG_PER_S * t;
  const errorAt = (t: number) => {
    const extra = extraPathM(wall, elevationAt(t));
    return !echo ? 0 : arrives === 'echo' ? extra : mixedErrorM(extra, STRENGTH);
  };
  const [low, high] = mixedLimitsM(extraPathM(wall, elevation), STRENGTH);
  const top = arrives === 'echo' ? 80 : 30;

  return (
    <DemoFrame
      demo={demo} player={player} mode={mode} setMode={setMode} toggles={[]}
      onReset={() => {
        player.restart();
        setWall(18);
        setElevation(40);
        setArrives('echo');
      }}
      assumptions={arrives === 'echo' ? 'To scale. Far-away satellite, so its rays are parallel. Position shift is for one example sky.' : 'To scale. Simplified receiver, echo half as strong. Position shift is for one example sky.'}
      plot={
        <Stage summary={echo ? `The echo travels ${format(extraPathM(wall, elevation), 1)} m further than the direct signal.` : 'The signal passes over the wall, so there is no echo.'}>
          {({ w, h }) => {
            const k = Math.min(w / 72, (h - 106) / 44);
            const [x0, ground] = [w * 0.42, h - 62];
            const at = (x: number, y: number) => [x0 + x * k, ground - y * k] as const;
            const a = (elevation * Math.PI) / 180;
            const [dx, dy] = [-Math.cos(a), Math.sin(a)];
            const [rx, ry] = at(0, 1.5);
            const [bx, by] = at(wall, 1.5 + bounce);
            const long = Math.hypot(w, h);
            const blockTop = -BLOCK_X * Math.tan(a) + 4;
            return (
              <>
                <clipPath id="street">
                  <rect y="46" width={w} height={h - 46} />
                </clipPath>
                <path d={`M0 ${ground}H${w}`} stroke={INK.quiet} strokeWidth="2" />
                <g clipPath="url(#street)">
                  <rect x={at(wall, 0)[0]} y={ground - WALL_TOP_M * k} width={13 * k} height={WALL_TOP_M * k} fill={INK.line} />
                  {arrives === 'echo' && <rect x={at(BLOCK_X - 9, 0)[0]} y={ground - blockTop * k} width={9 * k} height={blockTop * k} fill={INK.line} />}
                  <path d={`M${rx + dx * long} ${ry - dy * long}L${rx} ${ry}`} stroke={INK.actual} strokeWidth="3" strokeDasharray={arrives === 'echo' ? '3 8' : undefined} strokeOpacity={arrives === 'echo' ? 0.5 : 1} />
                  {echo && <path d={`M${bx + dx * long} ${by - dy * long}L${bx} ${by}L${rx} ${ry}`} fill="none" stroke={INK.warning} strokeWidth="3" />}
                </g>
                {echo && <Arrow x={(bx + rx) / 2} y={(by + ry) / 2} dx={(rx - bx) / 6} dy={(ry - by) / 6} color={INK.warning} width={3} />}
                <circle cx={rx} cy={ry} r="8" fill={INK.input} stroke={INK.ground} strokeWidth="2" />
                <Tag x={rx - 40} y={ground + 24} color={INK.input}>
                  Receiver
                </Tag>
                {echo && (
                  <Tag x={(bx + rx) / 2 - 12} y={(by + ry) / 2 - 14} color={INK.warning} end>
                    Echo
                  </Tag>
                )}
                <Tag x={at(wall, 0)[0] + 8} y={ground - WALL_TOP_M * k + 24}>
                  Building
                </Tag>
                <Headline>{!echo ? 'The signal passes over the wall: no echo' : arrives === 'echo' ? 'Direct signal blocked: the range is always too long' : 'Echo mixed in: the range errs either way'}</Headline>
              </>
            );
          }}
        </Stage>
      }
      controls={
        <>
          <Row label="Arriving">
            <Choice label="Arriving" value={arrives} onChange={setArrives} options={[{ value: 'echo', name: 'Echo only' }, { value: 'both', name: 'Direct and echo' }]} />
          </Row>
          <SliderField label="Distance to wall" unit="m" min={8} max={35} step={1} decimals={0} minor={3} marks={[8, 20, 35]} value={wall} onChange={setWall} />
          <SliderField label="Satellite height" unit="°" min={20} max={70} step={1} decimals={0} minor={10} marks={[20, 45, 70]} value={elevation} onChange={setElevation} />
        </>
      }
      readouts={<Live player={player} extra={(t) => (echo ? extraPathM(wall, elevationAt(t)) : 0)} errorAt={errorAt} elevationAt={elevationAt} />}
      equations={
        <>
          <Eq value={`${format(extraPathM(wall, elevation), 1)} m`}>extra = 2 × wall × cos(height)</Eq>
          {arrives === 'both' ? (
            <p>
              A wave is {format(GPS_L1_WAVELENGTH_M * 100)} cm long. As the satellite climbs, the echo adds, then cancels, so the error swings from {signed(low)} to {signed(high)} m.
            </p>
          ) : (
            <p>Nothing cancels it. The error shrinks only as the satellite climbs.</p>
          )}
        </>
      }
      graph={
        <Graph
          samples={900} summary="Range error over ten minutes as the satellite climbs."
          x={{ label: 'Minutes', min: 0, max: 10, ticks: [0, 5, 10] }} y={{ label: 'Range error (m)', min: arrives === 'echo' ? 0 : -80, max: top, ticks: arrives === 'echo' ? [0, 40, 80] : [-80, -40, 0] }}
          curve={(m) => errorAt(m * 60)}
        >
          {(v) => <Now player={player} at={(t) => [v.x(t / 60), v.y(errorAt(t))]} />}
        </Graph>
      }
    />
  );
}

function Now({ player, at }: { player: Player; at: (t: number) => [number, number] }) {
  const [x, y] = at(useTime(player) % SPAN_S);
  return <Dot x={x} y={y} />;
}

function Live({ player, extra, errorAt, elevationAt }: { player: Player; extra: (t: number) => number; errorAt: (t: number) => number; elevationAt: (t: number) => number }) {
  const t = useTime(player) % SPAN_S;
  const error = errorAt(t);
  const fix = solveFix([elevationAt(t), ...OTHERS], [error, 0, 0, 0])!;
  return (
    <>
      <Readout label="Extra path" value={format(extra(t), 1)} unit="m" />
      <Readout label="Range error" value={signed(error)} unit="m" />
      <Readout label="Position shift" value={format(Math.hypot(fix.xM, fix.yM), 1)} unit="m" />
      <Readout label="Time" value={format(t / 60, 1)} unit="min" />
    </>
  );
}
