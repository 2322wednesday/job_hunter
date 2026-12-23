// How the learner does per type (pure). "seen" = answered at least once; accuracy and time count the first answer to
// each question: 오답 복습 turns every mistake into a quick right answer within days, and would push the last ones
// towards 100 % and a few seconds.
import type { AreaInfo, TypeInfo } from '../types/question';
import type { DayKey, QState } from '../types/state';
import type { Library } from '../pack/library';
import { dayKey, diffDays } from '../lib/dates';
import { atFirst, inReview, isDue } from '../lib/review';

export interface TypeStat {
  total: number;
  seen: number;
  /** right at first sight */
  ok: number;
  /** wrong at first sight, but the last answer was right */
  fixed: number;
  /** answered more than once: from then on the list below shows something else than the figures */
  again: number;
  /** mistakes: 1 while the last answer is wrong, one half once it was put right (the solution was known by then) */
  missed: number;
  /** in 오답 복습, and due today */
  wrong: number;
  due: number;
  /** average seconds of the first answers, without 모르겠어요 if there are others; null = nothing answered */
  sec: number | null;
  /** last time any of them was answered (epoch ms), 0 = never */
  at: number;
  /** answered on this study day */
  today: number;
}

export function statOf(ids: Iterable<string>, q: Record<string, QState>, today: DayKey): TypeStat {
  const s: TypeStat = { total: 0, seen: 0, ok: 0, fixed: 0, again: 0, missed: 0, wrong: 0, due: 0, sec: null, at: 0, today: 0 };
  let [sec, picked, all] = [0, 0, 0];
  for (const id of ids) {
    s.total++;
    const r = q[id];
    if (!r) continue;
    s.seen++;
    if (atFirst(r)) s.ok++;
    else s.fixed += r.last;
    if (r.n > 1) s.again++;
    s.missed += !r.last ? 1 : r.ok < r.n ? 0.5 : 0;
    if (dayKey(r.at) === today) s.today++;
    const t = r.firstSec ?? r.sec;
    all += t;
    if (r.firstPick ?? r.pick) {
      sec += t;
      picked++;
    }
    s.at = Math.max(s.at, r.at);
    if (inReview(r)) s.wrong++;
    if (isDue(r, today)) s.due++;
  }
  if (s.seen) s.sec = Math.round(picked ? sec / picked : all / s.seen);
  return s;
}

/** 0..1, null = nothing answered yet */
export const accuracy = (s: TypeStat): number | null => (s.seen ? s.ok / s.seen : null);

/** Error rate for suggestions, pulled towards one half while there are only a few answers. */
export const weakness = (s: TypeStat): number => (s.missed + 1) / (s.seen + 2);

/** Fewer answers than this say little about a type; as many on one day are its share of the day. */
export const ENOUGH = 5;
/** days without a type until it has rested */
export const RESTED = 7;

export interface Suggestion {
  type: TypeInfo;
  area: AreaInfo;
  stat: TypeStat;
  /** weak = many mistakes · new = never tried · rest = not practised for a long time */
  why: 'weak' | 'new' | 'rest';
}

/** Types worth practising next, best first, at most one per reason and never the same type twice. */
export function suggestTypes(lib: Pick<Library, 'areas' | 'byType'>, q: Record<string, QState>, today: DayKey, exams?: readonly string[]): Suggestion[] {
  const all = lib.areas
    .filter((a) => !exams?.length || exams.includes(a.exam))
    .flatMap((area) => area.types.map((type) => ({ area, type, stat: statOf(lib.byType.get(type.id) ?? [], q, today) })))
    .filter((x) => x.stat.total > 0);
  type Item = (typeof all)[number];
  const out: Suggestion[] = [];
  const take = (why: Suggestion['why'], x: Item | undefined) => {
    if (x && !out.some((o) => o.type.id === x.type.id)) out.push({ ...x, why });
  };

  // solved to the end and nothing due: its mistakes come back on their own day
  const open = (s: TypeStat) => s.seen < s.total || s.due > 0;
  const weak = all.filter((x) => x.stat.seen >= ENOUGH && open(x.stat) && weakness(x.stat) > 0.35).sort((a, b) => weakness(b.stat) - weakness(a.stat))[0];
  // one set of it a day: the others need their turn, too
  if (weak && weak.stat.today < ENOUGH) take('weak', weak);

  // the areas take turns, so that none waits until every type of those before it was tried
  const tried = (x: Item) => all.filter((y) => y.area.id === x.area.id && y.stat.seen).length;
  take('new', all.filter((x) => !x.stat.seen).sort((a, b) => tried(a) - tried(b))[0]);

  const gap = (x: Item) => diffDays(dayKey(x.stat.at), today);
  // a type with many open questions comes round more often than one with a few
  const need = (x: Item) => gap(x) * Math.sqrt(x.stat.total - x.stat.seen + 1);
  const seen = all.filter((x) => x.stat.seen).sort((a, b) => a.stat.at - b.stat.at);
  const left = seen.some((x) => open(x.stat)) ? seen.filter((x) => open(x.stat)) : seen;
  const rested = left.filter((x) => x !== weak && gap(x) >= RESTED).sort((a, b) => need(b) - need(a));
  take('rest', rested[0] ?? (out.length ? undefined : left[0]));
  return out;
}
