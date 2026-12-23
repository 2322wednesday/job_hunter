import { describe, expect, it } from 'vitest';
import type { Hand, Kind, Side } from './rounds';
import { HANDS } from './rounds';
import { report, why, type Trial } from './report';

const trial = (side: Side, shown: Hand, right: Hand, given: Hand, turn = false, rt = 800, kind: Kind = turn ? 'mix' : side): Trial => ({ side, shown, right, given, turn, rt, kind });

describe('report', () => {
  it('counts right minus wrong, but never below 0; a draw is wrong', () => {
    const good = trial('me', 'rock', 'paper', 'paper');
    const draw = trial('me', 'rock', 'paper', 'rock');
    expect(report([good, good, good, draw])).toMatchObject({ score: 2, ok: 3, n: 4, rt: 800 });
    expect(report([good, draw, draw])).toMatchObject({ score: 0, ok: 1, n: 3 });
    expect(report([])).toMatchObject({ score: 0, ok: 0, n: 0, rt: undefined, advice: undefined, review: undefined });
  });

  it('has a part only for what was played, and names the weak one', () => {
    const me = Array.from({ length: 6 }, () => trial('me', 'rock', 'paper', 'paper'));
    expect(report(me).parts).toEqual({ '내 손': [6, 6] });
    const stays = Array.from({ length: 4 }, () => trial('other', 'rock', 'scissors', 'scissors', false, 800, 'mix'));
    const turns = Array.from({ length: 4 }, (_, i) => trial('other', 'rock', 'scissors', i ? 'paper' : 'scissors', true));
    const r = report([...me, ...stays, ...turns]);
    expect(r.parts).toEqual({ '내 손': [6, 6], '상대 손': [5, 8], '바뀐 직후': [1, 4] });
    expect(r.advice).toContain('바뀐 바로 다음');
  });

  it('says why', () => {
    expect(why({ side: 'me', shown: 'rock' })).toBe('바위를 이기는 손은 보예요');
    expect(why({ side: 'other', shown: 'rock' })).toBe('바위에 지는 손은 가위예요');
  });
});

describe('advice', () => {
  /** `n` questions over all six cases (or three), every `each`-th one wrong */
  const play = (kind: Kind, n: number, each: number, turn: (i: number) => boolean = () => false): Trial[] =>
    Array.from({ length: n }, (_, i) => {
      const side = kind === 'mix' ? (['me', 'other'] as const)[Math.floor(i / 3) % 2] : kind;
      const shown = HANDS[i % 3];
      const right = HANDS[(i + (side === 'me' ? 1 : 2)) % 3];
      return trial(side, shown, right, i % each === each - 1 ? shown : right, turn(i), 800, kind);
    });

  it('does not blame the change of side when the whole mixed round went badly', () => {
    // rounds 1 and 2 without a mistake; round 3: one of four wrong, after a change as often as otherwise
    const all = [...play('me', 18, 99), ...play('other', 18, 99), ...play('mix', 48, 4, (i) => i % 8 > 3)];
    expect(all.filter((x) => x.turn && x.given !== x.right)).toHaveLength(6);
    expect(all.filter((x) => x.kind === 'mix' && !x.turn && x.given !== x.right)).toHaveLength(6);
    expect(report(all).advice).not.toContain('바뀐 바로 다음');
    expect(report(all).advice).toContain('섞');
  });

  it('one side only: nothing about whose hand is missing', () => {
    const { advice } = report(play('me', 20, 4));
    expect(advice).toContain('1점이 깎여요');
    expect(advice).not.toMatch(/고리|누구 손/);
  });

  it('calls it nearly all right only when it was', () => {
    expect(report(play('mix', 60, 7)).advice).not.toContain('거의 다');
    expect(report(play('mix', 60, 16)).advice).toContain('거의 다');
  });

  it('names a worst case only when there is one', () => {
    const [scissors, rock] = [trial('me', 'scissors', 'rock', 'paper'), trial('me', 'rock', 'paper', 'rock')];
    expect(report([scissors, scissors, rock, rock, trial('me', 'paper', 'scissors', 'scissors')]).advice).not.toContain('가장 많이');
    expect(report([scissors, rock, rock]).advice).toContain('바위를 이기는 손은 보예요');
  });
});
