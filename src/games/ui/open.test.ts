import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Played } from '../booking';
import { initialState, useStore } from '../../state/store';
import { forgetOpen, noteOpen, recoverOpen } from './open';
import { earlyVariant } from './words';

vi.mock('../../lib/storage', () => ({
  createSaver: () => ({ schedule() {}, flush: async () => undefined, cancel() {} }),
  loadState: async () => null,
  clearState: async () => undefined,
  requestPersistence: async () => true,
}));

const played = (p: Partial<Played> = {}): Played => ({
  id: 'nback',
  mode: 'practice',
  variant: earlyVariant('5초'),
  report: { score: 80, ok: 4, n: 5, parts: { 다름: [4, 5] }, review: 'a picture', advice: 'x' },
  seconds: 70,
  finished: false,
  paused: true,
  ...p,
});
const games = () => useStore.getState().games.nback ?? [];

beforeEach(() => {
  localStorage.clear();
  useStore.setState({ ...initialState(), hydrated: true });
});

describe('a play that was cut off', () => {
  it('is booked once when the learner comes back', () => {
    noteOpen(played());
    recoverOpen();
    recoverOpen();
    expect(games()).toHaveLength(1);
    expect(games()[0]).toMatchObject({ score: 80, n: 5, paused: true, variant: earlyVariant('5초'), parts: { 다름: [4, 5] } });
  });

  it('is not booked when it went on, or when hardly anything was answered', () => {
    noteOpen(played());
    forgetOpen();
    recoverOpen();
    noteOpen(played({ report: { score: 100, ok: 2, n: 2 } }));
    recoverOpen();
    expect(games()).toHaveLength(0);
  });

  it('실전 leaves no result but keeps the XP of its full minutes', () => {
    noteOpen(played({ mode: 'real', variant: '실전', seconds: 130 }));
    recoverOpen();
    expect(games()).toHaveLength(0);
    expect(useStore.getState().stats.totalXp).toBe(8);
  });

  it('belongs to the study day on which it was played', () => {
    const evening = Date.parse('2026-12-20T23:50:00+09:00');
    vi.useFakeTimers({ now: evening });
    try {
      noteOpen(played());
      vi.setSystemTime(evening + 9 * 3_600_000); // the next morning
      recoverOpen();
    } finally {
      vi.useRealTimers();
    }
    const { days, streak } = useStore.getState().stats;
    expect(games()[0].at).toBe(evening);
    expect(Object.keys(days)).toEqual(['2026-12-20']);
    expect(streak.lastDay).toBe('2026-12-20');
  });

  it('keeps the moment when the pause began', () => {
    const at = Date.parse('2026-12-20T23:50:00+09:00');
    noteOpen(played({ at })); // hidden again the next morning, still paused
    recoverOpen();
    expect(games()[0].at).toBe(at);
  });

  it('ignores what it cannot read', () => {
    for (const bad of ['{', 'null', '7', '{"id":"chess"}', '{"id":"nback","mode":"practice","variant":"x","seconds":9,"report":{"score":null,"ok":1,"n":9}}']) {
      localStorage.setItem('job-hunter:game-open', bad);
      expect(recoverOpen).not.toThrow();
      expect(localStorage.getItem('job-hunter:game-open')).toBeNull();
    }
    expect(games()).toHaveLength(0);
  });
});
