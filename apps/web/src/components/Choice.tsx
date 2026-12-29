interface Props<T extends string | number> {
  label: string;
  options: { value: T; name: string }[];
  value: T | null;
  onChange: (value: T) => void;
  large?: boolean;
}

/** A row of joined buttons where one is chosen. */
export function Choice<T extends string | number>({ label, options, value, onChange, large = false }: Props<T>) {
  return (
    <div role="group" aria-label={label} className="flex shrink-0 overflow-hidden rounded-control border border-ink">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          aria-pressed={o.value === value}
          onClick={() => onChange(o.value)}
          className={`${large ? 'h-11 px-4 text-[20px]' : 'h-8 px-3 text-[15px]'} border-l border-ink bg-paper first:border-l-0 hover:bg-paper-2 aria-pressed:bg-ink aria-pressed:text-paper`}
        >
          {o.name}
        </button>
      ))}
    </div>
  );
}
