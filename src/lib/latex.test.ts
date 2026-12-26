import { describe, expect, it } from 'vitest';
import { LatexError, mathToText, parseLatex, pieces } from './latex';
import { parseRich, richErrors, richPlain } from './rich';

const text = (s: string) => mathToText(parseLatex(s)).replace(/\s+/g, ' ').trim();

describe('parseLatex', () => {
  it('reads what the solutions use', () => {
    expect(text('\\frac{3}{7}\\times\\frac{2}{9}=\\frac{2}{21}')).toBe('3/7 × 2/9 = 2/21');
    expect(text('\\frac{_7C_3}{_9C_3}')).toBe('(_7C_3)/(_9C_3)');
    expect(text('1,234.5+x^2')).toBe('1,234.5 + x^2');
    expect(text('\\sqrt{3}\\le 2')).toBe('√3 ≤ 2');
    expect(text('a_{n+1}=pa_n+q')).toBe('a_(n + 1) = pa_n + q');
    expect(text('\\text{거리}=\\text{속력}\\times\\text{시간}')).toBe('거리 = 속력 × 시간');
    expect(text('\\begin{cases}x+y=10\\\\2x-y=5\\end{cases}')).toBe('x + y = 10, 2x − y = 5');
    expect(text('\\left(1-\\frac{1}{2}\\right)^3')).toBe('(1 − 1/2)^3');
  });
  it('keeps a comma that is not a thousands separator', () => {
    expect(text('1, 2')).toBe('1,2');
  });
  it.each(['\\frac{1}', '\\foo', 'x^', '{1', '1}', 'x^2^3', '\\left(1', '\\begin{matrix}1\\end{matrix}'])('rejects %s', (s) => {
    expect(() => parseLatex(s)).toThrow(LatexError);
  });
});

describe('pieces', () => {
  const cut = (s: string) => pieces(parseLatex(s)).map((p) => p.map(mathToText).join('').replace(/\s+/g, ' ').trim());
  it('breaks before operators, outside of brackets when the rest is short', () => {
    expect(cut('(\\frac{1}{8} + \\frac{1}{14}) \\times 4 = \\frac{11}{14}')).toEqual(['(1/8 + 1/14)', '× 4', '= 11/14']);
    expect(cut('2,500 × (1.07)^{3} = 3,062.6075')).toEqual(['2,500', '× (1.07)^3', '= 3,062.6075']);
    expect(cut('(a + b + c + d + e + f + g + h)^2')).toHaveLength(8);
  });
  it('keeps signs, numbers and units together', () => {
    expect(cut('−3 × −5 + (−2)')).toEqual(['− 3', '× − 5', '+ ( − 2)']);
    expect(cut('2,400\\text{만}(1.07)^{12}')).toEqual(['2,400만(1.07)^12']);
    expect(cut('a = −4{,}800 + 1{,}234{,}567.5')).toEqual(['a', '= − 4,800', '+ 1,234,567.5']);
    expect(cut('x')).toEqual(['x']);
  });
});

describe('parseRich', () => {
  it('splits bold, underline, maths and line breaks', () => {
    expect(parseRich('옳지 __않은__ 것은?\n**A**는 $\\frac{1}{2}$')).toMatchObject([
      { k: 'text', s: '옳지 ' },
      { k: 'text', s: '않은', u: true },
      { k: 'text', s: ' 것은?' },
      { k: 'br' },
      { k: 'text', s: 'A', b: true },
      { k: 'text', s: '는 ' },
      { k: 'math' },
    ]);
  });
  it('leaves printed blanks, lone markers and escaped dollars alone', () => {
    expect(richPlain('정답은 ____ 이고 ____ 이다')).toBe('정답은 ____ 이고 ____ 이다');
    expect(richPlain('2 ** 3')).toBe('2 ** 3');
    expect(richPlain('\\$5와 \\$7')).toBe('$5와 $7');
    expect(richPlain('가격은 $5')).toBe('가격은 $5');
  });
  it('reports what cannot be drawn', () => {
    expect(richErrors('$\\frac{1}{2}$ __밑줄__ **굵게** ______')).toEqual([]);
    expect(richErrors('$\\foo{1}$')).toHaveLength(1);
    expect(richErrors('가격 $5')).toEqual(['unpaired $']);
    expect(richErrors('**굵게')).toEqual(['unpaired **']);
    expect(richErrors('\\frac{1}{2}')).toHaveLength(1);
  });
});
