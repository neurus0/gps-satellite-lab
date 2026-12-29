import { inView, noise, randomFrom, skyGeometry, type SkySatellite } from '@lab/sim';
import { useEffect, useMemo, useState } from 'react';
import { Choice } from '../components/Choice';
import { format } from '../components/numeric';
import { Readout } from '../components/Panel';
import { SliderField } from '../components/SliderField';
import { INK } from '../viz/plot';
import { usePlayer, useTime, type Player } from '../viz/player';
import { DemoFrame, Eq, type DetailMode } from './DemoFrame';
import { Headline, Stage, type Size } from './Stage';
import type { DemoProps } from './demo-library';

const at = (azimuthDeg: number, elevationDeg: number): SkySatellite => ({ azimuthDeg, elevationDeg });
const SPREAD = [at(15, 72), at(60, 38), at(105, 20), at(140, 55), at(185, 32), at(230, 62), at(265, 25), at(315, 45), at(350, 22)];
const BUNCHED = [at(40, 50), at(62, 66), at(85, 46), at(66, 38), at(100, 62)];
const STREET = 2;
const FIXES = 240;
const LEVELS = [5, 10, 20, 50, 100, 200, 500, 1000];
type Kind = 'spread' | 'bunched' | 'street';

export default function SatelliteGeometry({ demo }: DemoProps) {
  const player = usePlayer();
  const [mode, setMode] = useState<DetailMode>('visual');
  const [kind, setKind] = useState<Kind>('spread');
  const [hills, setHills] = useState(10);
  const [sigma, setSigma] = useState(3);
  const [off, setOff] = useState<number[]>([]);
  const sky = kind === 'bunched' ? BUNCHED : SPREAD;
  const used = sky.map((s, i) => inView(s, hills, kind === 'street' ? STREET : 0) && !off.includes(i));
  const geometry = useMemo(() => skyGeometry(sky.filter((_, i) => used[i])), [kind, hills, off]);
  const unit = useMemo(() => {
    const random = randomFrom('geometry');
    return Array.from({ length: FIXES }, () => SPREAD.map(() => noise(random, 1, 3)));
  }, []);
  const fixes = geometry ? unit.map((u) => geometry.fix(u.slice(0, used.filter(Boolean).length).map((v) => v * sigma))) : [];
  const far = Math.max(0, ...fixes.map((f) => Math.max(Math.abs(f.eastM), Math.abs(f.northM))));
  const level = LEVELS.find((l) => l >= far) ?? LEVELS.at(-1)!;
  const count = used.filter(Boolean).length;

  // Dots appear one by one on Play, so the audience sees the scatter build up.
  useEffect(() => player.load({ rate: 60, endS: FIXES, stopAtEnd: true }), [player]);
  const choose = (k: Kind) => {
    setKind(k);
    setOff([]);
  };
  const layout = ({ w, h }: Size) => {
    const r = Math.min(w / 4 - 42, h / 2 - 68);
    return { r, cy: h / 2 + 4, left: w / 4 + 4, right: (3 * w) / 4 + 14 };
  };

  return (
    <DemoFrame
      demo={demo} player={player} mode={mode} setMode={setMode} toggles={[]}
      onReset={() => {
        choose('spread');
        setHills(10);
        setSigma(3);
        player.load({ rate: 60, endS: FIXES, stopAtEnd: true });
      }}
      assumptions="An example sky. Every dot is one position from the same kind of noise. Press Play to build it up."
      plot={
        <Stage
          summary={geometry ? `${count} satellites in use. PDOP ${format(geometry.pdop, 1)}. Positions scatter by about ${format(geometry.hdop * sigma, 1)} m on the map.` : `${count} satellites in use, too few for a position.`}
          live={(size) => <Dots player={player} fixes={fixes} level={level} {...layout(size)} />}
        >
          {(size) => {
            const { r, cy, left, right } = layout(size);
            return (
              <>
                <Headline>{!geometry ? 'Fewer than 4 satellites: no position' : geometry.pdop < 3 ? 'Spread out: errors stay small' : geometry.pdop < 6 ? 'Not so well spread: errors grow' : 'Bunched together: errors grow a lot'}</Headline>
                {[1, 2 / 3, 1 / 3].map((f) => (
                  <circle key={f} cx={left} cy={cy} r={r * f} fill="none" stroke={INK.line} />
                ))}
                <path d={`M${left - r} ${cy}h${2 * r}M${left} ${cy - r}v${2 * r}`} stroke={INK.line} />
                {hills > 0 && <circle cx={left} cy={cy} r={r * (1 - hills / 180)} fill="none" stroke={INK.warning} strokeOpacity="0.3" strokeWidth={(r * hills) / 90} />}
                {kind === 'street' && [1, -1].map((s) => <path key={s} d={wallPath(left, cy, r, s)} fill={INK.warning} fillOpacity="0.3" />)}
                <text x={left} y={cy - r - 8} textAnchor="middle" fill={INK.quiet}>
                  N
                </text>
                <text x={left} y={cy + r + 22} textAnchor="middle" fill={INK.quiet}>
                  Sky, seen from below
                </text>
                {sky.map((s, i) => {
                  const d = (r * (90 - s.elevationDeg)) / 90;
                  const a = (s.azimuthDeg * Math.PI) / 180;
                  // East is on the left when you look up.
                  const [x, y] = [left - d * Math.sin(a), cy - d * Math.cos(a)];
                  return (
                    <g key={i} style={{ cursor: 'pointer' }} onClick={() => setOff((o) => (o.includes(i) ? o.filter((v) => v !== i) : [...o, i]))}>
                      <circle cx={x} cy={y} r="17" fill="transparent" />
                      <rect x={x - 8} y={y - 8} width="16" height="16" fill={used[i] ? INK.input : INK.ground} stroke={used[i] ? INK.ground : INK.quiet} strokeWidth="2" />
                      {!used[i] && <path d={`M${x - 5} ${y - 5}l10 10m0 -10l-10 10`} stroke={INK.quiet} strokeWidth="2" />}
                    </g>
                  );
                })}
                {[-1, 0, 1].map((f) => (
                  <g key={f}>
                    <path d={`M${right + f * r} ${cy - r}v${2 * r}M${right - r} ${cy + f * r}h${2 * r}`} stroke={INK.line} />
                    <text x={right - r - 8} y={cy - f * r + 6} textAnchor="end" fill={INK.quiet} fontSize="15">
                      {format(f * level)}
                    </text>
                  </g>
                ))}
                <text x={right} y={cy + r + 22} textAnchor="middle" fill={INK.quiet}>
                  Positions on the map, m
                </text>
              </>
            );
          }}
        </Stage>
      }
      controls={
        <>
          <Choice label="Satellites are" value={kind} onChange={choose} options={[{ value: 'spread', name: 'Spread' }, { value: 'bunched', name: 'Bunched' }, { value: 'street', name: 'City street' }]} />
          <SliderField label="Hills block below" unit="°" min={0} max={60} step={5} decimals={0} minor={10} marks={[0, 20, 40, 60]} value={hills} onChange={setHills} />
          <SliderField label="Signal noise, σ" unit="m" min={0} max={10} step={0.5} decimals={1} minor={1} marks={[0, 5, 10]} value={sigma} onChange={setSigma} />
          <p className="text-[14px] leading-5 text-ink-2">Click a satellite to switch it off or on.</p>
        </>
      }
      readouts={
        <>
          <Readout label="In use" value={`${count} of ${sky.length}`} />
          <Readout label="PDOP" value={geometry && format(geometry.pdop, 1)} />
          <Readout label="Map error" value={geometry && format(geometry.hdop * sigma, 1)} unit="m" />
          <Readout label="Height error" value={geometry && format(geometry.vdop * sigma, 1)} unit="m" />
        </>
      }
      equations={
        <>
          <Eq value={geometry && `${format(geometry.pdop * sigma, 1)} m`}>typical error = PDOP × σ</Eq>
          <p>PDOP comes only from where the satellites are, not from how good the signals are. It covers map position and height together.</p>
          <p>Height is usually worse: every satellite is above you, and none are below.</p>
        </>
      }
    />
  );
}

