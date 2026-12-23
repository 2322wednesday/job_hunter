// How well each letter sits, from the saved tallies (state.abc.letters). Pure.
import type { AbcDir, LetterStat } from '../types/state';
import { LETTERS } from './alphabet';
import { DIR_TEXT } from './prefs';

export type LetterStats = Record<string, LetterStat>;
export interface Item {
  dir: AbcDir;
  letter: string;
}
export const DIRS: AbcDir[] = ['a2n', 'n2a'];
export const itemKey = (i: Item): string => `${i.dir}:${i.letter}`;

/** Right answers slower than this do not come at once (ms). */
export const SLOW_MS = 1800;
const RECENT = 0.25;

/** How surely the letter was right lately, 0-1. */
const sure = (st: LetterStat | undefined): number => (!st?.n ? 0.6 : (st.recent ?? Math.min(1, (st.ok + 1) / (st.n + 1.5))));

/** `recent` after one more answer. The tallies alone would keep a hard start weak for weeks and hide what was forgotten. */
export const nextRecent = (st: LetterStat | undefined, ok: boolean): number => sure(st) + RECENT * ((ok ? 1 : 0) - sure(st));

const slowness = (st: LetterStat): number => Math.min(0.5, Math.max(0, (st.ms - SLOW_MS) / 4000));

/** 0 = sits well … about 1.4 = often wrong and slow. Unseen letters lie in between. */
export const weakness = (st: LetterStat | undefined): number => 1 - sure(st) + (st?.n ? slowness(st) : 0);

/** Weak because it is slow, not because it is wrong. */
export const isSlow = (st: LetterStat): boolean => st.ok === st.n || slowness(st) > 1 - sure(st);

/** 0 not asked yet · 1 needs practice · 2 getting there · 3 comes at once */
export type Level = 0 | 1 | 2 | 3;
export const LEVEL_TEXT = ['아직 안 해 봤어요', '더 연습해요', '익숙해요', '바로 나와요'] as const;

export function levelOf(st: LetterStat | undefined): Level {
  if (!st?.n) return 0;
  const w = weakness(st);
  return w < 0.15 ? 3 : w < 0.35 ? 2 : 1;
}

/** One level for a tile: the weaker of the directions that were practised. */
export function letterLevel(stats: LetterStats, letter: string): Level {
  const seen = DIRS.map((dir) => levelOf(stats[itemKey({ dir, letter })])).filter((l) => l > 0);
  return seen.length ? (Math.min(...seen) as Level) : 0;
}

/** How many letters of one direction come at once. */
export const knownIn = (stats: LetterStats, dir: AbcDir): number => LETTERS.filter((letter) => levelOf(stats[itemKey({ dir, letter })]) === 3).length;

/** letters of one direction that come at once; from here on the other direction is worth more */
const KNOWN = 20;

/** The line under the title of #/abc. It must not read as a loss when a letter gets better or the second direction begins. */
export function progressLine(stats: LetterStats): string {
  const dirs = DIRS.filter((dir) => LETTERS.some((letter) => stats[itemKey({ dir, letter })]));
  if (!dirs.length) return '처음이라면 아래 표에서 E J O T Y부터 외워 보세요.';
  // one direction sits: from now on each for itself, without a line break inside
  if (dirs.length > 1 && dirs.some((dir) => knownIn(stats, dir) >= KNOWN))
    return `바로 나와요: ${dirs.map((dir) => `${DIR_TEXT[dir]} ${knownIn(stats, dir)}개`.replaceAll(' ', '\u00a0')).join(' · ')}`;
  const best = LETTERS.map((letter) => Math.max(...dirs.map((dir) => levelOf(stats[itemKey({ dir, letter })]))));
  const known = best.filter((l) => l === 3).length;
  const near = best.filter((l) => l === 2).length;
  if (known) return near ? `26글자 중 ${known}글자는 바로 나오고 ${near}글자는 익숙해요.` : `26글자 중 ${known}글자가 바로 나와요.`;
  return near ? `26글자 중 ${near}글자가 익숙해졌어요.` : '자주 맞히면 익숙한 글자가 생겨요.';
}

/** Probability weight in a practice session. New letters count like very weak ones: otherwise some of the 52 questions
 *  of 섞기 are never asked in two weeks. */
export const weight = (st: LetterStat | undefined): number => 0.5 + 4 * (st?.n ? weakness(st) : 1);

const allItems = (dirs: AbcDir[]): Item[] => dirs.flatMap((dir) => LETTERS.map((letter) => ({ dir, letter })));

const WEAK_MAX = 8;
const WEAK_MIN = 5;

/**
 * 약한 글자: the weakest that were asked before, at most 8. A short list is filled up to 5 letters with the next
 * weakest, so that the same two do not alternate. Empty when nothing is weak (or nothing was practised yet).
 */
export function weakItems(stats: LetterStats, dirs: AbcDir[]): Item[] {
  const w = (i: Item) => weakness(stats[itemKey(i)]);
  const ranked = allItems(dirs).sort((a, b) => w(b) - w(a));
  const out = ranked.filter((i) => levelOf(stats[itemKey(i)]) === 1).slice(0, WEAK_MAX);
  if (!out.length) return [];
  const letters = new Set(out.map((i) => i.letter));
  for (const i of ranked) {
    if (letters.size >= WEAK_MIN) break;
    if (letters.has(i.letter)) continue;
    letters.add(i.letter);
    out.push(i);
  }
  return out;
}

/** A direction is also done after this many answers: ten sets. One set a day may never bring 20 letters to the top, and the other direction must come. */
const DRILLED = 200;

/** For the row on 오늘: the learner's own direction until it is known or drilled, then the other one, then both. */
export function nextDir(stats: LetterStats, dir: AbcDir | 'mix'): AbcDir | 'mix' {
  const done = (d: AbcDir) => knownIn(stats, d) >= KNOWN || LETTERS.reduce((n, letter) => n + (stats[itemKey({ dir: d, letter })]?.n ?? 0), 0) >= DRILLED;
  if (dir === 'mix' || !done(dir)) return dir;
  const other = dir === 'a2n' ? 'n2a' : 'a2n';
  return done(other) ? 'mix' : other;
}

/** The letters of one direction worth a look: the weak ones, worst first. */
export function weakest(stats: LetterStats, dir: AbcDir, n = 5): { letter: string; st: LetterStat }[] {
  return LETTERS.map((letter) => ({ letter, st: stats[itemKey({ dir, letter })] }))
    .filter((x) => levelOf(x.st) === 1)
    .sort((a, b) => weakness(b.st) - weakness(a.st))
    .slice(0, n);
}
