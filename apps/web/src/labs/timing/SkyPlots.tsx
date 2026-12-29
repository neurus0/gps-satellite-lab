import { EPOCH_S } from '@lab/sim';
import { format } from '../../components/numeric';
import { INK, Tag, useSize } from '../../viz/plot';
import { nameOf } from './text';

const font = (h: number) => (h > 480 ? 14 : 12);
const cover = 'absolute inset-0 block font-mono';

/** Satellites by direction, seen from the side. Clicking one switches it on or off. */
export function Sky({ elevationsDeg, used, onToggle }: { elevationsDeg: number[]; used: boolean[]; onToggle?: (i: number) => void }) {
  const { ref, w, h } = useSize();
  const r = Math.min(w / 2 - 44, h - 74);
  const [cx, cy] = [w / 2, (h + r) / 2 + 4];
  const summary = `Sky from the side. ${elevationsDeg.map((e, i) => `${nameOf(i)} at ${e} degrees, ${used[i] ? 'on' : 'off'}`).join('. ')}.`;
  return (
    <div ref={ref} className="relative min-h-0 min-w-0 flex-1 overflow-hidden">
      {r > 0 && (
        <svg width={w} height={h} className={cover} fontSize={font(h)} role="img" aria-label={summary}>
          <path d={`M${cx - r} ${cy}A${r} ${r} 0 0 1 ${cx + r} ${cy}`} fill="none" stroke={INK.line} />
          <path d={`M${cx - r - 30} ${cy}H${cx + r + 30}`} stroke={INK.quiet} strokeWidth="1.5" />
          <text x={cx} y={cy + 20} textAnchor="middle" fill={INK.quiet}>
            Receiver
          </text>
          {elevationsDeg.map((e, i) => {
            const a = (e * Math.PI) / 180;
            const [ux, uy] = [Math.cos(a), -Math.sin(a)];
            const [x, y] = [cx + r * ux, cy + r * uy];
            const on = used[i];
            return (
              <g key={i} onClick={onToggle && (() => onToggle(i))} style={onToggle && { cursor: 'pointer' }}>
                <path d={`M${cx} ${cy}L${x} ${y}`} stroke={on ? INK.input : INK.line} strokeWidth={on ? 1.5 : 1} strokeDasharray={on ? undefined : '3 5'} />
                <circle cx={x} cy={y} r="18" fill="transparent" />
                <rect x={x - 6} y={y - 6} width="12" height="12" fill={on ? INK.input : INK.ground} stroke={on ? INK.ground : INK.quiet} strokeWidth="1.5" />
                <text x={x + ux * 24} y={y + uy * 18 + 4} textAnchor="middle" fill={on ? INK.actual : INK.quiet}>
                  {nameOf(i)}
                </text>
              </g>
            );
          })}
          <rect x={cx - 5} y={cy - 5} width="10" height="10" fill={INK.actual} />
        </svg>
      )}
    </div>
  );
}

const LEVELS = [5, 10, 20, 50, 100, 200, 500, 1000, 2000, 5000];
const levelFor = (need: number) => LEVELS.find((l) => l >= need) ?? LEVELS.at(-1)!;

/** Where the computed position lands, relative to the true one. */
export function ErrorMap({ fix, cloud = [] }: { fix?: { xM: number; yM: number }; cloud?: { xM: number; yM: number }[] }) {
  const { ref, w, h } = useSize();
  const reaches = [...cloud, ...(fix ? [fix] : [])].map((p) => Math.max(Math.abs(p.xM), Math.abs(p.yM)));
  const level = levelFor(1.1 * Math.max(0, ...reaches));
  const half = Math.min(w / 2 - 40, h / 2 - 34);
  const [cx, cy] = [w / 2 + 12, h / 2 - 8];
  const k = half / level;
  return (
    <div ref={ref} className="relative min-h-0 min-w-0 flex-1 overflow-hidden">
      {half > 0 && (
        <svg width={w} height={h} className={cover} fontSize={font(h)} role="img" aria-label={fix ? `Computed position ${format(fix.xM, 1)} m along the ground and ${format(fix.yM, 1)} m in height from the true position.` : 'Computed positions scattered around the true position.'}>
          {[-1, -0.5, 0, 0.5, 1].map((f) => (
            <path key={f} d={`M${cx + f * half} ${cy - half}v${2 * half}M${cx - half} ${cy + f * half}h${2 * half}`} stroke={INK.line} strokeOpacity={f === 0 ? 1 : 0.55} fill="none" />
          ))}
          {[-1, 0, 1].map((f) => (
            <g key={f} fill={INK.quiet}>
              <text x={cx + f * half} y={cy + half + 16} textAnchor="middle">
                {format(f * level)}
              </text>
              <text x={cx - half - 6} y={cy - f * half + 4} textAnchor="end">
                {format(f * level)}
              </text>
            </g>
          ))}
          <text x={cx} y={cy + half + 32} textAnchor="middle" fill={INK.quiet}>
            Along the ground, m
          </text>
          <text x={cx - half + 6} y={cy - half + 16} fill={INK.quiet}>
            Height, m
          </text>
          {cloud.map((p, i) => (
            <circle key={i} cx={cx + p.xM * k} cy={cy - p.yM * k} r="2" fill={INK.actual} fillOpacity="0.7" />
          ))}
          <circle cx={cx} cy={cy} r="8" fill="none" stroke={INK.target} strokeWidth="2" strokeDasharray="4 3" />
          <Tag x={cx + 13} y={cy + 18} color={INK.target}>
            True
          </Tag>
          {fix && (
            <>
              <path d={`M${cx} ${cy}L${cx + fix.xM * k} ${cy - fix.yM * k}`} stroke={INK.actual} />
              <circle cx={cx + fix.xM * k} cy={cy - fix.yM * k} r="4.5" fill={INK.actual} stroke={INK.ground} />
              <Tag x={cx + fix.xM * k + (fix.xM > level / 3 ? -10 : 10)} y={cy - fix.yM * k - 10} end={fix.xM > level / 3}>
                Computed
              </Tag>
            </>
          )}
        </svg>
      )}
    </div>
  );
}

