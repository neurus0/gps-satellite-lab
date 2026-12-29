import { crossings, distanceKm, EARTH_RADIUS_KM, GPS_RADIUS_KM, kmOfMs, msOfKm, onCircle, solvePlane, type Point } from '@lab/sim';
import { useEffect, useState } from 'react';
import { Choice } from '../components/Choice';
import { format } from '../components/numeric';
import { Readout } from '../components/Panel';
import { SliderField } from '../components/SliderField';
import { Globe, INK, Plot, Tag, type View } from '../viz/plot';
import { prefersReducedMotion, usePlayer, useTime, type Player } from '../viz/player';
import { DemoFrame, Eq, type DetailMode } from './DemoFrame';
import type { DemoProps } from './demo-library';

const ANGLES = [-48, 8, 52, -16];
const LOOP_S = 0.15;

/** What the picture shows now, in one line for the back of the room. */
function story(count: number, clockMs: number, solve: boolean): string {
  if (solve && count < 3) return 'Position and clock: 3 unknowns here, so 3 satellites are needed';
  if (count === 1) return '1 satellite: anywhere on the circle';
  if (count === 2) return clockMs ? '2 satellites: two places, both moved by the clock error' : '2 satellites: two places. Only one is on Earth';
  if (solve) return clockMs ? 'Clock error solved: the circles meet again' : 'Position and clock both solved';
  return clockMs ? 'Receiver clock wrong: the circles no longer meet' : `${count} satellites: exactly one place`;
}

