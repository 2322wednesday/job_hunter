// Twins: a question with other numbers, for solving it again when its answer is still in the memory (docs/TWINS.md).
// One file for all books, written by scripts/pack/twins.mjs: the words once, with holes, and the values of every
// version. Also used by that script, so: explicit .ts imports, erasable TypeScript only.
import type { Block, ChartOf, Choice, Question, Quick } from '../types/question.ts';
import { PackError } from './format.ts';

/** What a version replaces. */
export interface TwinText {
  stem: string;
  body?: Block[];
  /** the passage or table shared with other questions */
  shared?: Block[];
  choices: string[];
  /** the choices as charts, where the book has pictures of charts; `choices` then says the same in words */
  graphs?: ChartOf[];
  sol: Block[];
  tip?: Block[];
  fix?: string;
  note?: string;
  /** no part of what a version is known by: an answer stays with its numbers when their quick solution is corrected */
  quick?: Quick;
}

/** Versions whose texts differ only in their numbers. */
export interface TwinForm {
  /** TwinText as JSON; ⟦0⟧ stands for the first value of a row */
  t: string;
  /** key of the version (keyOf), right choice (1-based), its turn (0, 1, …), values */
  rows: [number, number, number, ...string[]][];
  /** kept from an earlier file, because an answer or a report hangs on it: still shown, not asked again */
  old?: true;
}

export interface TwinFile {
  format: 'jobhunter.twins.v1';
  id: typeof TWINS_ID;
  version: number;
  title: string;
  /** question id → its versions */
  questions: Record<string, TwinForm[]>;
  /** question id → the quick solution with the printed numbers */
  quick?: Record<string, Quick>;
}

/** stands beside the ids of the packs in the list of the repository */
export const TWINS_ID = 'twins';

export type Twins = ReadonlyMap<string, readonly TwinForm[]>;
export const NO_TWINS: Twins = new Map();

/**
 * The number under which a version is remembered (run.twins, QState.twin), made from its words: it stays when the file
 * is built again, and whatever is changed gets another one. So an answer is never held against other numbers than
 * those the learner saw. 0 = as printed.
 */
export function keyOf(text: string): number {
  let h = 0x811c9dc5; // FNV-1a
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 0x01000193);
  return h >>> 0 || 1;
}