/** One bar per satellite: how much its signal disagrees with the solution. */
export function ResidualBars({ residualsM, used }: { residualsM: number[] | null; used: boolean[] }) {
  const { ref, w, h } = useSize();
  const level = levelFor(1.1 * Math.max(0, ...(residualsM ?? []).map(Math.abs)));
  const [left, right, top, bottom] = [46, 12, 30, 30];
  const mid = (top + h - bottom) / 2;
  const k = (h - top - bottom) / 2 / level;
  const gap = (w - left - right) / used.length;
  return (
    <div ref={ref} className="relative min-h-0 min-w-0 flex-1 overflow-hidden">
      {k > 0 && (
        <svg width={w} height={h} className={cover} fontSize={font(h)} role="img" aria-label="Residual of each satellite, in metres.">
          <text x={left} y={18} fill={INK.quiet}>
            Residual, m
          </text>
          {[-1, -0.5, 0, 0.5, 1].map((f) => (
            <g key={f}>
              <path d={`M${left} ${mid - f * level * k}H${w - right}`} stroke={INK.line} strokeOpacity={f === 0 ? 1 : 0.55} />
              <text x={left - 6} y={mid - f * level * k + 4} textAnchor="end" fill={INK.quiet}>
                {format(f * level, level < 10 && f % 1 ? 1 : 0)}
              </text>
            </g>
          ))}
          {used.map((on, i) => {
            const v = residualsM?.[i] ?? 0;
            const x = left + gap * (i + 0.5);
            const size = Math.min(34, gap * 0.55);
            return (
              <g key={i}>
                {residualsM && <rect x={x - size / 2} y={mid - Math.max(0, v) * k} width={size} height={Math.max(1, Math.abs(v) * k)} fill={on ? INK.actual : 'none'} stroke={INK.actual} strokeDasharray={on ? undefined : '4 3'} />}
                <text x={x} y={h - 9} textAnchor="middle" fill={on ? INK.actual : INK.quiet}>
                  {nameOf(i)}
                  {!on && ' off'}
                </text>
              </g>
            );
          })}
        </svg>
      )}
    </div>
  );
}

/** One small graph per satellite, all on the same scale, so shapes can be compared. */
export function ResidualHistory({ seriesM, used }: { seriesM: (number[] | null)[]; used: boolean[] }) {
  const { ref, w, h } = useSize();
  const level = levelFor(1.05 * Math.max(0, ...seriesM.flatMap((e) => (e ?? []).map(Math.abs))));
  const [cols, rows] = [2, Math.ceil(used.length / 2)];
  const [cw, ch] = [(w - 12) / cols, (h - 22) / rows];
  const [left, top, bottom] = [44, 18, 6];
  const minutes = (seriesM.length * EPOCH_S) / 60;
  return (
    <div ref={ref} className="relative min-h-0 min-w-0 flex-1 overflow-hidden">
      {ch > 40 && (
        <svg width={w} height={h} className={cover} fontSize={12} role="img" aria-label={`Residual of each satellite over ${minutes} minutes, in metres.`}>
          {used.map((on, i) => {
            const [x0, y0] = [(i % cols) * cw + left, Math.floor(i / cols) * ch + top];
            const [pw, ph] = [cw - left - 8, ch - top - bottom];
            const y = (v: number) => y0 + ph / 2 - (v / level) * (ph / 2);
            const line = seriesM.map((e, t) => (e ? `${x0 + (t / (seriesM.length - 1)) * pw} ${y(e[i]!)}` : '')).filter(Boolean);
            return (
              <g key={i}>
                <rect x={x0} y={y0} width={pw} height={ph} fill="none" stroke={INK.line} />
                <path d={`M${x0} ${y(0)}h${pw}`} stroke={INK.line} />
                <text x={x0} y={y0 - 5} fill={on ? INK.actual : INK.quiet}>
                  {nameOf(i)}
                  {!on && ', off'}
                </text>
                {[1, 0, -1].map((f) => (
                  <text key={f} x={x0 - 5} y={y(f * level) + (f === 1 ? 9 : f === -1 ? -1 : 4)} textAnchor="end" fill={INK.quiet}>
                    {format(f * level)}
                  </text>
                ))}
                {line.length > 0 && <path d={`M${line.join('L')}`} fill="none" stroke={INK.actual} strokeWidth="1.5" strokeDasharray={on ? undefined : '5 3'} />}
              </g>
            );
          })}
          <text x={w / 2} y={h - 6} textAnchor="middle" fill={INK.quiet}>
            Residual in m, over {minutes} min
          </text>
        </svg>
      )}
    </div>
  );
}
