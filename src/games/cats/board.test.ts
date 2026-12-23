import { describe, expect, it } from 'vitest';
import { seeded } from '../kit';
import { amounts, certainty, goodSense, isBehind, isRight, makeBoard, tooSure, type Judged, type Reply } from './board';

describe('makeBoard', () => {
  it('every number of hamsters: cells on the board, no cell twice, as many cats, red and blue among them', () => {
    for (let count = 4; count <= 18; count++)
      for (let seed = 0; seed < 300; seed++) {
        const b = makeBoard(count, seeded(seed * 31 + count));
        for (const list of [b.hams, b.cats]) {
          expect(list).toHaveLength(count);
          expect(new Set(list).size).toBe(count);
          expect(list.every((c) => Number.isInteger(c) && c >= 0 && c < 36)).toBe(true);
        }
        expect(b.red).not.toBe(b.blue);
        expect(b.cats).toContain(b.red);
        expect(b.cats).toContain(b.blue);
      }
  });

  it('red and blue: half of them were hiding places, independent of each other', () => {
    for (const count of [4, 10, 18]) {
      const seen = { both: 0, red: 0, blue: 0, none: 0 };
      const n = 8000;
      const rand = seeded(count);
      for (let i = 0; i < n; i++) {
        const b = makeBoard(count, rand);
        const [r, l] = [b.hams.includes(b.red), b.hams.includes(b.blue)];
        seen[r && l ? 'both' : r ? 'red' : l ? 'blue' : 'none']++;
      }
      for (const k of Object.values(seen)) expect(Math.abs(k / n - 0.25)).toBeLessThan(0.025);
    }
  });

  it('red, blue and the hamsters come to every cell alike', () => {
    const at = { red: Array(36).fill(0), blue: Array(36).fill(0), ham: Array(36).fill(0) } as Record<string, number[]>;
    const rand = seeded(7);
    for (let i = 0; i < 7200; i++) {
      const b = makeBoard(6, rand);
      at.red[b.red]++;
      at.blue[b.blue]++;
      for (const h of b.hams) at.ham[h]++;
    }
    for (const c of [...at.red, ...at.blue]) expect(Math.abs(c - 200)).toBeLessThan(80);
    for (const c of at.ham) expect(Math.abs(c - 1200)).toBeLessThan(200);
  });
});

describe('amounts', () => {
  it('실전: 20 questions, few and many take turns and grow', () => {
    const a = amounts('real', 20);
    expect(a).toEqual([4, 4, 12, 12, 12, 6, 6, 14, 14, 14, 8, 8, 16, 16, 16, 10, 10, 18, 18, 18]);
  });
  it('every choice of 연습 gives the wanted number of questions', () => {
    for (const n of [5, 10, 20]) {
      expect(amounts('few', n)).toHaveLength(n);
      expect(amounts('few', n).every((x) => x >= 4 && x <= 8)).toBe(true);
      expect(amounts('many', n)).toHaveLength(n);
      expect(amounts('many', n).every((x) => x >= 12 && x <= 18)).toBe(true);
      expect(amounts('real', n)).toHaveLength(n);
    }
    expect(amounts('real', 5)).toEqual([4, 12, 6, 14, 8]);
    expect(amounts('real', 10)).toEqual([4, 12, 12, 6, 14, 14, 8, 16, 10, 18]);
  });
});

it('isBehind: clearly weaker, not by a single mistake, not with a few answers', () => {
  expect(isBehind([3, 5], [5, 5])).toBe(true);
  expect(isBehind([3, 5], [4, 5])).toBe(false);
  expect(isBehind([14, 20], [18, 20])).toBe(true);
  expect(isBehind([16, 20], [18, 20])).toBe(false);
  expect(isBehind([0, 2], [8, 8])).toBe(false);
  expect(isBehind(undefined, [8, 8])).toBe(false);
});

describe('certainty', () => {
  const j = (found: boolean, reply?: Reply): Judged => ({ hams: 4, color: 'red', found, reply });
  it('only the direction makes an answer right, no answer is wrong', () => {
    expect([j(true, 'y1'), j(true, 'y4'), j(false, 'n1'), j(true, 'n4'), j(false, 'y1'), j(false)].map(isRight)).toEqual([true, true, true, false, false, false]);
  });
  it('sure minus unsure, in points', () => {
    expect(certainty([j(true, 'y4'), j(false, 'n3'), j(true, 'y2'), j(true, 'n1')])).toEqual({ sure: [2, 2], unsure: [1, 2], gain: 50 });
    expect(certainty([j(true, 'n4'), j(false, 'n3'), j(true, 'y2'), j(true, 'y1')]).gain).toBe(-50);
  });
  it('compares only with two answers of each kind; time-outs are neither', () => {
    expect(certainty([j(true, 'y4'), j(false, 'n3'), j(true, 'y2'), j(true)])).toEqual({ sure: [2, 2], unsure: [1, 1] });
    expect(certainty([]).gain).toBeUndefined();
  });

  /** `ok` right and `bad` wrong answers with this certainty */
  const some = (ok: number, bad: number, sure: 1 | 4) => [...Array<Judged>(ok).fill(j(true, `y${sure}`)), ...Array<Judged>(bad).fill(j(true, `n${sure}`))];
  it('praises only when the sure answers really were right', () => {
    expect(goodSense([...some(18, 2, 4), ...some(10, 10, 1)])).toContain('정말 잘 맞았어요');
    // 20 points better than the unsure ones, and still wrong four times out of ten
    expect(tooSure([...some(12, 8, 4), ...some(8, 12, 1)])).toContain('20개 중 8개가 틀렸어요');
    expect(goodSense([...some(12, 8, 4), ...some(8, 12, 1)])).toBeUndefined();
    expect(tooSure([...some(18, 2, 4), ...some(10, 10, 1)])).toBeUndefined();
  });
  it('speaks to somebody who is always sure, and to somebody who never is', () => {
    expect(tooSure(some(20, 20, 4))).toContain('확신이 앞섰어요');
    expect(goodSense(some(36, 4, 1))).toContain('조금 더 믿어도');
  });
  it('a player who only guesses is not praised for certainty', () => {
    const rand = seeded(3);
    let praise = 0;
    for (let play = 0; play < 1000; play++) {
      const all = Array.from({ length: 40 }, () => j(rand() < 0.5, `${rand() < 0.5 ? 'y' : 'n'}${1 + Math.floor(rand() * 4)}` as Reply));
      if (goodSense(all)?.includes('정말 잘')) praise++;
    }
    expect(praise).toBeLessThan(20);
  });
});
