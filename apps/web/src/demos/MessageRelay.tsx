import { lookAt, travelMs, type Place } from '@lab/sim';
import { useEffect, useState } from 'react';
import { Button } from '../components/Button';
import { format } from '../components/numeric';
import { Readout } from '../components/Panel';
import { SliderField } from '../components/SliderField';
import { Globe, INK, Tag } from '../viz/plot';
import { usePlayer, useTime, type Player } from '../viz/player';
import { DemoFrame, Eq, type DetailMode } from './DemoFrame';
import { Headline, Stage, type Size } from './Stage';
import type { DemoProps } from './demo-library';

const PLACES: Place[] = [
  { name: 'Mumbai', latitudeDeg: 19.08, longitudeDeg: 72.88 },
  { name: 'Delhi', latitudeDeg: 28.61, longitudeDeg: 77.21 },
  { name: 'Port Blair', latitudeDeg: 11.62, longitudeDeg: 92.73 },
  { name: 'Singapore', latitudeDeg: 1.35, longitudeDeg: 103.82 },
  { name: 'Tokyo', latitudeDeg: 35.68, longitudeDeg: 139.69 },
  { name: 'Nairobi', latitudeDeg: -1.29, longitudeDeg: 36.82 },
  { name: 'London', latitudeDeg: 51.51, longitudeDeg: -0.13 },
];
/** The drawn globe faces this longitude. */
const FACING = 78;
const GEO_KM = 35_786;
const SHOWN_S = 5;
const rad = (d: number) => (d * Math.PI) / 180;

