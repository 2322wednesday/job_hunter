// Which mixes come, and which potion they give. A mix is a set of lit cards as bits: 1, 2, 4, 8.
import { int, oneOf, percent, shuffled, type Rand } from '../kit';

export type Potion = 'blue' | 'red';
export const other = (p: Potion): Potion => (p === 'blue' ? 'red' : 'blue');
export const lit = (mix: number): number => [1, 2, 4, 8].filter((b) => mix & b).length;
/** 1 to 14: at least one card is lit and at least one is dark */
export const MIXES = Array.from({ length: 14 }, (_, i) => i + 1).sort((a, b) => lit(a) - lit(b) || a - b);

export interface Setup {
  /** 6 = a small choice for the start */
  kinds: 6 | 14;
  /** singles and pairs surprise now and then */
  odd: boolean;
  n: number;
}
export const REAL: Setup = { kinds: 14, odd: true, n: 100 };

export interface Course {
  /** the mix of every question */
  order: number[];
  /** what the mix gives the first, second, … time its result is shown */
  results: Record<number, Potion[]>;
  /** the usual potion; missing for mixes that have none */
  usual: Record<number, Potion>;
}

/** how likely an exception is where one is possible */
const ODD = 0.22;

/**
 * Results of a mix with a usual potion; `odd` = with short runs of the other one, at most two of them. The very first
 * result can be such an exception too: who only repeats what came first must not get everything right.
 */
function usually(p: Potion, odd: boolean, len: number, rand: Rand): Potion[] {
  const early = odd && rand() < ODD;
  const out: Potion[] = early ? [other(p)] : [];
  let since = 0; // usual results since the last run
  let lead = early ? -1 : 0; // how much the usual one is ahead
  let runs = early ? 1 : 0;
  while (out.length < len) {
    if (odd && runs < 2 && since >= 2 && rand() < ODD) {
      // a run may draw level but never makes the other potion the more frequent one
      const run = Math.min(lead, int(rand, 1, 3));
      for (let i = 0; i < run; i++) out.push(other(p));
      lead -= run;
      since = 0;
      runs++;
    } else {
      out.push(p);
      since++;
      lead++;
    }
  }
  return out.slice(0, len);
}

/** Results of a mix without a usual potion: twos and threes that take turns. */
function wavering(len: number, rand: Rand): Potion[] {
  const out: Potion[] = [];
  for (let p: Potion = rand() < 0.5 ? 'blue' : 'red'; out.length < len; p = other(p)) for (let i = int(rand, 2, 3); i > 0; i--) out.push(p);
  return out.slice(0, len);
}

/** Two singles, three pairs and a triple in which every card appears. */
function smallChoice(rand: Rand): number[] {
  const of = (k: number, take: number) => shuffled(rand, MIXES.filter((m) => lit(m) === k)).slice(0, take);
  for (let i = 0; ; i++) {
    const six = [...of(1, 2), ...of(2, 3), ...of(3, 1)];
    // no card may be lit in all of them or in one only
    const often = [1, 2, 4, 8].map((b) => six.filter((m) => m & b).length);
    if (Math.min(...often) >= 2 || i > 200) return six;
  }
}

/** The whole play is fixed before it starts: results do not depend on the answers. */
export function makeCourse({ kinds, odd, n }: Setup, rand: Rand = Math.random): Course {
  const mixes = kinds === 6 ? smallChoice(rand) : MIXES;

  // both potions are the usual one for about half of the mixes
  const half = shuffled(rand, mixes.map((_, i): Potion => (i < mixes.length / 2 ? 'blue' : 'red')));
  const flips = kinds === 14 ? int(rand, 0, 2) : 0;
  for (let i = 0; i < flips; i++) half[int(rand, 0, 13)] = oneOf(rand, ['blue', 'red']);
  const usual = Object.fromEntries(mixes.map((m, i) => [m, half[i]]));
  if (odd && kinds === 14) for (const m of shuffled(rand, mixes.filter((x) => lit(x) < 3)).slice(0, int(rand, 1, 2))) delete usual[m];

  return {
    order: kinds === 6 ? blocks(mixes, n, rand) : chance(n, rand),
    results: Object.fromEntries(mixes.map((m) => [m, usual[m] ? usually(usual[m], odd && lit(m) < 3, n, rand) : wavering(n, rand)])),
    usual,
  };
}

