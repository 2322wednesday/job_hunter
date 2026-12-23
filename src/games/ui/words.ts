// What the pages of the games say about results (pure): how long ago, better or worse, what goes wrong often.
import type { DayKey, GameResult } from '../../types/state';
import type { Booked } from '../booking';
import type { Hud } from '../stage';
import type { GameInfo } from '../types';
import { dayKey, diffDays } from '../../lib/dates';
import { koDuration } from '../../lib/platform';
import { formatScore } from '../registry';

const round = (n: number): number => Math.round(n * 10) / 10;

// ---------------------------------------------------------------- time
/** "오늘", "어제", "9일 전" by study days */
export function ago(at: number, day: DayKey): string {
  const n = Math.max(0, diffDays(dayKey(at), day));
  return n === 0 ? '오늘' : n === 1 ? '어제' : `${n}일 전`;
}

/** "오늘", "어제", "9일 전에": before a verb */
export function when(at: number, day: DayKey): string {
  const s = ago(at, day);
  return s.endsWith('전') ? `${s}에` : s;
}

/** Why a game is suggested. */
export const rested = (at: number | undefined, day: DayKey): string => (at ? `${when(at, day)} 했어요` : '아직 안 해 봤어요');

/** "12월 3일" */
export function shortDate(at: number): string {
  const [, m, d] = dayKey(at).split('-').map(Number);
  return `${m}월 ${d}일`;
}

// ---------------------------------------------------------------- one result
/** Practice that was left early is kept under a name of its own: three lucky answers are not a best result. */
const EARLY = ' · 중간까지';
export const earlyVariant = (variant: string): string => variant + EARLY;
const isEarly = (r: GameResult): boolean => !!r.variant?.endsWith(EARLY);

/** The best whole play of every kind, the first one that reached it; of a kind that was played once there is no best. */
export function bestPlays(results: GameResult[]): Set<GameResult> {
  const best = new Map<string, GameResult>();
  const again = new Set<string>();
  for (const r of results.filter((x) => !isEarly(x))) {
    const kind = `${r.mode} ${r.variant ?? ''}`;
    const b = best.get(kind);
    if (b) again.add(kind);
    if (!b || r.score > b.score) best.set(kind, r);
  }
  return new Set([...best].filter(([kind]) => again.has(kind)).map(([, r]) => r));
}

/** The result a list shows: 실전 if there is one, otherwise the last 연습, a whole one before one that was left early. */
export function shownResult(list: GameResult[] | undefined): GameResult | undefined {
  return list?.findLast((r) => r.mode === 'real') ?? list?.findLast((r) => !isEarly(r)) ?? list?.at(-1);
}

/** "지난번보다 6%p 올랐어요. 최고 기록은 92%예요." */
export function compareWords(info: GameInfo, score: number, { prev, best, record }: Pick<Booked, 'prev' | 'best' | 'record'>): string {
  if (!prev || !best) return '이 방식으로는 첫 기록이에요.';
  const d = round(score - prev.score);
  const by = `${Math.abs(d)}${info.unit === '%' ? '%p' : info.unit}`;
  const [up, down] = info.unit === '개' ? ['늘었어요', '줄었어요'] : ['올랐어요', '내려갔어요'];
  const last = d === 0 ? '지난번과 같아요.' : `지난번보다 ${by} ${d > 0 ? up : down}.`;
  if (record) return d === round(score - best.score) ? last : `${last} 전 최고 기록은 ${withEnd(formatScore(info, best.score), '이었어요', '였어요')}.`;
  if (round(score) === round(best.score)) return d === 0 ? '지난번과 같은 최고 기록이에요.' : `${last} 최고 기록과 같아요.`;
  return `${last} 최고 기록은 ${withEnd(formatScore(info, best.score), '이에요', '예요')}.`;
}

/** Where 연습 was left. `step` is the question that was open then. */
export function stoppedWords(hud: Hud, seconds: number): string {
  // rounds count their questions from one again
  const round = /^\d+라운드/.exec(hud.label ?? '')?.[0];
  if (hud.of && hud.step) return `${round ? `${round}, ` : ''}${hud.of}문제 중 ${hud.step}번째에서 멈췄어요. 답한 문제만 셌어요.`;
  return `${koDuration(seconds)} 하고 멈췄어요. 답한 문제만 셌어요.`;
}

// ---------------------------------------------------------------- Korean endings
/** Does the last spoken syllable end in a consonant? "%" is read 퍼센트, "점" and "개" as written. */
function closed(word: string): boolean {
  const c = [...word].reverse().find((x) => (x >= '가' && x <= '힣') || x === '%');
  return !!c && c !== '%' && (c.charCodeAt(0) - 0xac00) % 28 > 0;
}
export const withEnd = (word: string, afterConsonant: string, afterVowel: string): string => word + (closed(word) ? afterConsonant : afterVowel);

