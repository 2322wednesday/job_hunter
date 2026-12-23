import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it } from 'vitest';
import type { PersistedState } from '../types/state';
import { saveSource } from '../pack/remote';
import { fakePack, many } from '../test/fixtures';
import { DEFAULT_SETTINGS, initialState, SCHEMA_VERSION, useStore } from '../state/store';
import { emptyStats, normDay } from '../lib/gamify';
import { backupReminder, buildBackup, daysAfter, missingPacks, numbersOf, parseBackup } from './backup';

const NOW = Date.UTC(2026, 2, 9, 20); // 10 March, 05:00 in Korea
const packs = [{ pack: fakePack(many(2)) }];
const s = () => useStore.getState();
const text = (state: unknown, more = {}) => JSON.stringify({ app: 'job-hunter', state, ...more });

beforeEach(async () => {
  await s().hydrate();
  await s().resetAll();
});

describe('backup', () => {
  it('goes out and comes back unchanged', async () => {
    s().setSettings({ onboarded: true, goalTier: 'hard', textSize: 'l' });
    s().recordQuestion('tt-a-01', { ok: false, pick: 1, sec: 80, at: NOW });
    s().recordActivity({ module: 'apt', xp: 13, seconds: 200, n: 3, ok: 2, food: 'cheese' });
    s().addGame('nback', { at: NOW, mode: 'real', score: 90, ok: 9, n: 10, seconds: 180 });
    s().setNote('tt-a-01', '단위를 "분"으로 {바꾸기}');
    s().addReport({ qid: 'tt-a-02', text: '표가 잘렸어요' });
    s().namePet('치즈');
    const before = s().snapshot();
    const { json, fileName } = buildBackup(before, packs, '1.0', NOW);
    expect(fileName).toBe('job-hunter-backup-20260310.json');

    await s().resetAll();
    // pasted from a note, with something around it
    const b = parseBackup(`백업\n\u200b${json}\n`, SCHEMA_VERSION);
    if (!b.ok) throw new Error(b.error);
    expect(b.numbers).toEqual({ xp: 13, days: 1, questions: 1, wrong: 1, games: 1, notes: 1 });
    expect(b.packs).toEqual([{ id: 'tt', version: 1, title: '시험용 문제집' }]);
    s().importState(b.raw);
    expect(s().snapshot()).toEqual({ ...before, lastBackupAt: NOW });
  });

  it('never contains the access to the pack repository, and only names the packs', async () => {
    await saveSource({ repo: 'someone/some_packs', token: 'secret-token-value' });
    const { json } = buildBackup(s().snapshot(), packs, '1.0', NOW);
    expect(json).not.toMatch(/secret-token|some_packs/);
    expect(json).not.toContain('알맞은 것을 고르시오');
    expect(missingPacks([{ id: 'tt', version: 1, title: 'a' }, { id: 'zz', version: 1, title: 'b' }], packs).map((p) => p.id)).toEqual(['zz']);
  });

  it('refuses files of others and broken ones', () => {
    const good = initialState();
    const refused = (t: string) => {
      const r = parseBackup(t, SCHEMA_VERSION);
      return r.ok ? 'accepted' : r.error;
    };
    expect(refused(text(good))).toBe('accepted');
    expect(refused('')).toMatch('비어');
    expect(refused('안녕')).toMatch('읽을 수 없어요');
    expect(refused(text(good).slice(0, -40))).toMatch('읽을 수 없어요');
    expect(refused('JHPK1....')).toMatch('문제팩');
    expect(refused(JSON.stringify({ app: 'lang-master', state: good }))).toMatch('Job Hunter 백업이 아니에요');
    expect(refused(JSON.stringify(good))).toMatch('Job Hunter 백업이 아니에요');
    expect(refused('[1,{"app":"job-hunter"}]')).toMatch('깨져');
    expect(refused(text({ ...good, stats: undefined }))).toMatch('깨져');
    expect(refused(text({ ...good, q: { a: null } }))).toMatch('깨져');
    expect(refused(text({ ...good, games: { nback: 3 } }))).toMatch('깨져');
    expect(refused(text({ ...good, run: { qids: 'x' } }))).toMatch('깨져');
    // each of these would open as a broken screen after the restore
    expect(refused(text({ ...good, settings: { ...good.settings, goalTier: 'x' } }))).toMatch('깨져');
    expect(refused(text({ ...good, games: { nback: [null] } }))).toMatch('깨져');
    expect(refused(text({ ...good, reports: [null] }))).toMatch('깨져');
    expect(refused(text({ ...good, abc: { letters: { 'a2n:Q': null } } }))).toMatch('깨져');
    expect(refused(text({ ...good, stats: { ...good.stats, streak: { frozenDays: 5 } } }))).toMatch('깨져');
    expect(refused(text({ ...good, schemaVersion: SCHEMA_VERSION + 1 }))).toMatch('업데이트');
    expect(refused(text({ schemaVersion: SCHEMA_VERSION + 1, somethingElse: [] }))).toMatch('업데이트');
  });

  it('counts the study days that a restore would throw away', () => {
    const d = (apt: number) => normDay({ xp: { apt, game: 0, abc: 0 } });
    const days = { '2026-03-09': d(50), '2026-03-10': d(50), '2026-03-11': d(3), '2026-03-12': d(0), '2026-03-13': d(9) };
    expect(daysAfter(days, NOW)).toBe(2);
    expect(daysAfter(days, null)).toBe(0);
  });

  it('counts from an old backup with missing parts', () => {
    expect(numbersOf({ stats: { totalXp: 5 } } as unknown as PersistedState)).toEqual({ xp: 5, days: 0, questions: 0, wrong: 0, games: 0, notes: 0 });
  });
});

describe('backupReminder', () => {
  const st = (days: string[], every = 14, lastBackupAt?: number) => ({
    settings: { ...DEFAULT_SETTINGS, backupRemindDays: every },
    stats: { ...emptyStats(), totalXp: days.length, days: Object.fromEntries(days.map((d) => [d, normDay()])) },
    lastBackupAt,
  });
  it('waits for the interval, starting with the first study day', () => {
    expect(backupReminder(st([]), '2026-03-10')).toBeNull();
    expect(backupReminder(st(['2026-03-01']), '2026-03-10')).toBeNull();
    expect(backupReminder(st(['2026-03-05', '2026-02-24']), '2026-03-10')).toEqual({ days: null });
    expect(backupReminder(st(['2026-01-01'], 7, NOW), '2026-03-16')).toBeNull();
    expect(backupReminder(st(['2026-01-01'], 7, NOW), '2026-03-17')).toEqual({ days: 7 });
    expect(backupReminder(st(['2026-01-01'], 0), '2026-03-17')).toBeNull();
  });
});