/** Every card is lit with a chance of 0.3; nothing that was there in the last five questions. */
function chance(n: number, rand: Rand): number[] {
  const out: number[] = [];
  while (out.length < n) {
    const m = [1, 2, 4, 8].reduce((s, b) => s + (rand() < 0.3 ? b : 0), 0);
    if (m > 0 && m < 15 && !out.slice(-5).includes(m)) out.push(m);
  }
  return out;
}

/** Six mixes: each of them once in every six questions, never one of the last two. */
function blocks(mixes: number[], n: number, rand: Rand): number[] {
  const out: number[] = [];
  while (out.length < n) {
    const [a, b] = out.slice(-2);
    let next = shuffled(rand, mixes);
    while (next[0] === a || next[0] === b || (next[1] === b && b !== undefined)) next = shuffled(rand, mixes);
    out.push(...next);
  }
  return out.slice(0, n);
}

// ---------------------------------------------------------------- what the learner did
export interface Trial {
  mix: number;
  /** undefined: time over, and the result was not shown */
  given?: Potion;
  /** what came out; undefined when it was not shown */
  result?: Potion;
  /** the potion that had come more often for this mix before this question */
  best?: Potion;
  /** the best choice could be known: answered, one potion ahead, and the mix has a usual one */
  judged: boolean;
  rt?: number;
}

export const count = (rs: (Potion | undefined)[], p: Potion): number => rs.filter((x) => x === p).length;
/** The potion that came more often; undefined when none did. */
export function leader(rs: (Potion | undefined)[]): Potion | undefined {
  const d = count(rs, 'blue') - count(rs, 'red');
  return d > 0 ? 'blue' : d < 0 ? 'red' : undefined;
}
/** Results of this mix that were shown so far. */
export const shown = (trials: Trial[], mix: number): Potion[] => trials.flatMap((x) => (x.mix === mix && x.result ? [x.result] : []));

export function book(course: Course, trials: Trial[], given: Potion | undefined, rt?: number): Trial {
  const mix = course.order[trials.length];
  const before = shown(trials, mix);
  const best = leader(before);
  return { mix, given, best, rt, result: given && course.results[mix][before.length], judged: !!given && !!best && !!course.usual[mix] };
}

/** The newest result is not what this mix usually gives, and the results before it have shown that. */
export const rare = (course: Course, { mix, best, result }: Trial): boolean => !!result && !!best && best === course.usual[mix] && result !== best;

export interface Sheet {
  mix: number;
  /** the usual potion, also when the results stand level at the end; not while only an exception was shown */
  usual?: Potion;
  results: Potion[];
  /** judged questions, and in how many the best potion was chosen */
  ok: number;
  n: number;
  /** missed: the best one was chosen in less than two thirds · unclear: the usual one could not be known yet */
  kind: 'missed' | 'found' | 'unclear' | 'none';
}

/** All mixes that came, the missed ones first. */
export function sheets(course: Course, trials: Trial[]): Sheet[] {
  const rank = { missed: 0, found: 1, unclear: 2, none: 3 };
  return [...new Set(trials.map((x) => x.mix))]
    .map((mix): Sheet => {
      const mine = trials.filter((x) => x.mix === mix && x.judged);
      const ok = mine.filter((x) => x.given === x.best).length;
      const n = mine.length;
      const results = shown(trials, mix);
      const u = course.usual[mix];
      const known = mine.some((x) => x.best === u);
      return { mix, usual: u && results.length && leader(results) !== other(u) ? u : undefined, results, ok, n, kind: !u ? 'none' : !known ? 'unclear' : ok / n < 2 / 3 ? 'missed' : 'found' };
    })
    .sort((a, b) => rank[a.kind] - rank[b.kind] || (a.kind === 'missed' ? a.ok / a.n - b.ok / b.n : 0) || MIXES.indexOf(a.mix) - MIXES.indexOf(b.mix));
}

/** 잘 고른 비율 and what goes with it. */
export function summary(trials: Trial[]) {
  const judged = trials.filter((x) => x.judged);
  const ok = judged.filter((x) => x.given === x.best).length;
  return { ok, n: judged.length, score: percent(ok, judged.length), hits: trials.filter((x) => x.given && x.given === x.result).length, late: trials.filter((x) => !x.given).length };
}
