// The set being solved: every change of state.run goes through here. An answer is recorded once — at 확인 in
// 'now' mode, when the set is handed in in 'end' mode — together with its XP, in one synchronous step.
// Callers write to disk with `void persistNow()` right after booking.
import type { AptPrefs, AptRun, SetSpec, StreakEvent } from '../types/state';
import { useStore } from '../state/store';
import { useLibrary } from '../pack/library';
import { twinKeys } from '../pack/twins';
import { dayKey, studyDayNum } from '../lib/dates';
import { uid } from '../lib/id';
import { XP } from '../lib/gamify';
import { nextFood } from '../pet/foods';
import { asked, freshNumbers, newNumbers, sameTable } from './numbers';

export interface RunInit {
  title: string;
  /** hash route to go back to */
  from: string;
  qids: string[];
  prefs?: Partial<AptPrefs>;
  spec?: SetSpec;
  examId?: string;
  /** seconds; default = target time of all questions */
  limit?: number;
}

/** Target seconds of the real test for one question. */
export const targetSec = (qid: string): number => useLibrary.getState().questions.get(qid)?.area.sec ?? 60;

const answered = (run: AptRun): string[] => run.qids.filter((id) => typeof run.answers[id]?.pick === 'number');
export const answeredCount = (run: AptRun): number => answered(run).length;
export const rightCount = (run: AptRun): number => run.qids.filter((id) => run.answers[id]?.ok).length;

/** Answers that cannot be marked now because their pack is gone; handing the set in drops them. */
export const unmarkable = (run: AptRun): number => answered(run).filter((id) => run.answers[id].ok === undefined && !asked(run, id, useLibrary.getState())).length;

/** Replaces state.run; an unfinished set is handed in first, with whatever was answered. */
export function beginRun(init: RunInit): void {
  const { run, setRun, settings } = useStore.getState();
  if (run && !run.done) finishRun();
  const prefs = { ...settings.apt, ...init.prefs };
  // with the records as they are now that the last set is booked
  const twins = init.examId || prefs.numbers === 'book' ? {} : freshNumbers(init.qids, useStore.getState().q, useLibrary.getState());
  setRun({
    id: uid('r'),
    title: init.title,
    from: init.from,
    qids: init.qids,
    i: 0,
    answers: {},
    prefs,
    ...(Object.keys(twins).length && { twins }),
    limit: Math.round(init.limit ?? init.qids.reduce((n, id) => n + targetSec(id), 0)),
    used: 0,
    startedAt: Date.now(),
    ...(init.spec && { spec: init.spec }),
    ...(init.examId && { examId: init.examId }),
    xp: 0,
    events: [],
  });
}

function patchAnswer(qid: string, patch: Partial<AptRun['answers'][string]>): void {
  const { run, patchRun } = useStore.getState();
  if (!run) return;
  const have = run.answers[qid] ?? { pick: null, sec: 0 };
  patchRun({ answers: { ...run.answers, [qid]: { ...have, ...patch } } });
}

/** Time spent on a question (and on the set) since the last call. */
export function addTime(qid: string, sec: number): void {
  const { run, patchRun } = useStore.getState();
  if (!run || run.done || sec <= 0) return;
  if (run.answers[qid]?.ok === undefined) patchAnswer(qid, { sec: (run.answers[qid]?.sec ?? 0) + sec });
  patchRun({ used: run.used + sec });
}

/** 'end' mode: choose or change an answer; null takes it back. */
export function setPick(qid: string, pick: number | null): void {
  if (useStore.getState().run?.answers[qid]?.ok === undefined) patchAnswer(qid, { pick });
}

/** Another version of a question that is not marked yet (0 = as printed); what was chosen before goes with its numbers. */
export function setNumbers(qid: string, twin: number): void {
  const { run, patchRun } = useStore.getState();
  if (!run || run.done || run.answers[qid]?.ok !== undefined) return;
  const { [qid]: _, ...rest } = run.twins ?? {};
  patchRun({ twins: twin ? { ...rest, [qid]: twin } : rest });
  patchAnswer(qid, { pick: null });
}

const unanswered = (run: AptRun, qid: string) => (run.answers[qid]?.pick ?? null) === null;

