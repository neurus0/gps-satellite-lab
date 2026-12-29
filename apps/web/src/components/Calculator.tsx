import { EARTH_RADIUS_KM, MU_EARTH } from '@lab/sim';
import { useRef, useState } from 'react';
import { calculate, showAnswer } from './expression';

const KEYS = [
  { text: '√(', name: 'square root' },
  { text: '²', name: 'squared' },
  { text: '^', name: 'to the power' },
  { text: '(', name: 'open bracket' },
  { text: ')', name: 'close bracket' },
  { text: 'π', name: 'pi' },
  { text: 'μ', name: 'mu' },
  { text: 'R', name: 'Earth radius' },
  { text: 'Ans', name: 'last answer' },
];

export function Calculator() {
  const box = useRef<HTMLInputElement>(null);
  const [text, setText] = useState('');
  const [answer, setAnswer] = useState(0);

  let value: number | null = null;
  let problem = '';
  if (text.trim()) {
    try {
      value = calculate(text, { μ: MU_EARTH, R: EARTH_RADIUS_KM, Ans: answer });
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
        placeholder="Example: 4π² × 3"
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
        {KEYS.map((k) => (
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
        {value !== null ? `= ${showAnswer(value)}` : <span className="font-sans text-[14px] font-normal text-ink-2-panel">{problem || 'μ = 398600.44 km³/s²,  R = 6371 km'}</span>}
      </p>
    </div>
  );
}