function Dots({ player, fixes, level, r, cy, right }: { player: Player; fixes: { eastM: number; northM: number }[]; level: number; r: number; cy: number; right: number }) {
  const t = useTime(player);
  const shown = t === 0 ? fixes : fixes.slice(0, Math.ceil(t));
  return (
    <>
      {shown.map((f, i) => (
        <circle key={i} cx={right + (f.eastM / level) * r} cy={cy - (f.northM / level) * r} r="3" fill={INK.actual} fillOpacity="0.75" />
      ))}
      <circle cx={right} cy={cy} r="9" fill="none" stroke={INK.target} strokeWidth="3" strokeDasharray="5 4" />
    </>
  );
}

/** The part of the sky hidden by buildings along one side of a north-south street. */
function wallPath(cx: number, cy: number, r: number, side: number): string {
  const edge = Array.from({ length: 41 }, (_, i) => {
    const a = (i / 40) * Math.PI;
    const d = (r * (90 - (Math.atan(STREET * Math.sin(a)) * 180) / Math.PI)) / 90;
    return `${cx + side * d * Math.sin(a)} ${cy - d * Math.cos(a)}`;
  });
  return `M${edge.join('L')}A${r} ${r} 0 0 ${side > 0 ? 0 : 1} ${cx} ${cy - r}Z`;
}
