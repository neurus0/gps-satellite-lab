import type { AnchorHTMLAttributes, ButtonHTMLAttributes } from 'react';
import { Link } from '../router';

type Variant = 'primary' | 'secondary';

const base =
  'inline-flex h-11 items-center justify-center whitespace-nowrap rounded-control border px-5 text-[16px] font-medium transition-colors duration-150 active:translate-y-px';
const variants: Record<Variant, string> = {
  primary: 'border-orange-button bg-orange-button text-paper hover:border-orange-pressed hover:bg-orange-pressed',
  secondary: 'border-ink bg-paper text-ink hover:bg-ink hover:text-paper',
};
const disabled =
  'disabled:translate-y-0 disabled:border-rule disabled:bg-paper-2 disabled:text-ink-2-panel disabled:hover:bg-paper-2';

export function Button({ variant = 'secondary', className = '', ...rest }: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant }) {
  return <button type="button" className={`${base} ${variants[variant]} ${disabled} ${className}`} {...rest} />;
}

export function LinkButton({ variant = 'secondary', className = '', ...rest }: AnchorHTMLAttributes<HTMLAnchorElement> & { href: string; variant?: Variant }) {
  return <Link className={`${base} ${variants[variant]} ${className}`} {...rest} />;
}
