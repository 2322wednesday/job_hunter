import { describe, expect, it } from 'vitest';
import sample from '../content/sample.json';
import own from '../content/sample.twins.json';
import { richErrors } from '../lib/rich';
import type { Block, Question } from '../types/question';
import { PackError } from './format';
import { decodeTwins, gist, gistOf, isTwinStart, keepUsed, keyOf, packTwins, shelfOf, twinKeys, twinsAfter, withNumbers, type TwinFile, type TwinText } from './twins';

const text = (a: number, p = '은', more: Partial<TwinText> = {}): TwinText => ({
  stem: `사과 ${a}개를 3명이 나누면 몇 개인가? (단, ${a}${p} 3의 배수이다.)`,
  choices: [`${a / 3 - 1}개`, `${a / 3}개`, `${(a * 1000).toLocaleString('en')}개`],
  sol: [{ k: 'p', t: `$${a}\\div 3=${a / 3}$` }],
  ...more,
});
const version = (key: number, t: TwinText, answer = 2) => ({ key, answer, text: t });
const printed: Question = { id: 'x-1', type: 'calc', src: { section: '연습', no: '01' }, stem: '책', choices: [{ t: '1' }, { t: '2' }, { t: '3' }], answer: 3, sol: [{ k: 'p', t: '책의 풀이' }], tip: [{ k: 'p', t: '도움말' }], fix: '바로잡기', note: '참고', scan: ['s1'] };
const bytes = (v: unknown) => new TextEncoder().encode(typeof v === 'string' ? v : JSON.stringify(v)).buffer as ArrayBuffer;

