// The card with the quick solution, and the words about each method.
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import methods from '../content/methods.json';
import own from '../content/sample.twins.json';
import { richErrors } from '../lib/rich';
import { SAMPLE_ID, type LibQuestion } from '../pack/library';
import type { Lever, Quick } from '../types/question';
import { Solution } from './QuestionView';
import { QuickWay } from './QuickWay';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const roots: Root[] = [];
function show(node: React.ReactNode): HTMLElement {
  const el = document.createElement('div');
  document.body.append(el);
  const root = createRoot(el);
  roots.push(root);
  act(() => root.render(node));
  return el;
}
afterEach(() => {
  act(() => roots.splice(0).forEach((r) => r.unmount()));
  document.body.replaceChildren();
});
beforeAll(() => {
  Element.prototype.scrollTo ??= () => undefined;
});
const click = (el: Element | null | undefined) => act(() => (el as HTMLElement).click());
const texts = (el: ParentNode, css: string) => [...el.querySelectorAll(css)].map((x) => x.textContent!.replace(/\u00a0/g, ' ').trim());

const lever: Lever = { k: 'lever', ends: [{ n: '여자', v: '−5%' }, { n: '남자', v: '+10%' }], mid: { n: '전체', v: '+4%' }, gaps: ['9', '6'], parts: ['2', '3'], at: 60 };
const quick: Quick = { ways: ['가중평균법', '새 방법'], sift: '11의 배수예요. 보기에서 ③뿐이에요.', steps: [lever, '300 × $\\frac{3}{5}$ = 180명', '180 × 1.1 = **198명**'], tip: '작년 인원의 비예요.' };

describe('the quick way', () => {
  it('shows choices first, then numbered steps with the picture between them, then the tip', () => {
    const el = show(<QuickWay quick={quick} />);
    expect(texts(el, '.qw-sift')).toEqual(['보기 먼저 11의 배수예요. 보기에서 ③뿐이에요.']);
    expect(texts(el, '.qw-n')).toEqual(['1', '2']);
    expect(el.querySelector('.qw-steps')!.firstElementChild!.className).toBe('qw-fig');
    expect(texts(el, '.qw-step b')).toEqual(['198명']);
    expect(texts(el, '.qw-tip')).toEqual(['TIP작년 인원의 비예요.']);
  });
  it('says in words what the picture shows', () => {
    const bar = show(<QuickWay quick={quick} />).querySelector('.lv')!;
    expect(bar.getAttribute('aria-label')).toBe('여자 −5%, 전체 +4%, 남자 +10%. 거리 9와 6. 여자 : 남자 = 2 : 3');
  });
  it('does not number a single step', () => {
    expect(texts(show(<QuickWay quick={{ ways: ['편차법'], steps: ['80 + 2 = **82**'] }} />), '.qw-n')).toEqual([]);
  });
  it('explains a method when it is tapped, and only those it knows', () => {
    const el = show(<QuickWay quick={quick} />);
    expect(texts(el, 'button.qw-way')).toHaveLength(1); // 새 방법 comes with a newer file: just its name
    expect(texts(el, '.qw-way')[1]).toBe('새 방법');
    click(el.querySelector('button.qw-way'));
    const sheet = document.querySelector('.qw-about')!;
    const m = methods.find((x) => x.name === '가중평균법')!;
    expect(sheet.querySelector('h2')!.textContent).toBe('가중평균법');
    expect(sheet.querySelector('.qw-ex .lv')).not.toBeNull();
    expect(texts(sheet, '.qw-ex .qw-n')).toHaveLength(m.ex.a.filter((x) => typeof x === 'string').length);
  });
  it('stops at the statement that settles the answer', () => {
    const t = (m: string, more = {}) => ({ m, t: `${m} 설명`, ok: true, ...more });
    const el = show(<QuickWay quick={{ ways: ['소거법'], steps: [], tests: [t('②'), t('④', { ok: false, hit: true, end: true }), t('①'), t('③')] }} />);
    const [now, rest] = el.querySelectorAll('.qw-tests');
    expect(texts(now, '.qw-m')).toEqual(['②', '④']);
    expect(now.querySelector('.hit .qw-m')!.textContent).toBe('④');
    expect([...now.querySelectorAll('.qw-ox')].map((x) => x.getAttribute('aria-label'))).toEqual(['맞음', '틀림']);
    expect(texts(el, '.qw-end')).toEqual(['여기서 답이 정해져요']);
    expect(texts(rest, '.qw-m')).toEqual(['①', '③']);
    // the last one is known when the others are done
    const last = show(<QuickWay quick={{ ways: ['소거법'], steps: [], tests: [t('②', { end: true }), t('④', { ok: false, hit: true })] }} />);
    expect(texts(last, '.qw-end')).toEqual(['남은 하나가 답이에요']);
    // ㄱ, ㄴ, ㄷ: which choices go
    const letters = show(<QuickWay quick={{ ways: ['소거법'], steps: [], tests: [t('ㄱ', { ok: false, gone: '①, ③' }), t('ㄴ', { gone: '②', end: true })] }} />);
    expect(texts(letters, '.qw-gone')).toEqual(['①, ③ 지워요', '② 지워요']);
    expect(texts(letters, '.qw-end')).toEqual([]); // nothing is left to skip
  });
});

