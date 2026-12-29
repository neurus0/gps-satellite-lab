export interface NumericRange {
  min: number;
  max: number;
  step: number;
  decimals: number;
}

/** Clamp to the range and snap to the nearest step, without floating-point tails. */
export function snap(value: number, { min, max, step, decimals }: NumericRange): number {
  const clamped = Math.min(max, Math.max(min, value));
  const snapped = min + Math.round((clamped - min) / step) * step;
  const rounded = Number(Math.min(max, snapped).toFixed(decimals));
  return rounded === 0 ? 0 : rounded; // no −0
}

/** Read typed input. Accepts a true minus sign, thousands commas and spaces. Null if it isn't a number. */
export function parseTyped(text: string): number | null {
  const cleaned = text.replace(/[\u2212\u2013]/g, '-').replace(/[,\s]/g, '');
  if (!/^[+-]?(\d+\.?\d*|\.\d+)$/.test(cleaned)) return null;
  return Number(cleaned);
}

/** Show a value with a true minus sign, and commas from five digits up. */
export function format(value: number, decimals = 0): string {
  const [whole = '', part] = Math.abs(value).toFixed(decimals).split('.');
  const grouped = whole.length > 4 ? whole.replace(/\B(?=(\d{3})+$)/g, ',') : whole;
  const text = part ? `${grouped}.${part}` : grouped;
  return value < 0 && /[1-9]/.test(text) ? `\u2212${text}` : text;
}

/** Position of a value along a range, 0 to 1. */
export const fraction = (value: number, min: number, max: number): number => (value - min) / (max - min);
