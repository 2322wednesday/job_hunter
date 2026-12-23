import { describe, expect, it } from 'vitest';
import { richErrors } from '../lib/rich';
import { blockImages, blockTexts, questionImages } from '../pack/format';
import type { Pack } from '../types/question';
import sample from './sample.json';

const pack = sample as unknown as Pack;
const types = new Map(pack.areas.flatMap((a) => a.types.map((t) => [t.id, t] as const)));
const choiceTexts = (q: Pack['questions'][number]) => q.choices.map((c) => ('t' in c ? c.t : ''));

describe('sample pack', () => {
  it('is a small pack of its own without pictures', () => {
    expect(pack.format).toBe('jobhunter.pack.v1');
    expect(pack.id).toBe('sample');
    expect(pack.questions.length).toBeGreaterThan(0);
    expect(pack.questions.length).toBeLessThanOrEqual(60);
    expect(pack.assets).toEqual({});
    expect(pack.questions.flatMap(questionImages)).toEqual([]);
    expect(Object.values(pack.groups).flatMap(blockImages)).toEqual([]);
  });

  it('has unique ids and printed numbers', () => {
    expect(new Set(pack.questions.map((q) => q.id)).size).toBe(pack.questions.length);
    expect(new Set(pack.questions.map((q) => q.src.no)).size).toBe(pack.questions.length);
    for (const q of pack.questions) {
      expect(q.id).toMatch(new RegExp(`^sample-${q.type}-\\d\\d$`));
      expect(q.src.section).toBe('맛보기');
    }
  });

  it('uses every type it lists and every group it holds', () => {
    expect(new Set(pack.questions.map((q) => q.type))).toEqual(new Set(types.keys()));
    expect(new Set(pack.questions.flatMap((q) => q.group ?? []))).toEqual(new Set(Object.keys(pack.groups)));
  });

  it('spreads the right answers over all five places', () => {
    expect(new Set(pack.questions.map((q) => q.answer))).toEqual(new Set([1, 2, 3, 4, 5]));
  });

  it.each(Object.entries(pack.groups))('group %s: text parses', (_id, blocks) => {
    expect(blockTexts(blocks).flatMap(richErrors)).toEqual([]);
  });

  it.each(pack.questions.map((q) => [q.id, q] as const))('%s is well formed', (_id, q) => {
    const type = types.get(q.type);
    expect(type).toBeDefined();
    if (q.sub) expect(type?.subs).toContain(q.sub);
    if (q.group) expect(pack.groups[q.group]).toBeDefined();

    const choices = choiceTexts(q);
    expect(choices).toHaveLength(5);
    expect(choices.every((t) => t.trim())).toBe(true);
    expect(new Set(choices).size).toBe(5);
    expect(Number.isInteger(q.answer) && q.answer >= 1 && q.answer <= 5).toBe(true);

    expect(q.sol.length).toBeGreaterThan(0);
    const texts = [q.stem, ...choices, ...blockTexts(q.body), ...blockTexts(q.sol), ...blockTexts(q.tip)];
    expect(texts.flatMap(richErrors)).toEqual([]);
  });
});
