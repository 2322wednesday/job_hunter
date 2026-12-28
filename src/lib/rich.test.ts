import { describe, expect, it } from 'vitest';
import { arrows, glue, parseRich, richErrors, richPlain, runs, sums, tie } from './rich';

describe('inline markup', () => {
  it('reads bold, underline, formulas and line breaks', () => {
    expect(richPlain('다음 중 **옳지 __않은__** 것은?\n값은 $\\frac{1}{2}$이다.')).toBe('다음 중 옳지 않은 것은? 값은 1/2이다.') // a line break reads as a space;
  });
  it('strikes out, and leaves a range with one tilde alone', () => {
    expect(parseRich('10~20 중 ~~A, B~~ C')).toEqual([{ k: 'text', s: '10~20 중 ' }, { k: 'text', s: 'A, B', x: true }, { k: 'text', s: ' C' }]);
    expect(richErrors('a ~~ b')).toEqual(['unpaired ~~']);
    expect(parseRich('a ~~ b')).toEqual([{ k: 'text', s: 'a ~~ b' }]);
  });

  it('keeps printed blanks and escaped dollars as text', () => {
    expect(richPlain('답은 ____ 이고 ____ 이다')).toBe('답은 ____ 이고 ____ 이다');
    expect(richPlain('가격은 \\$30')).toBe('가격은 $30');
  });
  it('keeps particles with their word, and long formulas breakable', () => {
    const shown = (s: string) =>
      tie(glue(parseRich(s)))
        .map((t) => (t.k === 'text' ? t.s : t.k === 'math' ? 'M' : t.k === 'tied' ? `[${t.before?.s ?? ''}M${t.after?.s ?? ''}]` : '/'))
        .join('|')
        .replaceAll('\u2060', '·');
    expect(shown('용량(리터)를 〈보기〉에서 5%는 (가) 나')).toBe('용량(리터)·를 〈보기〉·에서 5%·는 (가) 나');
    expect(shown('**(가)**에서')).toBe('(가)|·에서');
    expect(shown('값은 $\\frac{1}{2}$이고 ($x$)와 $a$ 이다')).toBe('값은 |[M이고]| |[(M)·와]| |M| 이다');
    expect(shown('$a$+$b$ = $c$')).toBe('[M+]|M| = |M');
    expect(shown('‘$a$’의')).toBe('[‘M’의]');
    expect(shown('시속 300m/m 또는 (m/s)로, 참/거짓을 $x$km/h')).toBe('시속 300m/·m 또는 (m/·s)·로, 참/·거짓을 |[Mkm/·h]');
    expect(shown('**값은$a$**이다')).toBe('[값은M이다]');
    expect(shown('https://example.com/a')).toBe('https://example.com/a');
    expect(shown('월별 방문객 (단위: 천 명)')).toBe('월별 방문객 (단위:\u00a0천\u00a0명)');
    expect(shown('(단위: 만 톤, 전년 같은 달과 견준 값)')).toBe('(단위: 만 톤, 전년 같은 달과 견준 값)');
  });
  it('parts a line at its arrows, but no formula and no bold text', () => {
    expect(arrows('거리가 같아요 → 시간비는 3 : 2 → 3시간')).toEqual(['거리가 같아요', '→ 시간비는 3 : 2', '→ 3시간']);
    expect(arrows('→ 3칸')).toEqual(['→ 3칸']);
    expect(arrows('$a → b$ → **3 → 4** 끝')).toEqual(['$a → b$', '→ **3 → 4** 끝']);
    expect(arrows('그대로예요')).toEqual(['그대로예요']);
    // a number that turns into another one
    const nb = (t: string) => t.replaceAll('~', '\u00a0');
    expect(arrows('분모는 14 → 28이에요')).toEqual([nb('분모는 14~→~28이에요')]);
    expect(arrows('분모는 7 → 14 → 28, 분자는 3 → 5')).toEqual([nb('분모는 7~→~14~→~28, 분자는 3~→~5')]);
    expect(arrows('2 → 4 → 8 → 16 → 32 → 64')).toEqual([nb('2~→~4~→~8~→~16'), '→ 32', '→ 64']);
    expect(arrows('5 × 4 = 20 → 20 + 3 = 23')).toEqual(['5 × 4 = 20', '→ 20 + 3 = 23']);
    expect(arrows('차이는 20 → 20 ÷ 4 = 5')).toEqual(['차이는 20', '→ 20 ÷ 4 = 5']);
  });
  it('breaks sums before an operator, and not inside a short ratio', () => {
    const shown = (s: string) =>
      runs(glue(parseRich(sums(s))))
        .map((t) => (t.k === 'text' ? t.s : t.k === 'math' ? 'M' : t.k === 'tied' ? `[${t.before?.s ?? ''}M${t.after?.s ?? ''}]` : t.k === 'run' ? `[${t.t.map((x) => (x.k === 'text' ? x.s : 'M')).join('')}]` : '/'))
        .join('|')
        .replaceAll('\u00a0', '~');
    expect(shown('360 ÷ 5 × 4 = 288g')).toBe('360~÷~5~×~4 =~288g');
    expect(shown('12,360 ÷ 515 × 1,240 = 29,760g')).toBe('12,360 ÷~515 ×~1,240 =~29,760g');
    expect(shown('1,520 + 2,940 + 1,440 = 5,900만 원')).toBe('1,520 +~2,940 +~1,440 =~5,900만 원');
    expect(shown('400 × 3 + 250 × 4 = 2,200')).toBe('400~×~3 +~250~×~4 =~2,200');
    expect(shown('(45 + 30) × 2 = **150명**')).toBe('(45~+~30)~×~2 =~|150명');
    expect(shown('KTX는 (1,240 + 360) ÷ 20 = 80m')).toBe('KTX는 (1,240~+~360) ÷~20 =~80m');
    expect(shown('1,200 × $\\frac{2}{3}$ = 800')).toBe('[1,200~×~M]| =~800');
    expect(shown('소프트웨어 : 하드웨어 = 3 : 2')).toBe('소프트웨어~:~하드웨어 =~3~:~2');
    expect(shown('보기가 ①, ②, ④로 줄어요.')).toBe('보기가 ①,~②,~④로 줄어요.');
    expect(shown('$\\frac{4}{9}$ × (1 + $\\frac{2}{3}$) = 1')).toBe('[M~×~(1~+~M)]| =~1');
    expect(shown('$\\frac{3}{7}$ × $\\frac{2}{6}$ × $\\frac{1}{5}$')).toBe('[M~×~M~×~M]');
    expect(shown('계수 B 30 · 5년차 118')).toBe('계수 B 30~· 5년차 118');
    expect(shown('승·승·패').replaceAll('\u2060', '^')).toBe('승^·승^·패');
    expect(shown('시간은 5 : 4 → 속력은 4 : 5')).toBe('시간은 5~:~4 →~속력은 4~:~5');
    expect(shown('남자 : 여자 = 2 : 3')).toBe('남자~:~여자 =~2~:~3');
    expect(shown('600 × $\\frac{8}{15}$ = 320명')).toBe('[600~×~M]| =~320명');
    expect(shown('1 − $\\frac{5}{35}$ = **$\\frac{6}{7}$**')).toBe('[1~−~M]| |[=~M]');
    expect(shown('A+ 등급 = 3명')).toBe('A+ 등급 =~3명');
  });
  it('never throws, and reports what is wrong', () => {
    for (const s of ['**열림', '__열림', '$\\frac{1}{2', 'a $ b', '$\\nope{x}$', '']) {
      expect(() => parseRich(s)).not.toThrow();
    }
    expect(richErrors('**열림').length).toBeGreaterThan(0);
    expect(richErrors('$\\nope{x}$').length).toBeGreaterThan(0);
    expect(richErrors('정상 **굵게** $x^2$')).toEqual([]);
  });
});