// ---------------------------------------------------------------- strengths and weaknesses
/** plays that the weakness view looks at */
export const PART_PLAYS = 10;
/** answers before a part is shown, and before the sentence speaks about it */
const MIN_SHOWN = 3;
const MIN_JUDGED = 6;

export interface Part {
  label: string;
  ok: number;
  n: number;
  /** 0..1 */
  rate: number;
}

/** Parts summed over the last plays, in the order in which the game reports them. */
export function partsOf(results: GameResult[] | undefined): Part[] {
  const sum = new Map<string, [number, number]>();
  // the newest play first: labels of an older version of the game end up at the bottom
  for (const r of (results ?? []).filter((x) => x.parts).slice(-PART_PLAYS).reverse())
    for (const [label, [ok, n]] of Object.entries(r.parts!)) {
      const s = sum.get(label) ?? [0, 0];
      sum.set(label, [s[0] + ok, s[1] + n]);
    }
  return [...sum].filter(([, [, n]]) => n >= MIN_SHOWN).map(([label, [ok, n]]) => ({ label, ok, n, rate: ok / n }));
}

/** The weakest part when it is worth a sentence. */
export function weakest(parts: Part[]): Part | undefined {
  const list = parts.filter((p) => p.n >= MIN_JUDGED).sort((a, b) => a.rate - b.rate);
  if (list.length < 2) return list[0] && list[0].rate < 0.7 ? list[0] : undefined;
  const [worst, best] = [list[0], list.at(-1)!];
  return worst.rate < 0.7 || (worst.rate < 0.85 && best.rate - worst.rate >= 0.1) ? worst : undefined;
}

/** keeps the closing quote and the particle after it on one line */
const JOIN = '\u2060';
/** "‘바뀐 직후’에", "‘많을 때’", "‘버스’에서" */
const at = (label: string): string => `‘${label}’${JOIN}${/때(\(.*\))?$/.test(label) ? '' : /직후$/.test(label) ? '에' : '에서'}`;

/** One sentence on what goes wrong often and what goes well; nothing when there are too few answers. */
export function partWords(parts: Part[]): string | undefined {
  const judged = parts.filter((p) => p.n >= MIN_JUDGED);
  if (!judged.length) return undefined;
  const weak = weakest(parts);
  const best = judged.reduce((a, b) => (b.rate > a.rate ? b : a));
  if (!weak) return judged.every((p) => p.rate >= 0.85) ? '모두 고르게 잘 맞혀요.' : judged.length > 1 ? '크게 약한 곳 없이 고른 편이에요.' : undefined;
  const say = `${at(weak.label)} ${weak.rate < 0.7 ? '자주 틀려요' : '조금 더 틀려요'}.`;
  return best.rate >= 0.85 && best !== weak ? `${say} ${withEnd(`‘${best.label}’${JOIN}`, '은', '는')} 잘 맞혀요.` : say;
}

// ---------------------------------------------------------------- 실전 over time
/** points in the chart */
export const TREND = 20;

/** The range of the chart: 100 % is always the top; counts and points start at 0. */
export function axis(unit: GameInfo['unit'], scores: number[]): { lo: number; hi: number } {
  if (unit === '%') return { lo: Math.max(0, Math.floor((Math.min(...scores) - 1) / 20) * 20), hi: 100 };
  const max = Math.max(1, ...scores);
  const step = 10 ** Math.floor(Math.log10(max));
  const hi = [1, 1.5, 2, 3, 4, 5, 6, 8, 10].map((k) => k * step).find((x) => x >= max && Number.isInteger(x)) ?? Math.ceil(max);
  return { lo: 0, hi };
}

/** The chart in one sentence, for the screen reader and under the picture. */
export function trendWords(info: GameInfo, all: GameResult[]): string {
  const best = Math.max(...all.map((r) => r.score));
  const head = `지금까지 ${all.length}번, 최고 ${formatScore(info, best)}`;
  if (all.length < 6) return `${head}.`;
  const mean = (xs: GameResult[]) => xs.reduce((s, r) => s + r.score, 0) / xs.length;
  const d = Math.round(mean(all.slice(-3)) - mean(all.slice(0, 3)));
  const by = `${Math.abs(d)}${info.unit === '%' ? '%p' : info.unit}`;
  // small differences are chance
  const small = info.unit === '%' ? 3 : Math.max(1, best * 0.05);
  return Math.abs(d) < small ? `${head}. 처음과 비슷해요.` : `${head}. 최근 세 번이 처음 세 번보다 ${by} ${d > 0 ? '높아요' : '낮아요'}.`;
}
