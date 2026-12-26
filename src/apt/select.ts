// Which questions go into a set (pure). Questions that share a passage or table stay together.
import type { AptPrefs, AptRun, DayKey, QState, SetSpec } from '../types/state';
import type { Library, LibQuestion } from '../pack/library';
import { inReview, isDue, record } from '../lib/review';
import { asked, type Shelf } from './numbers';

type Lib = Pick<Library, 'questions' | 'byType'>;
interface Records {
  q: Record<string, QState>;
  marks: Record<string, number>;
}

/**
 * The records as they are once the answers of an unfinished set are booked. Starting a new set books them first
 * (beginRun), so a set drawn from the plain records would ask the same questions again.
 */
export function withRun(q: Records['q'], run: AptRun | null, lib: Shelf, today: DayKey): Records['q'] {
  if (!run || run.done) return q;
  let next = q;
  for (const id of run.qids) {
    const a = run.answers[id];
    const x = asked(run, id, lib);
    if (!x || typeof a?.pick !== 'number' || a.ok !== undefined) continue;
    if (next === q) next = { ...q };
    next[id] = record(q[id], { ok: a.pick === x.answer, pick: a.pick, sec: a.sec, at: run.startedAt, twin: x.twin }, today);
  }
  return next;
}

/** All questions a spec allows, in printed order. */
export function pool(spec: SetSpec, lib: Lib, { q, marks }: Records, today: DayKey): LibQuestion[] {
  const out: LibQuestion[] = [];
  for (const type of spec.types ?? lib.byType.keys()) {
    for (const id of lib.byType.get(type) ?? []) {
      const x = lib.questions.get(id);
      if (!x) continue;
      if (spec.subs?.length && !spec.subs.includes(x.sub ?? '')) continue;
      if (spec.packs?.length && !spec.packs.includes(x.pack)) continue;
      const r = q[id];
      if (spec.status === 'new' && r) continue;
      if (spec.status === 'wrong' && !inReview(r)) continue;
      if (spec.status === 'due' && !isDue(r, today)) continue;
      if (spec.status === 'marked' && !marks[id]) continue;
      out.push(x);
    }
  }
  return out;
}

/** Neighbours with the same passage or table form one block. */
function blocks(qs: readonly LibQuestion[]): LibQuestion[][] {
  const out: LibQuestion[][] = [];
  const open = new Map<string, LibQuestion[]>();
  for (const x of qs) {
    const key = x.group && `${x.pack}/${x.group}`;
    const have = key ? open.get(key) : undefined;
    if (have) have.push(x);
    else {
      const b = [x];
      out.push(b);
      if (key) open.set(key, b);
    }
  }
  return out;
}

function shuffled<T>(list: readonly T[], rand: () => number): T[] {
  const a = list.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** Fills up to `count`; a block may push the set over it by one question, never more (unless nothing else is left). */
function fill(into: LibQuestion[][], from: readonly LibQuestion[][], count: number): void {
  let n = into.reduce((s, b) => s + b.length, 0);
  const tooBig: LibQuestion[][] = [];
  for (const b of from) {
    if (n >= count) return;
    if (n + b.length > count + 1) {
      tooBig.push(b);
      continue;
    }
    into.push(b);
    n += b.length;
  }
  // only large blocks are left: a part of one is still solvable, its data is shown with every question
  for (const b of tooBig) {
    if (n >= count) return;
    into.push(b.slice(0, count - n));
    n = count;
  }
}

/** share of a 'smart' set that may be 오답 복습 while there are new questions */
const DUE_SHARE = 0.4;

/** One of each in turn: A1 B1 C1 A2 B2 … */
function inTurn<T>(lanes: readonly T[][]): T[] {
  const out: T[] = [];
  for (let i = 0; lanes.some((l) => i < l.length); i++) for (const l of lanes) if (i < l.length) out.push(l[i]);
  return out;
}

/**
 * Printed order: unseen questions first, then round and round, each time from the one that rested longest.
 * Several types take turns, beginning with the one that rested longest: each goes on where it stopped.
 */
function bookOrder(all: readonly LibQuestion[], q: Records['q']): { unseen: LibQuestion[][]; seen: LibQuestion[][] } {
  const at = (b: readonly LibQuestion[]) => Math.max(...b.map((x) => q[x.id]?.at ?? 0));
  const byType = new Map<string, LibQuestion[]>();
  for (const x of all) byType.set(x.type, [...(byType.get(x.type) ?? []), x]);
  const lanes = [...byType.values()].map((xs) => ({ xs, at: at(xs) })).sort((a, b) => a.at - b.at);
  const unseen = lanes.map(({ xs }) => blocks(xs.filter((x) => !q[x.id])));
  const seen = lanes.map(({ xs }) => {
    const list = blocks(xs.filter((x) => q[x.id]));
    const start = list.reduce((min, b, i) => (at(b) < at(list[min]) ? i : min), 0);
    return [...list.slice(start), ...list.slice(0, start)];
  });
  return { unseen: inTurn(unseen), seen: inTurn(seen) };
}

/**
 * The question ids of a new set.
 * smart: due reviews (at most 40 % while there are unseen questions), then unseen ones, then the rest of the due
 *        ones, then the ones answered wrong or long ago; mixed order
 * random: anything · book: see bookOrder
 */
export function drawSet(spec: SetSpec, prefs: Pick<AptPrefs, 'count' | 'order'>, lib: Lib, rec: Records, today: DayKey, rand: () => number = Math.random): string[] {
  const all = pool(spec, lib, rec, today);
  const { count } = prefs;
  const ids = (b: readonly LibQuestion[][]) => b.flat().map((x) => x.id);
  if (all.length <= count) return ids(prefs.order === 'book' ? blocks(all) : shuffled(blocks(all), rand));

  const set: LibQuestion[][] = [];
  if (prefs.order === 'book') {
    const { unseen, seen } = bookOrder(all, rec.q);
    fill(set, unseen, count);
    fill(set, seen, count);
    return ids(set);
  }
  if (prefs.order === 'random') {
    fill(set, shuffled(blocks(all), rand), count);
    return ids(set);
  }
  const due = all.filter((x) => isDue(rec.q[x.id], today)).sort((a, b) => rec.q[a.id].due!.localeCompare(rec.q[b.id].due!));
  fill(set, due.map((x) => [x]), Math.max(1, Math.round(count * DUE_SHARE)));
  fill(set, shuffled(blocks(all.filter((x) => !rec.q[x.id])), rand), count);
  const used = new Set(ids(set));
  const now = new Set(due);
  const old = all
    .filter((x) => rec.q[x.id] && !used.has(x.id))
    .sort((a, b) => +now.has(b) - +now.has(a) || rec.q[a.id].last - rec.q[b.id].last || rec.q[a.id].at - rec.q[b.id].at);
  fill(set, old.map((x) => [x]), count);
  // reviews were drawn one by one: those with the same passage come together again
  const chosen = new Set(ids(set));
  return ids(shuffled(blocks(all.filter((x) => chosen.has(x.id))), rand));
}
