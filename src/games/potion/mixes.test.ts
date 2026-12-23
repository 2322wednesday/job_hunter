import { describe, expect, it } from 'vitest';
import { oneOf, seeded, type Rand } from '../kit';
import { book, count, leader, lit, makeCourse, MIXES, other, rare, REAL, sheets, summary, type Potion, type Setup, type Trial } from './mixes';

const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;
const bits = (m: number) => m.toString(2).padStart(4, '0').split('').filter((x) => x === '1').length;
const SETUPS: Setup[] = ([6, 14] as const).flatMap((kinds) => [false, true].flatMap((odd) => [30, 60, 100].map((n) => ({ kinds, odd, n }))));

describe('the course of a play', () => {
  it('fourteen mixes: four single, six pairs, four triples', () => {
    expect(new Set(MIXES).size).toBe(14);
    expect([1, 2, 3].map((k) => MIXES.filter((m) => bits(m) === k).length)).toEqual([4, 6, 4]);
    expect(MIXES.every((m) => lit(m) === bits(m))).toBe(true);
  });

  it('every option: right length, right mixes, no mix again too soon', () => {
    for (const s of SETUPS)
      for (let seed = 0; seed < 150; seed++) {
        const { order, results } = makeCourse(s, seeded(seed));
        expect(order).toHaveLength(s.n);
        const rest = s.kinds === 6 ? 2 : 5;
        order.forEach((m, i) => expect(m > 0 && m < 15 && !order.slice(Math.max(0, i - rest), i).includes(m)).toBe(true));
        if (s.kinds === 6) {
          const times = [...new Set(order)].map((m) => order.filter((x) => x === m).length);
          expect(times).toHaveLength(6);
          expect(Math.max(...times) - Math.min(...times)).toBeLessThanOrEqual(1);
        }
        for (const m of order) expect(results[m]).toHaveLength(s.n);
      }
  });

  it('usual potions: both colours, new in every play', () => {
    const first = new Set<string>();
    for (let seed = 0; seed < 300; seed++) {
      const { usual } = makeCourse(REAL, seeded(seed));
      const all = Object.values(usual);
      expect(14 - all.length).toBeGreaterThanOrEqual(1);
      expect(14 - all.length).toBeLessThanOrEqual(2);
      expect(Math.min(count(all, 'blue'), count(all, 'red'))).toBeGreaterThanOrEqual(3);
      for (const m of MIXES) if (!usual[m]) expect(bits(m)).toBeLessThan(3);
      first.add(MIXES.map((m) => usual[m] ?? '-').join());
      for (const kinds of [6, 14] as const) expect(Object.keys(makeCourse({ kinds, odd: false, n: 30 }, seeded(seed)).usual)).toHaveLength(kinds);
      expect(Object.keys(makeCourse({ kinds: 6, odd: true, n: 30 }, seeded(seed)).usual)).toHaveLength(6);
    }
    expect(first.size).toBeGreaterThan(290);
  });

  it('surprises: a single one at the start or one to three after two usual results, at most two runs, never ahead later', () => {
    let odd = 0;
    let all = 0;
    let early = 0;
    let mixes = 0;
    for (let seed = 0; seed < 400; seed++) {
      const { results, usual } = makeCourse(REAL, seeded(seed));
      for (const m of MIXES) {
        const rs = results[m];
        const runs = rs.map((p) => (p === 'blue' ? 'b' : 'r')).join('').match(/b+|r+/g)!;
        if (!usual[m]) {
          for (const r of runs.slice(0, -1)) expect([2, 3]).toContain(r.length);
          continue;
        }
        const u = usual[m][0];
        const strange = runs.filter((r) => r[0] !== u);
        if (bits(m) === 3) expect(strange).toHaveLength(0);
        expect(strange.length).toBeLessThanOrEqual(2);
        for (const r of strange) expect(r.length).toBeLessThanOrEqual(3);
        const first = runs[0][0] !== u;
        if (first) expect(runs[0]).toHaveLength(1);
        for (const [i, r] of runs.entries()) if (r[0] !== u && i > 0) expect(runs[i - 1].length).toBeGreaterThanOrEqual(2);
        for (let k = first ? 2 : 1; k <= rs.length; k++) expect(leader(rs.slice(0, k)) ?? usual[m]).toBe(usual[m]);
        if (bits(m) < 3) {
          mixes++;
          early += +first;
          all += 7;
          odd += count(rs.slice(0, 7), other(usual[m]));
        }
      }
    }
    expect(odd / all).toBeGreaterThan(0.12);
    expect(odd / all).toBeLessThan(0.28);
    expect(early / mixes).toBeGreaterThan(0.17);
    expect(early / mixes).toBeLessThan(0.27);
  });
});

