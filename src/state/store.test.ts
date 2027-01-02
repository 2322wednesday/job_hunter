import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it } from 'vitest';
import { loadState } from '../lib/storage';
import { dayKey } from '../lib/dates';
import { migrate, persistNow, useStore } from './store';

const s = () => useStore.getState();

beforeEach(async () => {
  await s().hydrate();
  await s().resetAll();
});

describe('store', () => {
  it('adds up activity, qualifies the day once and starts the streak', () => {
    expect(s().recordActivity({ module: 'apt', xp: 4, n: 2, ok: 1 })).toEqual([]);
    const ev = s().recordActivity({ module: 'apt', xp: 9, n: 1, ok: 1, seconds: 61.4, food: 'cheese' });
    expect(ev).toEqual([{ type: 'started', value: 1 }]);
    const d = s().stats.days[dayKey()];
    expect(d).toMatchObject({ qualified: true, sessions: 1, foods: ['cheese'] });
    expect(d.n.apt).toBe(3);
    expect(d.seconds.apt).toBe(61);
    expect(s().stats.totalXp).toBe(13);
    expect(s().recordActivity({ module: 'game', xp: 4, n: 1 })).toEqual([]);
    expect(s().stats.streak.current).toBe(1);
  });

  it('keeps marks, notes and the run, and writes them on demand', async () => {
    s().toggleMark('a-1');
    s().toggleMark('a-2');
    s().toggleMark('a-2');
    s().setNote('a-1', '  단위 확인  ');
    s().setRun({ id: 'r', title: '응용계산', from: '#/apt', qids: ['a-1'], i: 0, answers: {}, prefs: s().settings.apt, limit: 0, used: 0, startedAt: 1 , xp: 0, events: []});
    s().patchRun({ used: 12 });
    await persistNow();
    const saved = await loadState();
    expect(Object.keys(saved!.marks)).toEqual(['a-1']);
    expect(saved!.notes['a-1']).toBe('단위 확인');
    expect(saved!.run?.used).toBe(12);
    expect(saved).not.toHaveProperty('hydrated');
  });

  it('gives everybody from before one protection, once, and nobody else', () => {
    const old = { ...s().snapshot(), settings: { ...s().settings, onboarded: true } };
    const { gift: _, ...streak } = { ...old.stats.streak, current: 5, freezes: 2 };
    const m = migrate({ ...old, stats: { ...old.stats, streak } });
    expect(m.stats.streak).toMatchObject({ current: 5, freezes: 3, gift: 'new' });
    expect(migrate(m).stats.streak.freezes).toBe(3);
    useStore.setState(m);
    s().closeGift();
    expect(migrate(s().snapshot()).stats.streak).toMatchObject({ freezes: 3, gift: 'seen' });
    expect(migrate(null).stats.streak).toMatchObject({ freezes: 1, gift: 'none' });
    expect(migrate(old).stats.streak).toMatchObject({ freezes: 1, gift: 'none' }); // new since then
  });

  it('smooths letter times over right answers only', () => {
    s().recordLetter('a2n', 'K', true, 2000);
    s().recordLetter('a2n', 'K', false, 9000);
    s().recordLetter('a2n', 'K', true, 1000);
    expect(s().abc.letters['a2n:K']).toMatchObject({ n: 3, ok: 2, ms: 1700 });
    expect(s().recordSprint('a2n:type', 20)).toBe(true);
    expect(s().recordSprint('a2n:type', 19)).toBe(false);
  });

  it('much 연습 never pushes the results of 실전 out', () => {
    const r = { score: 98, ok: 46, n: 47, seconds: 180, variant: '' };
    s().addGame('nback', { ...r, at: 1, mode: 'real' });
    for (let i = 0; i < 450; i++) s().addGame('nback', { ...r, at: 2 + i, mode: 'practice' });
    const all = s().games.nback;
    expect(all[0]).toMatchObject({ at: 1, mode: 'real' });
    expect(all.filter((x) => x.mode === 'practice')).toHaveLength(200);
    expect(all.at(-1)!.at).toBe(451);
  });

  it('names the hamster and remembers the stage that was celebrated', () => {
    s().markPetSeen(1);
    expect(s().pet?.name).toBe('Hamchiz');
    s().namePet('  햄치즈  ');
    s().markPetSeen(0);
    expect(s().pet).toMatchObject({ name: '햄치즈', seenStage: 1 });
  });

  it('drops what cannot be read and keeps the rest', () => {
    const m = migrate({
      ...s().snapshot(),
      q: { a: null, b: { n: 1, ok: 1, last: 1, at: 1, sec: 9, pick: 2 } },
      games: { nback: [null, { at: 1 }], rps: {} },
      abc: { letters: { 'a2n:Q': null }, best: null },
      reports: [null],
      run: { id: 'x' },
      settings: { goalTier: 'x', sound: false },
      stats: { totalXp: NaN, days: { '2026-12-01': { xp: { apt: 5 } }, '2026-12-02': null }, streak: { current: 3, frozenDays: null } },
    } as never);
    expect(Object.keys(m.q)).toEqual(['b']);
    expect(m.games).toEqual({ nback: [{ at: 1 }] });
    expect(m.abc).toEqual({ letters: {}, best: {} });
    expect([m.reports, m.run]).toEqual([[], null]);
    expect(m.settings).toMatchObject({ goalTier: 'steady', sound: false });
    expect(m.stats).toMatchObject({ totalXp: 5, streak: { current: 3, frozenDays: [] } });
    expect(Object.keys(m.stats.days)).toEqual(['2026-12-01']);
  });

  it('loads old or partial states and refuses foreign files', () => {
    const m = migrate({ settings: { goalTier: 'hard' } as never, stats: { totalXp: 5, days: { '2026-12-01': { xp: { apt: 5 } } } } as never });
    expect(m.settings.apt.count).toBe(10);
    expect(migrate({ settings: { apt: { count: 5, order: 'random' } } } as never).settings.apt).toMatchObject({ count: 5, order: 'random', numbers: 'new' });
    expect(m.stats.days['2026-12-01'].n.game).toBe(0);
    expect(() => s().importState({ hello: 1 })).toThrow(/백업/);
    s().importState({ app: 'job-hunter', state: { ...s().snapshot(), marks: { z: 1 } } });
    expect(s().marks).toEqual({ z: 1 });
  });
});