export default function MessageRelay({ demo }: DemoProps) {
  const player = usePlayer();
  const [mode, setMode] = useState<DetailMode>('visual');
  const [message, setMessage] = useState('Namaste');
  const [from, setFrom] = useState(0);
  const [to, setTo] = useState(4);
  const [longitude, setLongitude] = useState(83);
  const [altitude, setAltitude] = useState(GEO_KM);
  const [a, b] = [PLACES[from]!, PLACES[to]!];
  const [up, down] = [lookAt(a, longitude, altitude), lookAt(b, longitude, altitude)];
  const hidden = [[a, up], [b, down]].flatMap(([p, l]) => ((l as typeof up).elevationDeg < 0 ? [(p as Place).name] : []));
  const seen = hidden.length === 0;
  const [upMs, downMs] = [travelMs(up.rangeKm), travelMs(down.rangeKm)];
  const totalS = (upMs + downMs) / 1000;
  const ready = () => player.load({ rate: totalS / SHOWN_S, endS: totalS, stopAtEnd: true });
  useEffect(ready, [player, from, to, longitude, altitude]);
  const send = () => {
    ready();
    player.play();
  };
  const layout = ({ w, h }: Size) => {
    const r = Math.min((h - 172) / 2, w * 0.24);
    const [cx, cy] = [w / 2, h - r - 44];
    const spot = (p: Place) => {
      const [lat, lon] = [rad(p.latitudeDeg), rad(p.longitudeDeg - FACING)];
      return [cx + r * Math.cos(lat) * Math.sin(lon), cy - r * Math.sin(lat)] as const;
    };
    return { r, cx, cy, a: spot(a), b: spot(b), s: [cx + ((longitude - FACING) / 80) * w * 0.36, 88] as const };
  };
  const pick = (label: string, value: number, set: (v: number) => void) => (
    <select aria-label={label} value={value} onChange={(e) => set(Number(e.target.value))} className="h-9 min-w-0 flex-1 rounded-control border border-ink bg-paper px-1.5 text-[15px]">
      {PLACES.map((p, i) => (
        <option key={p.name} value={i}>
          {p.name}
        </option>
      ))}
    </select>
  );
  return (
    <DemoFrame
      demo={demo} player={player} mode={mode} setMode={setMode} toggles={[]}
      onReset={() => {
        setMessage('Namaste');
        setFrom(0);
        setTo(4);
        setLongitude(83);
        setAltitude(GEO_KM);
        ready();
      }}
      assumptions="Travel time only: real systems add processing time. Cities to scale, but not the satellite’s height."
      plot={
        <Stage
          summary={seen ? `From ${a.name} to ${b.name} through the satellite takes ${format(upMs + downMs)} ms.` : `${hidden.join(' and ')} can’t see the satellite.`}
          live={(size) => seen && <Travelling player={player} upS={upMs / 1000} downS={downMs / 1000} message={message.trim() || '…'} {...layout(size)} />}
        >
          {(size) => {
            const v = layout(size);
            return (
              <>
                <Globe cx={v.cx} cy={v.cy} radius={v.r} />
                {seen && <path d={`M${v.a.join(' ')}L${v.s.join(' ')}L${v.b.join(' ')}`} fill="none" stroke={INK.quiet} strokeWidth="2" strokeDasharray="5 6" />}
                <rect x={v.s[0] - 11} y={v.s[1] - 11} width="22" height="22" fill={INK.actual} />
                <path d={`M${v.s[0] - 36} ${v.s[1]}h72`} stroke={INK.actual} strokeWidth="5" />
                {[{ p: a, at: v.a, dy: 0 }, { p: b, at: v.b, dy: from === to ? 20 : 0 }].map(({ p, at, dy }, i) => (
                  <g key={i}>
                    <circle cx={at[0]} cy={at[1]} r="7" fill={i ? INK.target : INK.input} stroke={INK.ground} strokeWidth="2" />
                    <Tag x={at[0] + (at[0] > v.cx ? 12 : -12)} y={at[1] + 20 + dy} color={i ? INK.target : INK.input} end={at[0] <= v.cx}>
                      {p.name}
                    </Tag>
                  </g>
                ))}
                <Headline>{seen ? `${a.name} to ${b.name}: ${format(upMs + downMs)} ms` : `${hidden.join(' and ')} can’t see the satellite`}</Headline>
              </>
            );
          }}
        </Stage>
      }
      controls={
        <>
          <div className="flex gap-2">
            <input aria-label="Message" maxLength={18} value={message} onChange={(e) => setMessage(e.target.value)} className="h-9 min-w-0 flex-1 rounded-control border border-ink bg-paper px-2 text-[16px]" />
            <Button variant="primary" className="h-9!" disabled={!seen} onClick={send}>
              Send
            </Button>
          </div>
          <div className="flex items-center gap-2">
            {pick('From', from, setFrom)}
            <span>to</span>
            {pick('To', to, setTo)}
          </div>
          <SliderField label="Satellite over" unit="°E" min={0} max={150} step={1} decimals={0} minor={25} marks={[0, 75, 150]} value={longitude} onChange={setLongitude} />
          <SliderField label="Height" unit="km" min={500} max={36_000} step={1} decimals={0} minor={5000} marks={[500, 18_000, 36_000]} value={altitude} onChange={setAltitude} />
        </>
      }
      readouts={
        <>
          <Readout label="Up" value={seen ? format(upMs) : null} unit="ms" />
          <Readout label="Down" value={seen ? format(downMs) : null} unit="ms" />
        </>
      }
      equations={
        <>
          <Eq value={seen && `${format(upMs + downMs)} ms`}>delay = (distance up + distance down) / c</Eq>
          <p>
            Up {format(up.rangeKm)} km, down {format(down.rangeKm)} km. In the sky at {format(up.elevationDeg)}° and {format(down.elevationDeg)}°.
          </p>
          <p>Through a geostationary satellite it takes at least 239 ms. That is why satellite phone calls have a gap.</p>
        </>
      }
    />
  );
}

function Travelling({ player, upS, downS, message, a, b, s }: { player: Player; upS: number; downS: number; message: string; a: readonly [number, number]; b: readonly [number, number]; s: readonly [number, number] }) {
  const t = useTime(player);
  if (t === 0) return null;
  const rising = t < upS;
  const f = rising ? t / upS : Math.min(1, (t - upS) / downS);
  const [p, q] = rising ? [a, s] : [s, b];
  const arrived = t >= upS + downS;
  const width = message.length * 11 + 22;
  const [x, y] = [p[0] + (q[0] - p[0]) * f, p[1] + (q[1] - p[1]) * f - (arrived ? 34 : 0)];
  return (
    <g>
      <rect x={x - width / 2} y={y - 16} width={width} height="32" fill={arrived ? INK.target : INK.input} stroke={INK.ground} strokeWidth="2" />
      <text x={x} y={y + 6} textAnchor="middle" fill={INK.ground}>
        {message}
      </text>
    </g>
  );
}