const HOLE = /⟦(\d+)⟧/g;
/** a number as it is printed, with the particle that depends on it (5는, 6은), or the mark of a choice */
const VALUE = /[①-⑤]|\d+(?:(?:,|\{,\})\d{3})*(?:\.\d+)?(?:\$?(?:은|는|이|가|을|를|과|와|으로|로)(?=[\s,.)"\]]))?/g;

const read = (form: TwinForm, row: TwinForm['rows'][number]): TwinText => JSON.parse(form.t.replace(HOLE, (_, i) => String(row[3 + Number(i)]))) as TwinText;

/** Packs the versions of one question; they are asked in this order. */
export function packTwins(versions: readonly { key: number; answer: number; text: TwinText }[]): TwinForm[] {
  if (new Set(versions.map((v) => v.key)).size < versions.length) throw new Error('two versions have the same key');
  const groups = new Map<string, { head: [number, number, number]; x: string[] }[]>();
  for (const [turn, { key, answer, text }] of versions.entries()) {
    const json = JSON.stringify(text);
    if (json.includes('⟦')) throw new Error('a text holds the mark ⟦');
    const x: string[] = [];
    const t = json.replace(VALUE, (n) => `⟦${x.push(n) - 1}⟧`);
    groups.set(t, [...(groups.get(t) ?? []), { head: [key, answer, turn], x }]);
  }
  return [...groups].map(([text, rows]) => {
    // a value that is the same everywhere goes back into the words; equal columns are kept once
    const columns = new Map<string, number>();
    const kept: number[] = [];
    const t = text.replace(HOLE, (_, n) => {
      const c = Number(n);
      const col = rows.map((r) => r.x[c]);
      if (col.every((s) => s === col[0])) return col[0];
      const id = JSON.stringify(col);
      if (!columns.has(id)) columns.set(id, kept.push(c) - 1);
      return `⟦${columns.get(id)}⟧`;
    });
    return { t, rows: rows.map((r): TwinForm['rows'][number] => [...r.head, ...kept.map((c) => r.x[c])]) };
  });
}

const turns = (twins: Twins, qid: string, old: boolean) =>
  (twins.get(qid) ?? []).flatMap((f) => (!f.old || old ? f.rows.map(([key, , turn]) => ({ key, turn })) : [])).sort((a, b) => a.turn - b.turn);

/** The versions a question can be asked with, in order. */
export const twinKeys = (twins: Twins, qid: string): number[] => turns(twins, qid, false).map((x) => x.key);

/** The same versions, beginning with the one whose turn it is after `last`, also when that one has been corrected. The
 *  one that was longest ago stands first, `last` itself at the end. */
export function twinsAfter(twins: Twins, qid: string, last: number | undefined): number[] {
  const can = turns(twins, qid, false);
  const was = turns(twins, qid, true).find((x) => x.key === last)?.turn ?? -1;
  return [...can.filter((x) => x.turn > was), ...can.filter((x) => x.turn <= was)].map((x) => x.key);
}

/**
 * An answer as it stays in the memory. Of a statement that is what it says, not its numbers and directions: "…는 전년보다
 * 20% 이상 증가하였다" with 25% is the same answer again.
 */
export const gist = (answer: string): string =>
  (answer.match(/[가-힣]/g) ?? []).length < 12 ? answer : answer.replace(/\d+(?:[,.]\d+)*/g, '#').replace(/증가|감소|이상|이하|미만|초과|많|적|높|낮|크|작/g, '~');

/** The right choice of a question, as it stays in the memory. */
export function gistOf(q: Pick<Question, 'choices' | 'answer'>): string {
  const c: Choice = q.choices[q.answer - 1];
  return 't' in c ? gist(c.t) : c.alt; // of a chart it is the values
}

type Kept = Record<string, TwinForm[]>;

/** All versions on the phone: those of the file and those kept from earlier ones. */
export function shelfOf(have: { file: Pick<TwinFile, 'questions'>; kept?: Kept } | undefined): Map<string, readonly TwinForm[]> {
  const out = new Map<string, readonly TwinForm[]>(Object.entries(have?.file.questions ?? {}));
  for (const [id, forms] of Object.entries(have?.kept ?? {})) out.set(id, [...(out.get(id) ?? []), ...forms]);
  return out;
}

/** What a new file has no more of the versions in `used` (question, key), taken from those that were here before. */
export function keepUsed(used: Iterable<readonly [string, number]>, before: Twins, file: Pick<TwinFile, 'questions'>): Kept {
  const out: Kept = {};
  for (const [qid, key] of used) {
    const holds = (f: TwinForm) => f.rows.some((r) => r[0] === key);
    if ((file.questions[qid] ?? []).some(holds) || out[qid]?.some(holds)) continue;
    const form = before.get(qid)?.find(holds);
    if (form) (out[qid] ??= []).push({ t: form.t, rows: form.rows.filter((r) => r[0] === key), old: true });
  }
  return out;
}

/** by the row of the file, so that nothing is shown that the file does not hold any more */
const made = new WeakMap<Question, WeakMap<TwinForm['rows'][number], Question>>();

/**
 * The question with the numbers of version `key`; 0 or nothing = as printed. undefined: that version is not on this
 * phone. The same object every time, as long as the library is the same.
 */
export function withNumbers<Q extends Question & { shared?: Block[]; quick?: Quick; twin?: number; gone?: true }>(q: Q, twins: Twins, key: number | undefined): Q | undefined {
  if (!key) return q;
  for (const form of twins.get(q.id) ?? []) {
    const row = form.rows.find((r) => r[0] === key);
    if (!row) continue;
    const have = made.get(q)?.get(row);
    if (have) return have as Q;
    const { choices, graphs, ...text } = read(form, row);
    // nothing of the printed text stays beside the new one: it would show the old numbers
    const next: Q = { ...q, body: undefined, shared: undefined, tip: undefined, fix: undefined, note: undefined, quick: undefined, ...text, choices: choices.map((t, i) => (graphs ? { chart: graphs[i], alt: t } : { t })), answer: row[1], twin: key, ...(form.old && { gone: true as const }) };
    if (!made.has(q)) made.set(q, new WeakMap());
    made.get(q)!.set(row, next);
    return next;
  }
  return undefined;
}

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);

const isChart = (g: unknown): boolean => isObj(g) && g.k === 'chart' && Array.isArray(g.x) && Array.isArray(g.series) && g.series.length > 0 && g.series.every((s) => isObj(s) && Array.isArray(s.v) && s.v.length === (g.x as unknown[]).length);

const isTexts = (v: unknown, n?: number): boolean => Array.isArray(v) && v.every((x) => typeof x === 'string') && (n === undefined || v.length === n);
const isLever = (b: Record<string, unknown>): boolean => Array.isArray(b.ends) && b.ends.length === 2 && [...b.ends, b.mid].every((x) => isObj(x) && isTexts([x.n, x.v])) && isTexts(b.gaps, 2) && isTexts(b.parts, 2) && typeof b.at === 'number';

/** a quick solution that the app can draw */
const isQuick = (q: unknown): boolean =>
  isObj(q) &&
  isTexts(q.ways) &&
  Array.isArray(q.steps) &&
  q.steps.every((s) => typeof s === 'string' || (isObj(s) && typeof s.k === 'string' && (s.k !== 'lever' || isLever(s)))) &&
  (q.tests === undefined || (Array.isArray(q.tests) && q.tests.every((t) => isObj(t) && isTexts([t.m, t.t]) && typeof t.ok === 'boolean')));

const sound = (t: TwinText, answer: number): boolean =>
  typeof t.stem === 'string' &&
  Array.isArray(t.sol) &&
  t.choices.length >= 2 &&
  t.choices.every((c) => typeof c === 'string') &&
  (t.quick === undefined || isQuick(t.quick)) &&
  (t.graphs === undefined || (Array.isArray(t.graphs) && t.graphs.length === t.choices.length && t.graphs.every(isChart))) &&
  Number.isInteger(answer) &&
  answer >= 1 &&
  answer <= t.choices.length;

/** Do these first bytes begin a file of twins? */
export const isTwinStart = (head: Uint8Array): boolean => new TextDecoder().decode(head.subarray(0, 80)).startsWith('{"format":"jobhunter.twins.');

/** Checks a file completely (one bad version would keep a question from opening); throws PackError with a message for
 *  the learner. */
export function decodeTwins(buf: ArrayBuffer): TwinFile {
  const broken = new PackError('숫자 바꾼 문제와 속산 풀이가 든 파일이 깨졌어요. 다시 받아 주세요.');
  let raw: unknown;
  try {
    raw = JSON.parse(new TextDecoder().decode(buf));
  } catch {
    throw broken;
  }
  if (!isObj(raw) || typeof raw.format !== 'string') throw broken;
  if (raw.format !== 'jobhunter.twins.v1') throw new PackError('이 파일은 더 새로운 앱이 필요해요. 오늘 화면에서 앱을 업데이트한 뒤 다시 받아 주세요.');
  if (raw.id !== TWINS_ID || !Number.isInteger(raw.version) || typeof raw.title !== 'string' || !isObj(raw.questions)) throw broken;
  const file = raw as unknown as TwinFile;
  try {
    for (const forms of Object.values(file.questions)) {
      for (const form of forms) for (const row of form.rows) if (!row.slice(0, 3).every(Number.isInteger) || row[0] < 1 || !sound(read(form, row), row[1])) throw broken;
    }
  } catch {
    throw broken;
  }
  if (raw.quick !== undefined && !(isObj(raw.quick) && Object.values(raw.quick).every(isQuick))) throw broken;
  return file;
}
