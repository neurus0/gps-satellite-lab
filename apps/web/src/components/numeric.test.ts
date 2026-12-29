import { describe, expect, it } from 'vitest';
import { format, parseTyped, snap } from './numeric';

const speed = { min: 5, max: 12, step: 0.01, decimals: 2 };
const altitude = { min: 200, max: 3000, step: 10, decimals: 0 };
const angle = { min: -20, max: 20, step: 0.1, decimals: 1 };

describe('snap', () => {
  it('snaps to the step', () => {
    expect(snap(7.6726, speed)).toBe(7.67);
    expect(snap(404, altitude)).toBe(400);
    expect(snap(0.04, angle)).toBe(0);
    expect(Object.is(snap(-0.04, angle), -0)).toBe(false);
  });
  it('clamps to the range', () => {
    expect(snap(50, speed)).toBe(12);
    expect(snap(-1, altitude)).toBe(200);
  });
  it('keeps every reachable step exact', () => {
    for (let i = 0; i <= 700; i++) {
      const v = Number((5 + i / 100).toFixed(2));
      expect(snap(v, speed)).toBe(v);
    }
  });
});

describe('parseTyped', () => {
  it('reads ordinary and typographic numbers', () => {
    expect(parseTyped('7.67')).toBe(7.67);
    expect(parseTyped('1,200')).toBe(1200);
    expect(parseTyped('\u22123.5')).toBe(-3.5);
    expect(parseTyped(' 8. ')).toBe(8);
  });
  it('rejects anything else', () => {
    for (const bad of ['', '-', 'abc', '7.6.7', '1e5', 'Infinity', '7 km']) expect(parseTyped(bad)).toBeNull();
  });
});

it('formats with a true minus sign', () => {
  expect(format(-3.5, 1)).toBe('\u22123.5');
  expect(format(400)).toBe('400');
  expect(format(8000)).toBe('8000');
  expect(format(-35786.4)).toBe('\u221235,786');
  expect(format(-0.001, 1)).toBe('0.0');
});
