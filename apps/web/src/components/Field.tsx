import { useId, type InputHTMLAttributes, type SelectHTMLAttributes } from 'react';

const box = 'mt-1 block h-11 w-full rounded-control border border-ink bg-paper px-3 text-[16px]';

export function TextField({ label, note, className = '', ...rest }: InputHTMLAttributes<HTMLInputElement> & { label: string; note?: string }) {
  const id = useId();
  return (
    <div className={className}>
      <label htmlFor={id} className="font-medium">
        {label}
      </label>
      <input id={id} className={box} aria-describedby={note ? `${id}-note` : undefined} {...rest} />
      {note && (
        <p id={`${id}-note`} className="mt-1 text-[14px] text-ink-2">
          {note}
        </p>
      )}
    </div>
  );
}

export function SelectField({ label, options, empty, className = '', ...rest }: SelectHTMLAttributes<HTMLSelectElement> & { label: string; options: readonly string[]; empty: string }) {
  const id = useId();
  return (
    <div className={className}>
      <label htmlFor={id} className="font-medium">
        {label}
      </label>
      <select id={id} className={box} {...rest}>
        <option value="">{empty}</option>
        {options.map((o) => (
          <option key={o}>{o}</option>
        ))}
      </select>
    </div>
  );
}

/** Says what went wrong, in words as well as colour. */
export function Problem({ children }: { children: string | null }) {
  return (
    <div role="alert">
      {children && (
        <p className="border-l-4 border-rust bg-paper-2 px-4 py-2">
          <span className="font-medium text-rust-text">Not done. </span>
          {children}
        </p>
      )}
    </div>
  );
}