/** To the numbers of the book, or away from them. Questions on the same table go along while they have no answer: a set
 *  shows one table. */
export function swapNumbers(qid: string): void {
  const { run, q } = useStore.getState();
  const lib = useLibrary.getState();
  if (!run) return;
  const table = sameTable(qid, run.qids, lib).filter((id) => twinKeys(lib.twins, id).length);
  const along = table.filter((id) => id === qid || unanswered(run, id));
  const shown = table.filter((id) => !along.includes(id)).map((id) => run.twins?.[id] ?? 0);
  for (const id of along) {
    const as = shown.find((key) => twinKeys(lib.twins, id).includes(key));
    setNumbers(id, run.twins?.[qid] ? 0 : (as ?? newNumbers(id, along, q, lib)));
  }
}

/** A file that arrived while the set was open may have replaced numbers that the set uses: a question without an answer
 *  gets others. */
export function replaceLostNumbers(): void {
  const { run, q } = useStore.getState();
  const lib = useLibrary.getState();
  if (!run || run.done) return;
  const lost = run.qids.filter((id) => run.twins?.[id] && lib.questions.has(id) && !twinKeys(lib.twins, id).includes(run.twins[id]) && unanswered(run, id));
  for (const id of lost) setNumbers(id, newNumbers(id, sameTable(id, lost, lib), q, lib));
}

export const goTo = (i: number): void => {
  const { run, patchRun } = useStore.getState();
  if (run) patchRun({ i: Math.max(0, Math.min(run.qids.length - 1, i)) });
};

/** Marks and records one answer; a second call for the same question does nothing. */
function book(qid: string): void {
  const s = useStore.getState();
  const a = s.run?.answers[qid];
  if (!s.run || !a || a.ok !== undefined || a.pick === null) return;
  const q = asked(s.run, qid, useLibrary.getState());
  if (!q) return; // the pack was removed while the set was open
  const ok = a.pick === q.answer;
  const now = Date.now();
  const today = dayKey(now);
  const prev = s.q[qid];
  const again = prev?.last === 1 && dayKey(prev.at) === today;
  const xp = ok ? (again ? 1 : XP.aptOk + (prev?.last === 0 ? XP.fixed : 0)) : a.pick === 0 && a.sec < 5 ? 0 : XP.aptTry;
  s.recordQuestion(qid, { ok, pick: a.pick, sec: a.sec, at: now, twin: q.twin });
  const events = s.recordActivity({ module: 'apt', xp, seconds: a.sec, n: 1, ok: ok ? 1 : 0 });
  patchAnswer(qid, { ok });
  note(xp, events);
}

function note(xp: number, events: StreakEvent[]): void {
  const { run, patchRun } = useStore.getState();
  if (run) patchRun({ xp: run.xp + xp, events: [...run.events, ...events] });
}

function bookAll(): void {
  const { run } = useStore.getState();
  if (run) for (const id of answered(run)) book(id);
}

/** 'now' mode, 확인 (pick 1-based) or 모르겠어요 (0): marks the answer and returns whether it was right. */
export function answerNow(qid: string, pick: number): boolean {
  setPick(qid, pick);
  book(qid);
  return useStore.getState().run?.answers[qid]?.ok === true;
}

/** Hands the set in: records what is left, adds the bonus and the snack, shows the result (run.done). */
export function finishRun(): void {
  bookAll();
  const s = useStore.getState();
  const { run } = s;
  if (!run || run.done) return;
  // only what was marked counts: answers to questions without a pack are no result
  const n = run.qids.filter((id) => run.answers[id]?.ok !== undefined).length;
  if (n) {
    const day = studyDayNum();
    const food = nextFood(s.stats.days[dayKey()]?.foods ?? [], day);
    const xp = n >= 5 ? XP.aptSet : 0;
    note(xp, s.recordActivity({ module: 'apt', xp, food }));
    s.patchRun({ food });
  }
  if (run.examId && n) s.addExam(run.examId, { at: Date.now(), ok: rightCount(run), answered: n, n: run.qids.length, sec: Math.round(run.used) });
  s.patchRun({ done: true });
}

/** Leaves the result, or drops an untouched set. */
export const clearRun = (): void => useStore.getState().setRun(null);
