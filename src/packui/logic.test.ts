import { describe, expect, it } from 'vitest';
import type { RemotePack } from '../pack/remote';
import type { InstalledPack } from '../pack/storage';
import { cleanRepo, cleanToken, expiryDay, newTokenUrl, tokenComplaint } from './github';
import { DAY, EMPTY_META, expiryText, firstExpiry, mbOf, noticeOf, realDay, updatesOf, whenKo, type NoticeInput } from './logic';

const row = (id: string, version = 1): RemotePack => ({ id, version, title: `책 ${id}`, file: `packs/${id}.jhpack`, bytes: 10, sha256: '', questions: 3 });
const have = (id: string, version: number) => ({ pack: { id, version }, installedAt: 0, bytes: 1 }) as unknown as InstalledPack;
const now = Date.parse('2026-12-23T03:00:00Z');

describe('what the learner pastes', () => {
  it('cleans token and repository', () => {
    expect(cleanToken(' github_pat_AB\n c\u200b ')).toBe('github_pat_ABc');
    expect(cleanToken('"github_pat_A1_b"')).toBe('github_pat_A1_b');
    expect(cleanToken('토큰: `github_pat_A1_b`.')).toBe('github_pat_A1_b');
    expect(cleanToken('ghp_abc')).toBe('ghp_abc');
    expect(cleanRepo(' https://github.com/me/data.git/ ')).toBe('me/data');
    expect(cleanRepo('me/data')).toBe('me/data');
  });
  it('refuses only what cannot be right', () => {
    expect(tokenComplaint('')).toMatch(/붙여/);
    expect(tokenComplaint('ghp_abcdefghijklmnopqrstuvwxyz')).toMatch(/다른 종류/);
    expect(tokenComplaint('토큰')).toMatch(/영문/);
    expect(tokenComplaint('github_pat_ABC')).toBe('');
  });
  it('fills in the form of GitHub', () => {
    const q = new URL(newTokenUrl('me/data', now)).searchParams;
    expect(Object.fromEntries(q)).toMatchObject({ target_name: 'me', contents: 'read', expires_in: '365' });
    expect(q.get('name')).toBe('Job Hunter 2026-12-23-12-00');
    expect(q.get('name')!.length).toBeLessThanOrEqual(40);
    expect(new URL(newTokenUrl('', now)).searchParams.has('target_name')).toBe(false);
  });
});

describe('updates', () => {
  it('finds new and newer packs, and remembers removed ones', () => {
    const u = updatesOf([row('a', 2), row('b', 1), row('c', 1), row('d', 1)], [have('a', 1), have('b', 1)], ['d']);
    expect(u.map((x) => [x.row.id, x.from, x.removed])).toEqual([
      ['a', 1, false],
      ['c', undefined, false],
      ['d', undefined, true],
    ]);
  });
  it('offers the number-changed questions by the version that is here', () => {
    const list = [row('a'), row('twins', 2)];
    expect(updatesOf(list, [have('a', 1)], []).map((u) => [u.row.id, u.from])).toEqual([['twins', undefined]]);
    expect(updatesOf(list, [have('a', 1)], [], { version: 1 }).map((u) => [u.row.id, u.from])).toEqual([['twins', 1]]);
    expect(updatesOf(list, [have('a', 1)], [], { version: 2 })).toEqual([]);
  });
  it('does not offer an older version', () => expect(updatesOf([row('a', 1)], [have('a', 3)], [])).toEqual([]));
});

describe('end of the token', () => {
  it('trusts GitHub, else counts from our link, else knows nothing', () => {
    expect(expiryDay('2027-01-05 01:17:10 UTC')).toBe('2027-01-05');
    expect(expiryDay(null)).toBeUndefined();
    expect(firstExpiry('2027-01-05', now, '2026-12-23', now)).toEqual({ day: '2027-01-05', sure: true });
    expect(firstExpiry(undefined, now - 1000, '2026-12-23', now)).toEqual({ day: '2027-12-23', sure: false });
    expect(firstExpiry(undefined, now - 2 * DAY, '2026-12-23', now)).toBeUndefined();
  });
  it('says it in words', () => {
    expect(expiryText('2026-12-23', '2026-12-23')).toMatch(/오늘/);
    expect(expiryText('2026-12-30', '2026-12-23')).toMatch(/7일 뒤/);
    expect(expiryText('2026-12-01', '2026-12-23')).toMatch(/지났/);
  });
});

describe('the one line', () => {
  const base: NoticeInput = { sample: false, connected: true, meta: EMPTY_META, updates: [], today: '2026-12-23', now };
  const waiting = updatesOf([row('a', 2)], [have('a', 1)], []);
  it('is nothing when nothing waits', () => {
    expect(noticeOf(base)).toBeNull();
    expect(noticeOf({ ...base, updates: updatesOf([row('a')], [], ['a']) })).toBeNull();
  });
  it('puts the token problem first and does not let it be hidden', () => {
    const meta = { ...EMPTY_META, problem: { kind: 'token' as const, text: 'x' }, hidden: { problem: now + DAY } };
    expect(noticeOf({ ...base, meta, updates: waiting })).toMatchObject({ kind: 'problem', hide: false });
  });
  it('reminds two weeks before the end', () => {
    const at = (day: string) => noticeOf({ ...base, meta: { ...EMPTY_META, expires: { day, sure: true } } });
    expect(at('2027-01-06')).toMatchObject({ kind: 'expiry' });
    expect(at('2027-01-07')).toBeNull();
  });
  it('hides one kind for its week and then shows the next', () => {
    const meta = { ...EMPTY_META, hidden: { update: now + 1 } };
    expect(noticeOf({ ...base, sample: true, updates: waiting })?.kind).toBe('update');
    expect(noticeOf({ ...base, sample: true, updates: waiting, meta })?.kind).toBe('sample');
    expect(noticeOf({ ...base, updates: waiting, meta, now: now + 2 })?.kind).toBe('update');
  });
  it('calls the number-changed questions by their name when nothing else waits', () => {
    const only = updatesOf([row('twins')], [], []);
    expect(noticeOf({ ...base, updates: only })?.text).toBe('속산 풀이와 숫자 바꾼 문제를 받을 수 있어요');
    expect(noticeOf({ ...base, updates: updatesOf([row('twins', 2)], [], [], { version: 1 }) })?.text).toBe('속산 풀이와 숫자 바꾼 문제가 새로 나왔어요');
    expect(noticeOf({ ...base, updates: [...waiting, ...only] })?.text).toMatch(/문제팩 2개/);
  });
  it('knows nothing of updates without a connection', () => expect(noticeOf({ ...base, connected: false, updates: waiting })).toBeNull());
});

it('writes sizes, days and times', () => {
  expect(mbOf(300_000, 1_300_000)).toBe('0.3 / 1.2 MB');
  expect(whenKo(now, now)).toMatch(/^오늘/);
  expect(whenKo(now - 40 * DAY, now)).toBe('11월 13일');
  expect(whenKo(now - 400 * DAY, now)).toMatch(/^2025년/);
  expect(realDay('2027-02-28')).toBe(true);
  expect(realDay('')).toBe(false);
});
