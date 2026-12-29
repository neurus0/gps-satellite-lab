import { useEffect, useState } from 'react';
import { format, parseTyped, snap, type NumericRange } from './numeric';

interface Props extends NumericRange {
  label: string;
  unit?: string;
  value: number | null;
  onChange: (value: number | null) => void;
  disabled?: boolean;
  className?: string;
}

/** A typed number that may be empty. Takes effect while typing, and tidies itself on leaving. */
export function NumberBox({ label, unit, value, onChange, disabled, className = '', ...range }: Props) {
  const [draft, setDraft] = useState<string | null>(null);
  // A value from elsewhere, such as a click on the map, replaces what was typed.
  useEffect(() => setDraft((d) => (d !== null && read(d, range) === value ? d : null)), [value]);
  const bad = draft !== null && draft.trim() !== '' && read(draft, range) === null;
  return (
    <span className={`inline-flex h-7 items-center rounded-control border bg-paper focus-within:outline-2 focus-within:outline-offset-1 focus-within:outline-ink ${bad ? 'border-rust' : 'border-ink'} ${className}`}>
      <input
        aria-label={label}
        aria-invalid={bad}
        title={bad ? `From ${format(range.min, range.decimals)} to ${format(range.max, range.decimals)}` : undefined}
        className="num w-full min-w-0 bg-transparent px-1.5 text-right text-[15px] outline-none disabled:text-ink-2"
        inputMode="decimal"
        autoComplete="off"
        disabled={disabled}
        value={draft ?? (value === null ? '' : format(value, range.decimals))}
        onChange={(e) => {
          setDraft(e.target.value);
          onChange(read(e.target.value, range));
        }}
        onBlur={() => setDraft(null)}
        onKeyDown={(e) => e.key === 'Enter' && setDraft(null)}
      />
      {unit && <span className="num whitespace-nowrap pr-1.5 text-[13px] text-ink-2">{unit}</span>}
    </span>
  );
}

function read(text: string, range: NumericRange): number | null {
  const v = parseTyped(text);
  return v === null || v < range.min || v > range.max ? null : snap(v, range);
}
