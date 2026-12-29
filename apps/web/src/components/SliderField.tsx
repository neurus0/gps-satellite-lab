import { useId, useState, type CSSProperties } from 'react';
import { format, fraction, parseTyped, snap, type NumericRange } from './numeric';

interface Props extends NumericRange {
  label: string;
  unit: string;
  value: number;
  onChange: (value: number) => void;
  /** Labelled scale marks. */
  marks: number[];
  /** Spacing of the small unlabelled marks. */
  minor: number;
  /** Decimals on the scale marks. */
  markDecimals?: number;
  /** The filled part of the track starts here. Defaults to the minimum. */
  origin?: number;
  /** Fixed value: shows the number without the slider. */
  disabled?: boolean;
  note?: string;
}

export function SliderField({ label, unit, value, onChange, marks, minor, markDecimals = 0, origin, disabled, note, ...range }: Props) {
  const { min, max, step, decimals } = range;
  const id = useId();
  const [draft, setDraft] = useState<string | null>(null);
  const [problem, setProblem] = useState<string | null>(null);

  const commit = () => {
    if (draft === null) return;
    const typed = parseTyped(draft);
    setDraft(null);
    if (typed === null) return setProblem('Enter a number.');
    const next = snap(typed, range);
    const outside = typed < min || typed > max;
    setProblem(outside ? `Range is ${format(min, decimals)} to ${format(max, decimals)} ${unit}.` : null);
    if (next !== value) onChange(next);
  };

  const at = fraction(value, min, max);
  const from = fraction(origin ?? min, min, max);
  const place = (v: number): CSSProperties => ({ left: `calc(6px + ${fraction(v, min, max)} * (100% - 12px))` });
  const minors = Array.from({ length: Math.round((max - min) / minor) + 1 }, (_, i) => min + i * minor).filter((v) => v <= max);
  const message = problem ?? note;

  return (
    <div>
      <div className="flex items-center justify-between gap-3">
        <label htmlFor={`${id}-n`} className="font-medium">
          {label}
        </label>
        <div className="flex h-9 w-36 items-center rounded-control border border-ink bg-paper pr-2 focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-ink">
          <input
            id={`${id}-n`}
            className="num w-full min-w-0 bg-transparent px-2 text-right text-[18px] outline-none disabled:text-ink-2"
            inputMode="decimal"
            autoComplete="off"
            disabled={disabled}
            aria-describedby={message ? `${id}-m` : undefined}
            aria-invalid={problem !== null}
            value={draft ?? format(value, decimals)}
            onFocus={(e) => e.target.select()}
            onChange={(e) => setDraft(e.target.value)}
            onBlur={commit}
            onKeyDown={(e) => e.key === 'Enter' && commit()}
          />
          <span className="num text-[13px] text-ink-2">{unit}</span>
        </div>
      </div>
      {!disabled && (
        <>
          <input
            type="range"
            className="slider mt-1 short:mt-0"
            aria-label={`${label} slider`}
            aria-valuetext={`${format(value, decimals)} ${unit}`}
            min={min}
            max={max}
            step={step}
            value={value}
            style={{ '--from': Math.min(from, at), '--to': Math.max(from, at) } as CSSProperties}
            onChange={(e) => {
              setProblem(null);
              setDraft(null);
              onChange(snap(Number(e.target.value), range));
            }}
          />
          <div aria-hidden="true" className="relative h-[22px] short:-mt-0.5 short:h-[20px]">
            {minors.map((v) => (
              <span key={v} className="absolute top-0 h-1 w-px bg-ink-2" style={place(v)} />
            ))}
            {marks.map((v) => (
              <span key={v} className="absolute top-0 flex -translate-x-1/2 flex-col items-center" style={place(v)}>
                <span className="h-1.5 w-px bg-ink" />
                <span className="num text-[12px] leading-4 text-ink-2-panel">{format(v, markDecimals)}</span>
              </span>
            ))}
          </div>
        </>
      )}
      {message && (
        <p
          id={`${id}-m`}
          role={problem ? 'alert' : undefined}
          className={`text-[14px] leading-5 ${problem ? 'text-rust-text' : 'text-ink-2-panel'}`}
        >
          {message}
        </p>
      )}
    </div>
  );
}
