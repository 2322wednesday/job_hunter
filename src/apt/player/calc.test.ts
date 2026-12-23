import { describe, expect, it } from 'vitest';
import { display, emptyCalc, parse, press, show, typed, type Calc, type Key } from './calc';

/** "12+3=" with - * / for the printed signs, "n" = ±, "<" = ⌫ */
const run = (keys: string, from: Calc = emptyCalc()): Calc =>
  [...keys].reduce((c, k) => press(c, (({ '-': '−', '*': '×', '/': '÷', n: '±', '<': '⌫' }) as Record<string, string>)[k] as Key ?? (k as Key)), from);
const out = (keys: string) => display(run(keys));

describe('calculator', () => {
  it('is exact with decimals', () => {
    expect(out('0.1+0.2=')).toBe('0.3');
    expect(out('1.1*1.1=')).toBe('1.21');
    expect(out('4.35*100=')).toBe('435');
    expect(out('1/3*3=')).toBe('1');
  });
  it('works step by step and shows the step', () => {
    const c = run('2+3*');
    expect(display(c)).toBe('5');
    expect(c.line).toBe('5 ×');
    const d = run('4=', c);
    expect(display(d)).toBe('20');
    expect(d.line).toBe('5 × 4 =');
    expect(d.last).toBe('5 × 4 = 20');
  });
  it('keeps the last calculation readable while a new one is typed', () => {
    const c = run('1200*0.35=7');
    expect(display(c)).toBe('7');
    expect(c.line).toBe('');
    expect(c.last).toBe('1,200 × 0.35 = 420');
    expect(run('C', c).last).toBe('1,200 × 0.35 = 420');
  });
  it('percent', () => {
    expect(out('35%')).toBe('0.35');
    expect(out('200*15%')).toBe('30');
    expect(out('200+10%')).toBe('220');
    expect(out('200-10%')).toBe('180');
    expect(out('30/60%')).toBe('50');
    expect(out('200+10%=')).toBe('220'); // the "=" changes nothing
    expect(out('200*15%==')).toBe('30');
    expect(out('200+10%+5=')).toBe('225');
    expect(out('2*3=50%=')).toBe('0.5');
  });
  it('typing: point, zeros, sign, delete', () => {
    expect(out('007')).toBe('7');
    expect(out('.5')).toBe('0.5');
    expect(out('1.2.3')).toBe('1.23');
    expect(out('1.50')).toBe('1.50');
    expect(out('12n')).toBe('−12');
    expect(out('12nn')).toBe('12');
    expect(out('5n<')).toBe('0');
    expect(out('2*n')).toBe('−0');
    expect(out('2*n3=')).toBe('−6');
    expect(out('5-n3=')).toBe('8');
    expect(out('1234567')).toBe('1,234,567');
    expect(out('12<<<')).toBe('0');
    expect(out('123456789012345678')).toBe('12,345,678,901,234');
  });
  it('changes the operator, repeats "=", goes on with a result', () => {
    expect(out('8+*2=')).toBe('16');
    expect(out('2*3==')).toBe('18');
    expect(out('10-4=/3=')).toBe('2');
    expect(out('5+=')).toBe('10');
    expect(out('7=')).toBe('7');
    expect(out('2+3=n')).toBe('−5');
  });
  it('division by zero says so, the next key starts again', () => {
    const c = run('5/0=');
    expect(c.error).toBe(true);
    expect(display(c)).toBe('0으로 나눌 수 없어요');
    expect(display(run('7', c))).toBe('7');
    expect(out('5/0+')).toBe('0으로 나눌 수 없어요');
    expect(display(run('+3=', c))).toBe('3');
  });
  it('rounds for the display only', () => {
    expect(out('2/3=')).toBe('0.666666666667');
    expect(out('1000/7=')).toBe('142.857142857');
    expect(show(parse('0.05'))).toBe('0.05');
    expect(show({ n: 1n, d: 1024n })).toBe('0.0009765625');
    expect(show({ n: 9_999_999_999_999n, d: 10n })).toBe('1,000,000,000,000');
    expect(show({ n: 123_456_789_012_345n, d: 1n })).toBe('123,456,789,012,345');
    expect(show({ n: 10n ** 20n, d: 1n })).toBe('1 × 10^20');
    expect(show({ n: 1n, d: 3n * 10n ** 9n })).toBe('3.33333333333 × 10^−10');
    expect(typed('-1234.')).toBe('−1,234.');
  });
});