// ---------------------------------------------------------------- players
type Player = (rand: Rand) => { pick: (mix: number) => Potion; see: (mix: number, p: Potion) => void };

/** remembers everything and takes what came more often; this counts by itself */
const perfect: Player = (rand) => {
  const seen = new Map<number, number>();
  return {
    pick: (m) => ((seen.get(m) ?? 0) === 0 ? oneOf(rand, ['blue', 'red']) : seen.get(m)! > 0 ? 'blue' : 'red'),
    see: (m, p) => void seen.set(m, (seen.get(m) ?? 0) + (p === 'blue' ? 1 : -1)),
  };
};
const random: Player = (rand) => ({ pick: () => oneOf(rand, ['blue', 'red']), see: () => undefined });
/** thinks that single cards make the colour, and adds them up */
const cards: Player = (rand) => {
  const w = [0, 0, 0, 0];
  const n = [1, 1, 1, 1];
  const on = (m: number) => [0, 1, 2, 3].filter((i) => m & (1 << i));
  return {
    pick: (m) => {
      const s = on(m).reduce((a, i) => a + w[i] / n[i], 0);
      return s === 0 ? oneOf(rand, ['blue', 'red']) : s > 0 ? 'blue' : 'red';
    },
    see: (m, p) => on(m).forEach((i) => ((w[i] += p === 'blue' ? 1 : -1), n[i]++)),
  };
};
/** repeats the last result of the mix: one surprise changes the choice */
const lastOne: Player = (rand) => {
  const seen = new Map<number, Potion>();
  return { pick: (m) => seen.get(m) ?? oneOf(rand, ['blue', 'red']), see: (m, p) => void seen.set(m, p) };
};
/** stays with the first result of the mix for ever */
const firstOne: Player = (rand) => {
  const seen = new Map<number, Potion>();
  return { pick: (m) => seen.get(m) ?? oneOf(rand, ['blue', 'red']), see: (m, p) => void (seen.has(m) || seen.set(m, p)) };
};
/** knows the better potion but slips in a fifth of the questions */
const slips: Player = (rand) => {
  const p = perfect(rand);
  return { pick: (m) => (rand() < 0.2 ? other(p.pick(m)) : p.pick(m)), see: p.see };
};

function play(player: Player, s: Setup, seed: number, late = 0) {
  const rand = seeded(seed + 5000);
  const course = makeCourse(s, seeded(seed));
  const me = player(rand);
  const trials: Trial[] = [];
  for (const m of course.order) {
    const given = rand() < late ? undefined : me.pick(m);
    const x = book(course, trials, given);
    trials.push(x);
    if (x.result) me.see(m, x.result);
  }
  return { course, trials, ...summary(trials) };
}