describe('versions with other numbers', () => {
  // 12는, 15는, 36은: two texts differ in more than their digits
  const all = [version(7, text(12, '는')), version(8, text(15, '는')), version(9, text(36, '은'), 3), version(4, text(18, '은', { tip: [{ k: 'p', t: '다른 도움말 18' }] }))];
  const forms = packTwins(all);
  const twins = new Map([['x-1', forms]]);

  it('come back exactly as they were, with their own answers', () => {
    for (const { key, answer, text: t } of all) {
      const q = withNumbers(printed, twins, key)!;
      expect(q).toMatchObject({ id: 'x-1', src: printed.src, scan: ['s1'], stem: t.stem, answer, sol: t.sol, twin: key });
      expect(q.choices).toEqual(t.choices.map((c) => ({ t: c })));
      expect(q.tip).toEqual(t.tip);
    }
    expect(twinKeys(twins, 'x-1').sort()).toEqual([4, 7, 8, 9]);
    expect(twinKeys(twins, 'other')).toEqual([]);
  });
  it('keep the words once: what never changes is no value', () => {
    expect(forms.length).toBe(2); // with and without the tip
    expect(forms[0].t).toContain('3명이');
    expect(forms[0].rows).toHaveLength(3);
  });
  it('do not take over what the book says about its own numbers', () => {
    expect(withNumbers(printed, twins, 7)).toMatchObject({ tip: undefined, fix: undefined, note: undefined });
  });
  it('0 is the printed question; an unknown version is none', () => {
    expect(withNumbers(printed, twins, 0)).toBe(printed);
    expect(withNumbers(printed, twins, undefined)).toBe(printed);
    expect(withNumbers(printed, twins, 5)).toBeUndefined();
    expect(withNumbers({ ...printed, id: 'x-2' }, twins, 7)).toBeUndefined();
    expect(withNumbers(printed, twins, 7)).toBe(withNumbers(printed, twins, 7)); // no new object for every render
  });
  it('have the same answer when a statement comes again with another limit', () => {
    const say = (n: number, way: string) => `2024년 도서관 이용자 수는 전년보다 ${n}% ${way}하였다.`;
    expect(gist(say(20, '이상 증가'))).toBe(gist(say(7.5, '미만 감소')));
    expect(gist(say(20, '이상 증가'))).not.toBe(gist('2024년 박물관 이용자 수는 전년보다 20% 이상 증가하였다.'));
    expect([gist('1,250원'), gist('ㄱ, ㄷ'), gist('화요일')]).toEqual(['1,250원', 'ㄱ, ㄷ', '화요일']); // short ones as they are
  });
  it('take turns', () => {
    expect(twinKeys(twins, 'x-1')).toEqual([7, 8, 9, 4]); // as they were given, whatever their words
    expect(twinsAfter(twins, 'x-1', 8)).toEqual([9, 4, 7, 8]);
    expect([undefined, 7, 8, 9, 4, 5].map((last) => twinsAfter(twins, 'x-1', last)[0])).toEqual([7, 8, 9, 4, 7, 7]);
    expect(twinsAfter(new Map(), 'x-1', 7)).toEqual([]);
  });
  it('go on after one that was corrected', () => {
    const file = { questions: { 'x-1': packTwins([all[0], version(18, text(15, '는'), 1), all[2], all[3]]) } };
    const shelf = shelfOf({ file, kept: keepUsed([['x-1', 8]], twins, file) });
    expect(twinKeys(shelf, 'x-1')).toEqual([7, 18, 9, 4]);
    expect(twinsAfter(shelf, 'x-1', 8)).toEqual([9, 4, 7, 18]);
  });
  it('can have charts as choices, with the same in words', () => {
    const graph = (...v: string[]) => ({ k: 'chart' as const, kind: 'bar' as const, x: ['4월', '5월'], series: [{ name: '', v }] });
    const of = (a: number, b: number): TwinText => ({ stem: '그래프는?', choices: [`4월 ${a}, 5월 ${b}`, `4월 ${b}, 5월 ${a}`], graphs: [graph(`${a}`, `${b}`), graph(`${b}`, `${a}`)], sol: [] });
    const twins = new Map([['x-1', packTwins([version(7, of(12, 30), 1), version(8, of(5, 41))])]]);
    const q = withNumbers(printed, twins, 8)!;
    expect(q.choices).toEqual([
      { chart: graph('5', '41'), alt: '4월 5, 5월 41' },
      { chart: graph('41', '5'), alt: '4월 41, 5월 5' },
    ]);
    expect(q).not.toHaveProperty('graphs');
    // the values are the answer, however many there are
    expect(gistOf(q)).toBe('4월 41, 5월 5');
    expect(gistOf(withNumbers(printed, twins, 7)!)).toBe('4월 12, 5월 30');
    const read = (t: unknown) => () => decodeTwins(bytes({ ...own, questions: { 'x-1': packTwins([version(7, t as TwinText, 1)]) } }));
    expect(read(of(1, 2))().questions['x-1']).toHaveLength(1);
    const { graphs, ...rest } = of(1, 2);
    for (const bad of [graphs!.slice(1), [graphs![0], null], [graphs![0], { ...graphs![1], x: ['4월'] }], [graphs![0], { ...graphs![1], series: [] }], 'no']) expect(read({ ...rest, graphs: bad }), JSON.stringify(bad)).toThrow(/깨졌/);
  });
  it('take nothing of the printed text with them', () => {
    const q = withNumbers({ ...printed, body: [{ k: 'p', t: '책의 숫자 3' }], tip: [{ k: 'p', t: '3' }], note: '3' }, new Map([['x-1', forms]]), 8)!;
    expect([q.body, q.tip, q.note]).toEqual([undefined, undefined, undefined]);
  });
  it('bring their own quick solution, or none', () => {
    const quick = (n: number) => ({ ways: ['비례식'], steps: [`${n} ÷ 3 = **${n / 3}개**`], tip: '한 사람 몫을 먼저 봐요.' });
    const twins = new Map([['x-1', packTwins([version(7, text(12, '는', { quick: quick(12) })), version(8, text(15, '는'))])]]);
    const book = { ...printed, quick: quick(9) };
    expect(withNumbers(book, twins, 7)!.quick).toEqual(quick(12));
    expect(withNumbers(book, twins, 8)!.quick).toBeUndefined(); // never the one with the printed numbers
    expect(withNumbers(book, twins, 0)!.quick).toEqual(quick(9));
  });
  it('stay on the phone while an answer hangs on them, but are not asked again', () => {
    const before = { file: { questions: { 'x-1': forms } } };
    const file = { questions: { 'x-1': packTwins([all[1]]), 'x-2': forms } }; // 8 is still there, 7 is corrected away
    const kept = keepUsed([['x-1', 7], ['x-1', 8], ['x-1', 7], ['x-1', 99], ['x-3', 7]], shelfOf(before), file);
    expect(Object.keys(kept)).toEqual(['x-1']);
    const shelf = shelfOf({ file, kept });
    expect(twinKeys(shelf, 'x-1')).toEqual([8]);
    const q = withNumbers({ ...printed }, shelf, 7)!;
    expect(q).toMatchObject({ stem: text(12, '는').stem, answer: 2, gone: true });
    expect(withNumbers({ ...printed }, shelf, 8)).not.toHaveProperty('gone');
    // and once more, with the next file
    expect(keepUsed([['x-1', 7]], shelf, { questions: {} })).toEqual(kept);
    expect(keepUsed([], shelf, { questions: {} })).toEqual({});
    expect([...shelfOf(undefined)]).toEqual([]);
  });
  it('are known by their words, so that a changed one is another one', () => {
    expect(keyOf('가 12')).toBe(keyOf('가 12'));
    expect(keyOf('가 12')).not.toBe(keyOf('가 13'));
    expect(() => packTwins([all[0], { ...all[1], key: 7 }])).toThrow();
  });
});

