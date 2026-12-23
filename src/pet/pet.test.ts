import { describe, expect, it } from 'vitest';
import { normDay } from '../lib/gamify';
import { cheeksFor, cleanPetName, growthOf, josa, moodFor, nameLength, pendingStage, shownStage, stageFor } from './pet';

describe('growth', () => {
  it('goes through three small stages and never beyond', () => {
    expect([0, 4, 5, 699, 700, 3199, 3200, 999999].map(stageFor)).toEqual([0, 0, 1, 1, 2, 2, 3, 3]);
    expect(growthOf(350)).toMatchObject({ stage: 1, stageName: '아기', text: '어린이까지 350 XP' });
    expect(growthOf(4000).text).toMatch(/^Lv \d+까지/);
  });
  it('promises no hatching after one session: 16 of 20 letters are 4 XP', () => {
    expect(growthOf(4).text).toBe('조금만 더 하면 치즈에서 나와요');
    expect(growthOf(0).text).not.toContain('첫 연습');
  });
  it('waits for its celebration', () => {
    expect(pendingStage(undefined, 5)).toBe(1);
    expect(shownStage(undefined, 5)).toBe(0);
    const pet = { name: 'Hamchiz', createdAt: 1, seenStage: 1 };
    expect(pendingStage(pet, 699)).toBeNull();
    expect(pendingStage(pet, 700)).toBe(2);
    expect(shownStage(pet, 700)).toBe(1);
  });
  it('mood and cheeks follow today', () => {
    expect(moodFor(undefined, 80)).toBe('sleepy');
    expect(moodFor(normDay({ xp: { apt: 40, game: 0, abc: 0 } }), 80)).toBe('normal');
    expect(moodFor(normDay({ xp: { apt: 40, game: 40, abc: 0 } }), 80)).toBe('happy');
    expect([0, 26, 27, 79, 80, 500].map((x) => cheeksFor(x, 80))).toEqual([0, 0, 1, 2, 3, 3]);
  });
});

describe('names', () => {
  it('are trimmed to ten characters and never empty', () => {
    expect(cleanPetName('   ')).toBe('Hamchiz');
    expect(cleanPetName('  햄 치즈  ')).toBe('햄 치즈');
    expect(cleanPetName('가나다라마바사아자차카타')).toBe('가나다라마바사아자차');
    expect(nameLength('🐹🐹')).toBe(2);
  });
  it('take the right particle', () => {
    expect(josa('Hamchiz', '이/가')).toBe('가');
    expect(josa('햄찌', '은/는')).toBe('는');
    expect(josa('콩', '이/가')).toBe('이');
    expect(josa('콩', '와/과')).toBe('과');
    expect(josa('치즈', '와/과')).toBe('와');
    expect(josa('햄식', '아/야')).toBe('아');
  });
});
