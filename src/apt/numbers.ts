// Which numbers a question of a set has (pure). Whoever solves a question again may remember its answer: then it comes
// with other numbers, another answer and a solution that fits them (src/pack/twins.ts). The first time and in printed
// mock tests it is as printed.
import type { AptPrefs, AptRun, QState } from '../types/state';
import type { Library, LibQuestion } from '../pack/library';
import { gist, twinKeys, twinsAfter, withNumbers } from '../pack/twins';

export type Shelf = Pick<Library, 'questions' | 'twins'>;
type Records = Record<string, QState>;

/** The question as this set asks it; undefined = its pack or its numbers are not on this phone. */
export function asked(run: Pick<AptRun, 'twins'>, qid: string, lib: Shelf): LibQuestion | undefined {
  const q = lib.questions.get(qid);
  return q && withNumbers(q, lib.twins, run.twins?.[qid]);
}

/** Those of `qids` that show the same table or passage as this question, itself included. */
export function sameTable(qid: string, qids: readonly string[], lib: Shelf): string[] {
  const table = (id: string) => {
    const x = lib.questions.get(id);
    return x?.group && `${x.pack}/${x.group}`;
  };
  const at = table(qid);
  return at ? qids.filter((id) => table(id) === at) : [qid];
}

/**
 * The version whose turn it is for a question and those beside it on the same table: they show one table, so they get one
 * version. It is the one that none of them has had for the longest time, but not one with the answer that was right the
 * last time.
 */
export function newNumbers(qid: string, table: readonly string[], q: Records, lib: Shelf): number {
  const mine = twinKeys(lib.twins, qid);
  // versions belong together when they have the same key; whatever does not fit goes its own way
  const ids = table.filter((id) => id !== qid && q[id] && twinKeys(lib.twins, id).some((key) => mine.includes(key)));
  const last = (id: string) => q[id]?.twin ?? q[id]?.past;
  const orders = [qid, ...ids].filter(last).map((id) => twinsAfter(lib.twins, id, last(id)));
  const waits = (key: number) => Math.max(...orders.map((o) => o.indexOf(key)));
  const list = orders.length ? [...mine].sort((a, b) => waits(a) - waits(b)) : mine;
  const right = (id: string, key: number | undefined) => {
    const x = withNumbers(lib.questions.get(id)!, lib.twins, key);
    return x && gist(JSON.stringify(x.choices[x.answer - 1]));
  };
  return list.find((key) => ![qid, ...ids].some((id) => q[id] && right(id, key) === right(id, q[id].twin))) ?? list[0] ?? 0;
}

/** A question that was met before gets new numbers, and so do those of the set that show the same table. */
export function freshNumbers(qids: readonly string[], q: Records, lib: Shelf): Record<string, number> {
  const out: Record<string, number> = {};
  const can = qids.filter((id) => twinKeys(lib.twins, id).length);
  for (const id of can) {
    const table = sameTable(id, can, lib);
    if (table.some((x) => q[x])) out[id] = newNumbers(id, table, q, lib);
  }
  return out;
}

/** Will this question have other numbers the next time? */
export const willChange = (qid: string, prefs: Pick<AptPrefs, 'numbers'>, lib: Shelf): boolean => prefs.numbers === 'new' && twinKeys(lib.twins, qid).length > 0;