describe('the score', () => {
  const scores = (p: Player, s = REAL) => Array.from({ length: 300 }, (_, i) => play(p, s, i).score);

  it('a perfect player gets 100 in every play and with every option, also after time-outs', () => {
    for (let i = 0; i < 200; i++) {
      expect(play(perfect, REAL, i).score).toBe(100);
      expect(play(perfect, REAL, i, 0.1).score).toBe(100);
      for (const s of SETUPS) expect(play(perfect, s, i).score).toBe(100);
    }
  });

  it('tells good and bad strategies apart', () => {
    const [first, last, slip, card, rnd] = [firstOne, lastOne, slips, cards, random].map((p) => mean(scores(p)));
    console.info(`potion: perfect 100, first result ${first.toFixed(1)}, last result ${last.toFixed(1)}, slips ${slip.toFixed(1)}, single cards ${card.toFixed(1)}, random ${rnd.toFixed(1)}`);
    expect(last).toBeLessThan(96);
    expect(first).toBeLessThan(94);
    expect(slip).toBeGreaterThan(75);
    expect(slip).toBeLessThan(85);
    expect(card).toBeLessThan(slip - 8);
    expect(card).toBeGreaterThan(rnd);
    expect(Math.abs(rnd - 50)).toBeLessThan(2);
  });

  it('ranks them right in single plays too', () => {
    const [good, slip, card, rnd] = [perfect, slips, cards, random].map((p) => scores(p));
    const wins = (a: number[], b: number[]) => mean(a.map((x, i) => +(x > b[i])));
    expect(wins(good, slip)).toBeGreaterThan(0.99);
    expect(wins(slip, rnd)).toBeGreaterThan(0.99);
    expect(wins(good, card)).toBeGreaterThan(0.99);
    expect(wins(slip, card)).toBeGreaterThan(0.8);
  });

  it('enough questions count, and hits depend on luck', () => {
    const all = Array.from({ length: 300 }, (_, i) => play(perfect, REAL, i));
    expect(Math.min(...all.map((x) => x.n))).toBeGreaterThanOrEqual(50);
    const hits = mean(all.map((x) => x.hits));
    expect(hits).toBeGreaterThan(60);
    expect(hits).toBeLessThan(85);
  });
});

describe('the sheet', () => {
  it('has every mix that came once, with all results that were shown, and adds up to the score', () => {
    for (let i = 0; i < 200; i++) {
      const p = play(slips, REAL, i, 0.05);
      const all = sheets(p.course, p.trials);
      expect(new Set(all.map((x) => x.mix))).toEqual(new Set(p.course.order));
      expect(all.reduce((s, x) => s + x.results.length, 0)).toBe(p.trials.filter((x) => x.given).length);
      expect([all.reduce((s, x) => s + x.ok, 0), all.reduce((s, x) => s + x.n, 0)]).toEqual([p.ok, p.n]);
      for (const x of all) expect(x.kind === 'none').toBe(!p.course.usual[x.mix]);
      const kinds = all.map((x) => x.kind);
      expect(kinds.lastIndexOf('missed')).toBeLessThan(kinds.indexOf('found'));
    }
  });

  it('names the usual potion also when the results stand level at the end, but not after an exception alone', () => {
    let level = 0;
    let only = 0;
    for (let i = 0; i < 200; i++) {
      const p = play(perfect, REAL, i);
      // the whole play, and one that was left early
      for (const x of [...sheets(p.course, p.trials), ...sheets(p.course, p.trials.slice(0, 12))]) {
        const usual = p.course.usual[x.mix];
        const misled = !!usual && leader(x.results) === other(usual);
        expect(x.usual).toBe(misled ? undefined : usual);
        if (misled) {
          expect(x).toMatchObject({ kind: 'unclear', results: [other(usual)] });
          only++;
        } else if (x.kind !== 'none' && !leader(x.results)) level++;
      }
    }
    expect(level).toBeGreaterThan(0);
    expect(only).toBeGreaterThan(0);
  });

  it('only a mix with a usual potion has rare results', () => {
    let seen = 0;
    for (let i = 0; i < 200; i++) {
      const p = play(random, REAL, i, 0.1);
      for (const x of p.trials) {
        const before = p.trials.slice(0, p.trials.indexOf(x)).flatMap((y) => (y.mix === x.mix && y.result ? [y.result] : []));
        const odd = !!x.result && !!leader(before) && leader(before) === p.course.usual[x.mix] && x.result !== leader(before);
        expect(rare(p.course, x)).toBe(odd);
        if (odd) seen++;
      }
    }
    expect(seen).toBeGreaterThan(200);
  });

  it('a time-out shows nothing: the same result waits for the next time', () => {
    const course = makeCourse(REAL, seeded(3));
    const mix = course.order[0];
    const late = book(course, [], undefined);
    expect(late).toMatchObject({ mix, result: undefined, judged: false });
    const again = { ...course, order: [mix, mix] };
    expect(book(again, [late], 'blue').result).toBe(course.results[mix][0]);
  });
});