describe('the solution of the book below it', () => {
  const q = { id: 'x-1', pack: 'hb', sol: [{ k: 'p', t: '책의 풀이' }], tip: [{ k: 'p', t: '책의 팁' }], note: '참고할 점', quick } as unknown as LibQuestion;
  it('is folded, and stays open for the next question once it was opened', () => {
    const el = show(<Solution q={q} />);
    const more = el.querySelector('.sol-more')!;
    expect([more.getAttribute('aria-expanded'), el.querySelector('.sol-book')]).toEqual(['false', null]);
    expect(el.textContent).toContain('참고할 점'); // a remark on the question itself is never hidden
    click(more);
    expect(more.getAttribute('aria-expanded')).toBe('true');
    expect(document.getElementById(more.getAttribute('aria-controls')!)!.textContent).toContain('책의 풀이');
    expect(texts(el, '.sol-tip-h')).toEqual(['교재 팁']);
    const next = show(<Solution q={{ ...q, id: 'x-2' }} />);
    expect(next.querySelector('.sol-book')).not.toBeNull();
    click(next.querySelector('.sol-more'));
    expect(el.querySelector('.sol-book')).toBeNull();
  });
  it('is all there is where nothing quicker was written', () => {
    const el = show(<Solution q={{ ...q, quick: undefined }} />);
    expect(el.querySelector('.sol-more')).toBeNull();
    expect(texts(el, '.sol-tip-h')).toEqual(['빠른 풀이']);
    expect(texts(show(<Solution q={{ ...q, pack: SAMPLE_ID }} />), '.sol-more .grow')).toEqual(['기본 풀이']);
  });
});

describe('the methods', () => {
  it('can all be read', () => {
    expect(new Set(methods.map((m) => m.name)).size).toBe(methods.length);
    for (const m of methods) {
      for (const t of [m.when, m.how, m.ex.q, ...m.ex.a.filter((x) => typeof x === 'string')]) expect(richErrors(t), `${m.name}: ${t}`).toEqual([]);
      expect(m.when.length, m.name).toBeLessThan(70);
      expect(m.how.length, m.name).toBeLessThan(150);
    }
  });
  it('that the sample names are among them', () => {
    const known = new Set(methods.map((m) => m.name));
    const ways = Object.values(own.quick).flatMap((x) => x.ways);
    expect(ways.length).toBeGreaterThan(16);
    for (const w of ways) expect(known, w).toContain(w);
  });
});