describe('the file', () => {
  const file = { ...own, questions: { 'x-1': packTwins([version(7, text(12))]) } } as unknown as TwinFile;
  it('is recognised by its first bytes', () => {
    expect(isTwinStart(new Uint8Array(bytes(file)))).toBe(true);
    expect(isTwinStart(new TextEncoder().encode('JHPK1\n'))).toBe(false);
    expect(isTwinStart(new Uint8Array())).toBe(false);
  });
  it('is read only when every version is whole', () => {
    expect(decodeTwins(bytes(file))).toEqual(file);
    const rows = file.questions['x-1'][0].rows;
    const bad = [
      '{',
      { ...file, id: 'hb' },
      { ...file, version: '1' },
      { ...file, questions: { 'x-1': [{ t: '{"stem"', rows }] } },
      { ...file, questions: { 'x-1': [{ ...file.questions['x-1'][0], rows: [[7, 2, '12']] }] } },
      { ...file, questions: { 'x-1': [{ ...file.questions['x-1'][0], rows: [[7, 4, 0, '12']] }] } },
      { ...file, questions: { 'x-1': [{ ...file.questions['x-1'][0], rows: [[0, 1, 0, '12']] }] } },
    ];
    for (const b of bad) expect(() => decodeTwins(bytes(b)), JSON.stringify(b).slice(0, 80)).toThrow(/깨졌/);
    expect(() => decodeTwins(bytes({ ...file, format: 'jobhunter.twins.v2' }))).toThrow(/업데이트/);
    // the quick solutions, those of the printed numbers and those of a version
    const lever = { k: 'lever', ends: [{ n: '가', v: '1' }, { n: '나', v: '4' }], mid: { n: '', v: '2' }, gaps: ['1', '2'], parts: ['2', '1'], at: 33 };
    const good = { ways: ['비례식'], steps: ['하나', lever, { k: 'table', rows: [['1']] }], tests: [{ m: '①', t: '봐요', ok: true }] };
    const inVersion = (quick: unknown) => ({ ...file, quick: undefined, questions: { 'x-1': packTwins([version(7, text(12, '은', { quick } as Partial<TwinText>))]) } });
    expect(decodeTwins(bytes({ ...file, quick: { 'x-1': good } })).quick).toEqual({ 'x-1': good });
    expect(() => decodeTwins(bytes(inVersion(good)))).not.toThrow();
    for (const q of [null, [], { steps: [] }, { ...good, ways: '비례식' }, { ...good, steps: [3] }, { ...good, steps: [{ ...lever, ends: [lever.ends[0]] }] }, { ...good, steps: [{ ...lever, at: '33' }] }, { ...good, tests: [{ m: '①', t: '봐요' }] }]) {
      expect(() => decodeTwins(bytes({ ...file, quick: { 'x-1': q } })), JSON.stringify(q)).toThrow(/깨졌/);
      expect(() => decodeTwins(bytes(inVersion(q))), JSON.stringify(q)).toThrow(/깨졌/);
    }
    expect(() => decodeTwins(bytes('{'))).toThrow(PackError);
  });
});

describe('the versions of the sample questions', () => {
  const file = decodeTwins(bytes(own));
  const twins = new Map(Object.entries(file.questions));
  /** as the app shows it, with the table that it shares with others */
  const printed = (id: string) => {
    const q = sample.questions.find((x) => x.id === id) as unknown as Question;
    return { ...q, shared: q.group ? (sample.groups as unknown as Record<string, Block[]>)[q.group] : undefined };
  };
  it('are all other questions than the printed one, and readable', () => {
    for (const id of twins.keys()) {
      const q = printed(id);
      const seen = new Set([JSON.stringify([q.shared, q.stem, q.body])]);
      for (const k of twinKeys(twins, id)) {
        const v = withNumbers(q, twins, k)!;
        const words = v.choices.map((c) => ('t' in c ? c.t : ''));
        expect(new Set(words).size).toBe(5);
        for (const t of [v.stem, ...words]) expect(richErrors(t), t).toEqual([]);
        seen.add(JSON.stringify([v.shared, v.stem, v.body]));
      }
      expect(seen.size, id).toBe(1 + twinKeys(twins, id).length);
    }
  });
  it('never have the same answer twice in a row', () => {
    for (const id of twins.keys()) {
      const answers = twinKeys(twins, id).map((k) => withNumbers(printed(id), twins, k)!).map((v) => gist(JSON.stringify(v.choices[v.answer - 1])));
      answers.forEach((a, i) => expect(a, id).not.toBe(answers.at(i - 1)));
    }
  });
});
