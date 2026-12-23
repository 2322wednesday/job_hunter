// One practice session: which letter comes next, the four choices, marking. No clock, no store, no DOM.
import type { AbcDir } from '../types/state';
import type { AbcConfig } from './prefs';
import { LETTERS, letterOf, numOf } from './alphabet';
import { DIRS, itemKey, SLOW_MS, weakItems, weight, type Item, type LetterStats } from './stats';

type Rng = () => number;

export interface Question extends Item {
  /** position in the alphabet: the answer (a2n) or what is shown (n2a) */
  n: number;
  /** 객관식: four positions */
  choices: number[];
}

export interface Answer extends Item {
  ok: boolean;
  ms: number;
  /** position the learner gave */
  given: number;
}

/** What is shown and what is wanted, as text. */
export const shown = (q: Item): string => (q.dir === 'a2n' ? q.letter : String(numOf(q.letter)));
export const wanted = (dir: AbcDir, n: number): string => (dir === 'a2n' ? String(n) : letterOf(n));

export function poolFor(cfg: AbcConfig, stats: LetterStats): Item[] {
  const dirs = cfg.dir === 'mix' ? DIRS : [cfg.dir];
  if (cfg.range === 'weak') {
    const weak = weakItems(stats, dirs);
    if (weak.length) return weak;
  }
  const letters = cfg.range === 'am' ? LETTERS.slice(0, 13) : cfg.range === 'nz' ? LETTERS.slice(13) : LETTERS;
  return dirs.flatMap((dir) => letters.map((letter) => ({ dir, letter })));
}

const shuffled = <T,>(a: T[], rng: Rng): T[] => {
  const out = a.slice();
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
};

/** Four choices as steps from the lowest one. Every member has a direct neighbour among the others. */
const PATTERNS = [
  [0, 1, 2, 3],
  [0, 1, 3, 4],
];

/**
 * The right position and three near neighbours (±1 to ±4, inside 1-26), always with a direct one. The right one takes
 * every place of a pattern equally often, so that neither rank nor gaps between the choices give it away.
 */
export function makeChoices(n: number, rng: Rng = Math.random): number[] {
  const sets = PATTERNS.flatMap((p) => p.map((at) => p.map((x) => n - at + x))).filter((c) => c[0] >= 1 && c[3] <= 26);
  return shuffled(sets[Math.floor(rng() * sets.length)], rng);
}

export class AbcSession {
  readonly pool: Item[];
  /** questions in the session; Infinity for 60 seconds */
  readonly total: number;
  readonly answers: Answer[] = [];
  question: Question;
  private rng: Rng;
  private cfg: AbcConfig;
  /** wrong ones and the question number (0-based) at which they return */
  private retries: (Item & { at: number })[] = [];

  constructor(cfg: AbcConfig, stats: LetterStats, rng: Rng = Math.random) {
    this.cfg = cfg;
    this.rng = rng;
    this.total = cfg.len === 20 ? 20 : Infinity;
    this.pool = poolFor(cfg, stats);
    this.question = this.draw(stats);
  }

  get ok(): number {
    return this.answers.filter((a) => a.ok).length;
  }
  get complete(): boolean {
    return this.answers.length >= this.total;
  }

  /** Marks the current question. */
  answer(given: number, ms: number): Answer {
    const { dir, letter, n } = this.question;
    const a: Answer = { dir, letter, ok: given === n, ms: Math.round(ms), given };
    this.answers.push(a);
    if (!a.ok) {
      // the last question of a set of 20 is the latest chance
      const i = this.answers.length - 1;
      this.retries.push({ dir, letter, at: Math.min(i + 3 + Math.floor(this.rng() * 3), Math.max(i + 2, this.total - 1)) });
    }
    return a;
  }

  next(stats: LetterStats): Question {
    this.question = this.draw(stats);
    return this.question;
  }

  private draw(stats: LetterStats): Question {
    const item = this.pick(stats);
    const n = numOf(item.letter);
    return { ...item, n, choices: this.cfg.by === 'choice' ? makeChoices(n, this.rng) : [] };
  }

  private pick(stats: LetterStats): Item {
    const i = this.answers.length;
    const last = this.answers.at(-1)?.letter;
    const back = this.retries.filter((r) => r.at <= i && r.letter !== last).sort((a, b) => a.at - b.at)[0];
    if (back) {
      this.retries = this.retries.filter((r) => r !== back);
      return { dir: back.dir, letter: back.letter };
    }
    // a letter rests for up to 8 questions; in a small pool for half of its letters
    const rest = Math.min(8, Math.floor(new Set(this.pool.map((p) => p.letter)).size / 2));
    const recent = rest ? this.answers.slice(-rest).map((a) => a.letter) : [];
    const waiting = this.retries.map((r) => r.letter);
    const fresh =
      [[...recent, ...waiting], recent, [last]].map((not) => this.pool.filter((p) => !not.includes(p.letter))).find((c) => c.length) ?? this.pool;
    const asked = (p: Item) => this.answers.filter((a) => a.dir === p.dir && a.letter === p.letter).length;
    const weights = fresh.map((p) => weight(stats[itemKey(p)]) * 0.25 ** Math.min(6, asked(p)));
    let r = this.rng() * weights.reduce((a, b) => a + b, 0);
    for (let j = 0; j < fresh.length; j++) if ((r -= weights[j]) < 0) return fresh[j];
    return fresh[fresh.length - 1];
  }
}

export interface Summary {
  n: number;
  ok: number;
  /** average time of the right answers (ms), 0 without any */
  ms: number;
  /** answered wrong at least once, in the order they came */
  wrong: Item[];
  /** right but slow, and clearly slower than the average, slowest first */
  slow: (Item & { ms: number })[];
}

export function summarize(answers: Answer[]): Summary {
  const right = answers.filter((a) => a.ok);
  const ms = right.length ? right.reduce((s, a) => s + a.ms, 0) / right.length : 0;
  const uniq = <T extends Item>(list: T[]): T[] => {
    const seen = new Set<string>();
    return list.filter((x) => !seen.has(itemKey(x)) && seen.add(itemKey(x)));
  };
  const wrong = uniq(answers.filter((a) => !a.ok)).map(({ dir, letter }) => ({ dir, letter }));
  const isWrong = new Set(wrong.map(itemKey));
  const slow = uniq(right.filter((a) => a.ms > Math.max(SLOW_MS, ms * 1.3) && !isWrong.has(itemKey(a))).sort((a, b) => b.ms - a.ms))
    .slice(0, 3)
    .map(({ dir, letter, ms }) => ({ dir, letter, ms }));
  return { n: answers.length, ok: right.length, ms, wrong, slow };
}
