// What the player and the result show, worked out from the set (pure).
import type { AptRun, DayKey, ExamResult, QState, RunAnswer } from '../../types/state';
import type { LibQuestion } from '../../pack/library';
import { diffDays } from '../../lib/dates';
import { koDuration } from '../../lib/platform';

type Known = Pick<ReadonlyMap<string, LibQuestion>, 'has'>;

/** marked and recorded */
export const isBooked = (a: RunAnswer | undefined): boolean => a?.ok !== undefined;
/** a choice or 모르겠어요 is on record */
export const isAnswered = (a: RunAnswer | undefined): boolean => typeof a?.pick === 'number';

/**
 * 'now' mode: the next question without a solution, forward first, then the ones that were jumped over.
 * Questions whose pack is gone cannot be answered and are passed over. null = nothing left.
 */
export function nextOpen(run: Pick<AptRun, 'qids' | 'answers' | 'i'>, known: Known): number | null {
  const n = run.qids.length;
  for (let k = 1; k <= n; k++) {
    const i = (run.i + k) % n;
    const id = run.qids[i];
    if (i !== run.i && known.has(id) && !isBooked(run.answers[id])) return i;
  }
  return null;
}

/** Questions that can still be answered. */
export const openIds = (run: Pick<AptRun, 'qids' | 'answers'>, known: Known): string[] => run.qids.filter((id) => known.has(id) && !isAnswered(run.answers[id]));

export type Mark = 'ok' | 'bad' | 'dunno' | 'open';
export const markOf = (a: RunAnswer | undefined): Mark => (a?.ok ? 'ok' : !isAnswered(a) || !isBooked(a) ? 'open' : a!.pick === 0 ? 'dunno' : 'bad');

export interface ResultRow {
  qid: string;
  mark: Mark;
  sec: number;
  target: number;
  /** length of the time bar, 0..1; the target is at one half */
  bar: number;
}
export interface TypeRow {
  id: string;
  name: string;
  ok: number;
  n: number;
  /** average seconds of the ones with a choice, null = none */
  sec: number | null;
}
export interface Summary {
  ok: number;
  /** the score is "ok of outOf": all questions of a test, only the answered ones of a set with solutions */
  outOf: number;
  answered: number;
  total: number;
  /** average seconds and average target of the questions with a choice, null = none */
  avg: number | null;
  target: number | null;
  rows: ResultRow[];
  types: TypeRow[];
  /** not answered right, still on this phone */
  again: string[];
}

/** with a choice of the learner: 모르겠어요 after a second is no fast answer */
const chosen = (r: ResultRow) => r.mark === 'ok' || r.mark === 'bad';
const mean = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null);

export function summarize(run: AptRun, questions: ReadonlyMap<string, LibQuestion>): Summary {
  const rows = run.qids.map((qid): ResultRow => {
    const a = run.answers[qid];
    const sec = a?.sec ?? 0;
    const target = questions.get(qid)?.area.sec ?? 60;
    return { qid, mark: markOf(a), sec, target, bar: Math.min(1, sec / (target * 2)) };
  });
  const done = rows.filter((r) => r.mark !== 'open');
  const tried = done.filter(chosen);
  const ok = done.filter((r) => r.mark === 'ok').length;
  const types = new Map<string, TypeRow & { secs: number[] }>();
  for (const r of rows) {
    const q = questions.get(r.qid);
    if (!q) continue;
    const t = types.get(q.type) ?? { id: q.type, name: q.typeInfo.name, ok: 0, n: 0, sec: null, secs: [] };
    types.set(q.type, t);
    t.n++;
    if (r.mark === 'ok') t.ok++;
    if (chosen(r)) t.secs.push(r.sec);
  }
  const whole = !!run.examId || run.prefs.feedback === 'end';
  return {
    ok,
    outOf: whole ? rows.length : done.length,
    answered: done.length,
    total: rows.length,
    avg: mean(tried.map((r) => r.sec)),
    target: mean(tried.map((r) => r.target)),
    rows,
    types: [...types.values()].map(({ secs, ...t }) => ({ ...t, sec: mean(secs) })),
    again: rows.filter((r) => r.mark !== 'ok' && questions.has(r.qid)).map((r) => r.qid),
  };
}

/** The button for the questions that are not right yet. */
export function againText({ again, rows }: Pick<Summary, 'again' | 'rows'>): string {
  const open = rows.filter((r) => r.mark === 'open' && again.includes(r.qid)).length;
  return !open ? '틀린 문제 다시' : open === again.length ? '안 푼 문제 풀기' : '틀린 문제와 안 푼 문제';
}

/** Time against the target: "목표보다 12초 빨라요". */
export function against(sec: number, target: number): string {
  const d = Math.round(sec) - Math.round(target);
  if (Math.abs(d) < 3) return '목표 시간과 비슷해요';
  return d < 0 ? `목표보다 ${koDuration(-d)} 빨라요` : `목표보다 ${koDuration(d)} 더 걸렸어요`;
}

/** When a question returns in 오답 복습, and whether with other numbers; '' = it does not return. */
export function backText(q: Pick<QState, 'due'> | undefined, today: DayKey, changed = false): string {
  if (!q?.due) return '';
  const d = diffDays(today, q.due);
  const how = changed ? '숫자를 바꿔서 ' : '';
  return d <= 0 ? `오늘 복습에 ${how}나와요` : `${d === 1 ? '내일' : `${d}일 뒤`} 복습에 ${how}다시 나와요`;
}

/** Earlier results of a printed mock test, newest first; `current` = this set's own result is the last one. */
export function earlier(results: readonly ExamResult[] | undefined, startedAt: number, max = 3): ExamResult[] {
  return (results ?? []).filter((r) => r.at < startedAt).slice(-max).reverse();
}

/** "지난번보다 2문제 더 맞혔어요" */
export function comparison(ok: number, before: ExamResult | undefined): string {
  if (!before) return '';
  const d = ok - before.ok;
  return d > 0 ? `지난번보다 ${d}문제 더 맞혔어요.` : d < 0 ? `지난번에는 ${before.ok}문제를 맞혔어요.` : '지난번과 점수가 같아요.';
}

export interface View {
  /** visible part of the page between the top bar and the action bar */
  top: number;
  bottom: number;
}
/**
 * How far to scroll after an answer so that the verdict comes up from below: no further than needed, and the
 * choices that got a colour stay in view as long as the first line of the verdict is still visible.
 */
export function revealBy(view: View, choicesTop: number, verdict: View): number {
  const need = verdict.bottom - view.bottom;
  if (need <= 0) return 0;
  const line = verdict.top + 48 - view.bottom;
  return Math.max(0, Math.min(need, Math.max(choicesTop - view.top, line)));
}
