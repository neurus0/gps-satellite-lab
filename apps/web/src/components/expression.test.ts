import { describe, expect, it } from 'vitest';
import { calculate, showAnswer } from './expression';

const names = { μ: 398600.4418, R: 6371, Ans: 2 };
const is = (text: string, value: number) => expect(calculate(text, names), text).toBeCloseTo(value, 6);

describe('calculate', () => {
  it('follows the usual order', () => {
    is('1+2*3', 7);
    is('-2^2', -4);
    is('2^3^2', 512);
    is('2^-1', 0.5);
    is('(1+2)*3', 9);
    is('8/2/2', 2);
    is('10 − 4 − 3', 3);
  });
  it('reads written-together products like a Casio', () => {
    is('1/2π', 1 / (2 * Math.PI));
    is('4π²', 4 * Math.PI ** 2);
    is('2(3+4)', 14);
    is('2√9', 6);
    is('πR', Math.PI * 6371);
    is('√9²', 9);
  });
  it('does the lab’s own sums', () => {
    is('√(μ/(R+400))', 7.672598648);
    is('√(μ(2/(R+400) − 1/9071))', 8.590416628);
    expect(calculate('(μ*(115*60)²/4π²)^(1/3)', names)).toBeCloseTo(7833.552, 3);
    is('Ans*2', 4);
    is('1,200+1', 1201);
    is('cos(60)', 0.5);
  });
  it('explains what is wrong', () => {
    const says = (text: string) => {
      try {
        return calculate(text, names);
      } catch (e) {
        return (e as Error).message;
      }
    };
    expect(says('2*(3')).toMatch(/bracket/);
    expect(says('2)')).toMatch(/extra/);
    expect(says('v+1')).toMatch(/“v”/);
    expect(says('√(0-4)')).toMatch(/real/);
    expect(says('1/0')).toMatch(/real/);
    expect(says('3 $ 4')).toMatch(/\$/);
    expect(says('5+')).toMatch(/Unfinished/);
  });
});

it('shows sensible digits', () => {
  expect(showAnswer(7.672598648)).toBe('7.672599');
  expect(showAnswer(-0.5)).toBe('\u22120.5');
  expect(showAnswer(4.807e11)).toBe('4.80700 × 10^11');
});
