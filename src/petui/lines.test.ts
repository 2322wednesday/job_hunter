import { describe, expect, it } from 'vitest';
import type { StreakEvent } from '../types/state';
import { FOODS, foodName } from '../pet/foods';
import { josa } from '../pet/pet';
import { calledLine, everyLine, GREW, linesFor, partOf, resultLine, streakLines, type Moment } from './lines';

/** Widths of Galmuri11 in em (hmtx of public/fonts/Galmuri11-Bold.woff2); Hangul and "…" are 1 em wide. */
const EM: Record<string, number> = { ' ': 0.417, '.': 0.417, ',': 0.417, '!': 0.417, '?': 0.584 };
const wide = (s: string) => [...s].reduce((n, c) => n + (EM[c] ?? 1), 0);
/** Lines the browser needs: words stay whole (word-break: keep-all). */
function linesNeeded(text: string, em: number): number {
  let n = 1;
  let at = 0;
  for (const w of text.split(' ')) {
    const next = at ? at + EM[' '] + wide(w) : wide(w);
    if (next > em && at) {
      n++;
      at = wide(w);
    } else at = next;
  }
  return n;
}
// 360 − page 32 − card 30 − Hamchiz 128 − gap 6 − bubble padding 24 = 140 px, at 15 px
const BUBBLE = 140 / 15;

const moment = (m: Partial<Moment> = {}): Moment => ({ stage: 1, mood: 'normal', hour: 9, foods: [], bites: 3, ...m });

describe('what Hamchiz says', () => {
  const said = [
    ...everyLine(),
    ...FOODS.flatMap(({ id }) => [
      ...linesFor(moment({ foods: [id] })),
      resultLine({ stage: 1, food: id, ate: false, reached: false, grew: null }),
      resultLine({ stage: 1, food: id, ate: true, reached: false, grew: null }),
      resultLine({ stage: 1, food: id, ate: true, good: true, reached: false, grew: null }),
    ]),
    ...Object.values(GREW),
    '어, 치즈가 흔들려요',
    '어, 몸이 간질간질해요',
    resultLine({ stage: 0, ate: true, reached: false, grew: null }),
    resultLine({ stage: 1, ate: true, reached: false, grew: null }),
    ...[0, 1, 2, 3].flatMap((seed) => [
      resultLine({ stage: 1, ate: true, reached: true, grew: null }, seed),
      resultLine({ stage: 1, food: 'ham', ate: true, good: true, reached: false, grew: null }, seed),
    ]),
  ];
  it('fits into two lines on a 360 px phone', () => {
    expect(said.filter((l) => linesNeeded(l, BUBBLE) > 2)).toEqual([]);
    expect(said.filter((l) => l.split(' ').some((w) => wide(w) > BUBBLE))).toEqual([]);
  });
  it('never scolds, begs or worries, and never points at a missed day', () => {
    for (const l of said) expect(l).not.toMatch(/왜|제발|배고|아파|슬|외로|기다렸|보고 싶|안 왔|놓쳤|끊|실망|해야|!{2}|\p{Extended_Pictographic}/u);
  });
  it('fits the time of day and what was done', () => {
    expect([3, 4, 11, 12, 16, 17, 21, 22].map(partOf)).toEqual(['night', 'morning', 'morning', 'day', 'day', 'evening', 'evening', 'night']);
    expect(linesFor(moment({ mood: 'sleepy', hour: 8 }))[0]).toBe('좋은 아침이에요');
    expect(linesFor(moment({ mood: 'sleepy', hour: 20 }))).not.toContain('좋은 아침이에요');
    expect(linesFor(moment({ foods: ['seed', 'berry'] }))[0]).toBe('딸기를 볼에 넣어 뒀어요');
    expect(linesFor(moment({ foods: ['peanut'] }))[0]).toBe('땅콩을 볼에 넣어 뒀어요');
    expect(linesFor(moment({ mood: 'happy', hour: 23 })).join()).toContain('잘 자요');
  });
  it('a tap always brings another line, in every state', () => {
    for (const stage of [0, 1, 2, 3] as const)
      for (const mood of ['sleepy', 'normal', 'happy'] as const)
        for (const hour of [2, 9, 14, 20])
          for (const seed of [0, 1, 5, 20450]) {
            const l = linesFor(moment({ stage, mood, hour, foods: ['ham'], bites: 1 }), seed);
            expect(l.length).toBeGreaterThan(3);
            expect(new Set(l).size).toBe(l.length);
          }
  });
  it('the first line varies from day to day', () => {
    for (const mood of ['sleepy', 'normal', 'happy'] as const)
      for (const hour of [2, 9, 14, 20]) expect(new Set([0, 1, 2, 3, 4, 5].map((seed) => linesFor(moment({ mood, hour, foods: ['ham'] }), seed)[0])).size).toBe(6);
  });
});

describe('the end of a session', () => {
  it('a new stage comes before the goal, the goal before praise', () => {
    const m = { stage: 2, food: 'ham', ate: true, good: true, reached: true } as const;
    expect(resultLine({ ...m, grew: 2 })).toBe(GREW[2]);
    expect(resultLine({ ...m, grew: null })).toBe('오늘 몫을 다 채웠어요');
    expect(resultLine({ ...m, reached: false, grew: null })).toContain('잘했어요');
    expect(resultLine({ ...m, reached: false, good: false, grew: null })).toContain(foodName('ham'));
  });
  it('inside the cheese nothing was gnawed when nothing was earned', () => {
    const m = { stage: 0, ate: true, reached: false, grew: null } as const;
    expect(resultLine(m)).toContain('갉았어요');
    expect(resultLine({ ...m, empty: true })).not.toContain('갉았어요');
  });
  it('tells the streak in words, the days first', () => {
    const events: StreakEvent[] = [
      { type: 'freeze-earned', value: 2 },
      { type: 'freeze-used', value: 1 },
      { type: 'extended', value: 7 },
    ];
    expect(streakLines(events).map((l) => l.icon)).toEqual(['flame', 'shield', 'shield']);
    expect(streakLines(events)[0].text).toBe('연속 7일째예요');
    expect(events[0].type).toBe('freeze-earned'); // the booked list is not reordered
    expect(streakLines([])).toEqual([]);
  });
  it('calls Hamchiz by its new name with the right ending', () => {
    expect(calledLine('콩')).toBe('이제 콩이라고 부를게요');
    expect(calledLine('치즈')).toBe('이제 치즈라고 부를게요');
    expect(calledLine('Hamchiz')).toBe('이제 Hamchiz라고 부를게요');
    expect(calledLine('콩!')).toBe('이제 콩!이라고 부를게요');
    expect(calledLine('🐹')).toBe('이제 🐹라고 부를게요');
    expect(josa('10', '이/가')).toBe('이');
  });
});
