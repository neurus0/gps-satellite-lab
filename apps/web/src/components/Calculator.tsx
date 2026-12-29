import { EARTH_RADIUS_KM, MU_EARTH } from '@lab/sim';
import { useRef, useState } from 'react';
import { calculate, showAnswer } from './expression';

export interface Constant {
  symbol: string;
  name: string;
  value: number;
  /** How the value is written under the box. */
  text: string;
}
const EARTH: Constant[] = [
  { symbol: 'μ', name: 'mu', value: MU_EARTH, text: 'μ = 398600.44 km³/s²' },
  { symbol: 'R', name: 'Earth radius', value: EARTH_RADIUS_KM, text: 'R = 6371 km' },
];

const KEYS = [
  { text: '√(', name: 'square root' },
  { text: '²', name: 'squared' },
  { text: '^', name: 'to the power' },
  { text: '(', name: 'open bracket' },
  { text: ')', name: 'close bracket' },
  { text: 'π', name: 'pi' },
];

export function Calculator({ constants = EARTH, example = '4π² × 3' }: { constants?: Constant[]; example?: string }) {
  const keys = [...KEYS, ...constants.map((c) => ({ text: c.symbol, name: c.name })), { text: 'Ans', name: 'last answer' }];
  const box = useRef<HTMLInputElement>(null);
  const [text, setText] = useState('');
  const [answer, setAnswer] = useState(0);

  let value: number | null = null;
  let problem = '';
  if (text.trim()) {
    try {
      value = calculate(text, { ...Object.fromEntries(constants.map((c) => [c.symbol, c.value])), Ans: answer });
    } catch (e) {
      problem = (e as Error).message;
    }
  }

  const insert = (key: string) => {
    const el = box.current!;
    const from = el.selectionStart ?? text.length;
    const to = el.selectionEnd ?? text.length;
    setText(text.slice(0, from) + key + text.slice(to));
    requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(from + key.length, from + key.length);
    });
  };

  return (
    <div>
      <input
        ref={box}
        aria-label="Calculation"
        placeholder={`Example: ${example}`}
        className="num h-9 w-full rounded-control border border-ink bg-paper px-2 text-[16px] placeholder:font-normal placeholder:text-ink-2"
        autoComplete="off"
        spellCheck={false}
        value={text}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => {
          if (e.key !== 'Enter' || value === null) return;
          setAnswer(value);
          e.currentTarget.select();
        }}
      />
      <div className="mt-1.5 flex gap-1">
        {keys.map((k) => (
          <button
            key={k.text}
            type="button"
            aria-label={`Insert ${k.name}`}
            onClick={() => insert(k.text)}
            className="num h-7 flex-1 rounded-control border border-rule bg-paper text-[14px] hover:border-ink"
          >
            {k.text === '√(' ? '√' : k.text}
          </button>
        ))}
      </div>
      <p aria-live="polite" className="num mt-1.5 h-6 text-[18px] leading-6">
        {value !== null ? `= ${showAnswer(value)}` : <span className="font-sans text-[14px] font-normal text-ink-2-panel">{problem || constants.map((c) => c.text).join(', ')}</span>}
      </p>
    </div>
  );
}
