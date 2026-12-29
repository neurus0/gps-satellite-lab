/** Named values the calculator knows. */
export type Names = Record<string, number>;

type Token = { kind: 'number'; value: number } | { kind: 'op'; value: string };
const FUNCTIONS: Record<string, (x: number) => number> = {
  '√': Math.sqrt,
  sqrt: Math.sqrt,
  sin: (d) => Math.sin((d * Math.PI) / 180),
  cos: (d) => Math.cos((d * Math.PI) / 180),
  tan: (d) => Math.tan((d * Math.PI) / 180),
};

function tokens(text: string, names: Names): Token[] {
  const out: Token[] = [];
  const clean = text.replace(/[\u2212\u2013]/g, '-').replace(/[×·]/g, '*').replace(/÷/g, '/').replace(/,(?=\d{3})/g, '').replace(/²/g, '^2').replace(/³/g, '^3');
  const pattern = /\s*(?:(\d+\.?\d*(?:[eE][+-]?\d+)?|\.\d+)|([A-Za-zμπ]+)|([-+*/^()√]))/y;
  let at = 0;
  while (at < clean.trimEnd().length) {
    pattern.lastIndex = at;
    const m = pattern.exec(clean);
    if (!m) throw new Error(`Can’t read “${clean.slice(at).trim()[0]}”.`);
    at = pattern.lastIndex;
    if (m[1]) out.push({ kind: 'number', value: Number(m[1]) });
    else if (m[2]) {
      if (m[2] in FUNCTIONS) out.push({ kind: 'op', value: m[2] });
      else if (m[2] in names) out.push({ kind: 'number', value: names[m[2]]! });
      else if ([...m[2]].every((c) => c in names)) out.push(...[...m[2]].map((c) => ({ kind: 'number' as const, value: names[c]! })));
      else throw new Error(`“${m[2]}” isn’t known here. Type its number.`);
    } else out.push({ kind: 'op', value: m[3]! });
  }
  return out;
}

/**
 * Work out a typed expression. Angles are in degrees.
 * As on Casio fx calculators, written-together products bind tighter than ÷: 1/2π means 1/(2π).
 */
export function calculate(text: string, names: Names = {}): number {
  const list = tokens(text, { π: Math.PI, pi: Math.PI, ...names });
  let i = 0;
  const peek = () => list[i];
  const isOp = (...ops: string[]) => peek()?.kind === 'op' && ops.includes(peek()!.value as string);
  const expect = (op: string) => {
    if (!isOp(op)) throw new Error(op === ')' ? 'A bracket isn’t closed.' : 'Unfinished.');
    i++;
  };

  const sum = (): number => {
    let v = product();
    while (isOp('+', '-')) v = list[i++]!.value === '+' ? v + product() : v - product();
    return v;
  };
  const product = (): number => {
    let v = signed();
    while (isOp('*', '/')) v = list[i++]!.value === '*' ? v * signed() : v / signed();
    return v;
  };
  const signed = (): number => {
    if (isOp('-')) return i++, -signed();
    if (isOp('+')) return i++, signed();
    return joined();
  };
  const joined = (): number => {
    let v = power();
    while (peek()?.kind === 'number' || isOp('(', ...Object.keys(FUNCTIONS))) v *= power();
    return v;
  };
  const power = (): number => {
    const base = atom();
    if (!isOp('^')) return base;
    i++;
    const negative = isOp('-');
    if (negative) i++;
    const exponent = power();
    return base ** (negative ? -exponent : exponent);
  };
  const atom = (): number => {
    const t = list[i++];
    if (!t) throw new Error('Unfinished.');
    if (t.kind === 'number') return t.value;
    if (t.value === '(') {
      const v = sum();
      expect(')');
      return v;
    }
    const f = FUNCTIONS[t.value];
    if (!f) throw new Error('Unfinished.');
    return f(atom());
  };

  const v = sum();
  if (i < list.length) throw new Error('There is an extra bracket.');
  if (!Number.isFinite(v)) throw new Error('That has no real answer.');
  return v;
}

/** Seven significant figures: enough for the lab, without false precision. */
export function showAnswer(v: number): string {
  if (v === 0) return '0';
  const size = Math.abs(v);
  const text = size >= 1e9 || size < 1e-4 ? v.toExponential(5).replace('e+', ' × 10^').replace('e-', ' × 10^−') : String(Number(v.toPrecision(7)));
  return text.replace(/^-/, '\u2212');
}