export default function Trilateration({ demo }: DemoProps) {
  const player = usePlayer();
  const [mode, setMode] = useState<DetailMode>('visual');
  const [count, setCount] = useState(1);
  const [place, setPlace] = useState(12);
  const [clockMs, setClock] = useState(0);
  const [solve, setSolve] = useState(false);
  const [labels, setLabels] = useState(true);
  useEffect(() => {
    player.rate = 0.03;
    if (!prefersReducedMotion()) player.play();
  }, [player]);

  const truth = onCircle(EARTH_RADIUS_KM, place);
  const sats = ANGLES.slice(0, count).map((a) => onCircle(GPS_RADIUS_KM, a));
  const ranges = sats.map((s) => distanceKm(s, truth));
  const measured = ranges.map((r) => r + kmOfMs(clockMs));
  const fix = count >= 3 ? solvePlane(sats, measured, solve) : null;
  const pair = count === 2 && !solve ? crossings(sats[0]!, measured[0]!, sats[1]!, measured[1]!) : [];
  const drawn = measured.map((m) => m - (fix && solve ? fix.clockKm : 0));
  const found: Point[] = fix ? [fix] : pair;
  const error = fix ? distanceKm(fix, truth) : null;

  return (
    <DemoFrame
      demo={demo} player={player} mode={mode} setMode={setMode} toggles={[{ name: 'Labels', on: labels, set: setLabels }]}
      onReset={() => {
        player.restart();
        setCount(1);
        setPlace(12);
        setClock(0);
        setSolve(false);
      }}
      assumptions="To scale. A flat slice through Earth, with satellites standing still."
      plot={
        <Plot
          font={18} bounds={{ left: 23_000, right: 24_000, up: 28_500, down: 8000 }} pad={{ up: 52, down: 30, left: 20, right: 20 }} summary={story(count, clockMs, solve)}
          live={(view) => <Signals view={view} sats={sats} ranges={ranges} player={player} />}
        >
          {(view) => (
            <>
              <clipPath id="below-title">
                <rect y="46" width={view.w} height={view.h} />
              </clipPath>
              <circle cx={view.cx} cy={view.cy} r={GPS_RADIUS_KM * view.scale} fill="none" stroke={INK.line} strokeDasharray="4 6" />
              <Globe cx={view.cx} cy={view.cy} radius={EARTH_RADIUS_KM * view.scale} />
              {sats.map((s, i) => {
                const [x, y] = view.at(s);
                return <circle key={i} cx={x} cy={y} r={Math.max(0, drawn[i]! * view.scale)} fill="none" stroke={INK.actual} strokeWidth="1.5" strokeOpacity="0.75" clipPath="url(#below-title)" />;
              })}
              {sats.map((s, i) => {
                const [x, y] = view.at(s);
                return (
                  <g key={i}>
                    <rect x={x - 9} y={y - 9} width="18" height="18" fill={INK.actual} stroke={INK.ground} strokeWidth="2" />
                    {labels && (
                      <Tag x={x + (i === 0 ? -16 : 16)} y={y + 5} end={i === 0}>
                        S{i + 1}, {format(msOfKm(measured[i]!), 1)} ms
                      </Tag>
                    )}
                  </g>
                );
              })}
              <Mark at={view.at(truth)} color={INK.target} label={labels ? 'Receiver' : ''} ring />
              {found.map((p, i) => (
                <Mark key={i} at={view.at(p)} color={INK.input} label={labels && (error === null || error > 400) ? 'Computed' : ''} />
              ))}
              <text x={18} y={30} fill={INK.warning} fontSize="22">
                {story(count, clockMs, solve)}
              </text>
            </>
          )}
        </Plot>
      }
      controls={
        <>
          <div className="flex items-center justify-between">
            <span className="font-medium">Satellites</span>
            <Choice label="Satellites" value={count} onChange={setCount} options={[1, 2, 3, 4].map((v) => ({ value: v, name: String(v) }))} />
          </div>
          <SliderField label="Receiver clock error" unit="ms" min={-10} max={10} step={0.1} decimals={1} minor={2.5} marks={[-10, -5, 0, 5, 10]} origin={0} value={clockMs} onChange={setClock} />
          <div className="flex items-center justify-between">
            <span className="font-medium">Solve for</span>
            <Choice
              label="Solve for" value={solve ? 'both' : 'place'} onChange={(v) => setSolve(v === 'both')}
              options={[
                { value: 'place', name: 'Position' },
                { value: 'both', name: 'Position + clock' },
              ]}
            />
          </div>
          <SliderField label="Receiver’s place on Earth" unit="°" min={-30} max={40} step={1} decimals={0} minor={10} marks={[-30, 0, 40]} origin={0} value={place} onChange={setPlace} />
        </>
      }
      readouts={
        <>
          <Readout label="Position error" value={error === null ? null : format(error)} unit="km" />
          <Readout label="Clock error found" value={fix && solve ? format(msOfKm(fix.clockKm), 1) : null} unit="ms" />
        </>
      }
      equations={
        <>
          <Eq>(x − X)² + (y − Y)² + (z − Z)² = c²(t − b)²</Eq>
          <p>
            X, Y, Z is the satellite and t its signal’s time. Real GPS has 4 unknowns: x, y, z and the receiver’s clock error b. Each satellite gives one equation, so it needs <strong className="font-medium">at least 4 satellites</strong>.
          </p>
          <p>This flat slice drops z, so 3 are enough here. 1 ms of clock error is {format(kmOfMs(1))} km of distance.</p>
        </>
      }
    />
  );
}

/** Radio waves leaving every satellite at once, about 33 times slower than real life. */
function Signals({ view, sats, ranges, player }: { view: View; sats: Point[]; ranges: number[]; player: Player }) {
  const timeS = useTime(player) % LOOP_S;
  const travelled = kmOfMs(timeS * 1000);
  return (
    <>
      {sats.map((s, i) => {
        const [x, y] = view.at(s);
        if (travelled <= 0 || travelled > ranges[i]!) return null;
        return <circle key={i} cx={x} cy={y} r={travelled * view.scale} fill="none" stroke={INK.input} strokeWidth="4" clipPath="url(#below-title)" />;
      })}
    </>
  );
}

function Mark({ at: [x, y], color, label, ring = false }: { at: [number, number]; color: string; label: string; ring?: boolean }) {
  return (
    <g>
      {ring ? <circle cx={x} cy={y} r="11" fill="none" stroke={color} strokeWidth="3" strokeDasharray="5 4" /> : <path d={`M${x - 9} ${y}h18M${x} ${y - 9}v18`} stroke={color} strokeWidth="4" />}
      {label && (
        <Tag x={x + 18} y={y + (ring ? 24 : -12)} color={color}>
          {label}
        </Tag>
      )}
    </g>
  );
}
