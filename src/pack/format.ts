// The .jhpack container: a question pack with its pictures in one file.
//   "JHPK1\n" · uint32 LE length of the JSON · JSON (types/question.ts Pack) · pictures, back to back
// Written by scripts/pack/build.mjs, read on the phone. Pure (no DOM, no storage).
import type { Block, Cell, Choice, Pack, Question, TableOf } from '../types/question';

export const MAGIC = 'JHPK1\n';
const HEAD = MAGIC.length + 4;

export class PackError extends Error {}

export function encodePack(pack: Pack, binary: Uint8Array): Uint8Array {
  const json = new TextEncoder().encode(JSON.stringify(pack));
  const out = new Uint8Array(HEAD + json.length + binary.length);
  out.set(new TextEncoder().encode(MAGIC), 0);
  new DataView(out.buffer).setUint32(MAGIC.length, json.length, true);
  out.set(json, HEAD);
  out.set(binary, HEAD + json.length);
  return out;
}

/** Do these first bytes begin a pack? Asked before a big file is read as a whole. */
export const isPackStart = (head: Uint8Array): boolean => new TextDecoder().decode(head.subarray(0, MAGIC.length)) === MAGIC;

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);

const has = (o: unknown, ...keys: string[]): boolean => isObj(o) && keys.every((k) => typeof o[k] === 'string');
const isSize = (v: unknown): boolean => Number.isInteger(v) && (v as number) >= 0;

/** What the library needs to read a pack. One bad pack on the phone would hide all the others. */
const sound = (p: Record<string, unknown>): boolean =>
  has(p, 'id', 'title', 'short') &&
  Number.isInteger(p.version) &&
  Array.isArray(p.areas) &&
  p.areas.every((a) => has(a, 'id', 'exam', 'name') && Array.isArray(a.types) && a.types.every((t: unknown) => has(t, 'id', 'name'))) &&
  Array.isArray(p.questions) &&
  p.questions.every((q) => has(q, 'id', 'type', 'stem') && isObj(q.src) && Array.isArray(q.choices) && Array.isArray(q.sol)) &&
  isObj(p.assets) &&
  Object.values(p.assets).every((a) => isObj(a) && isSize(a.o) && isSize(a.l));

/** Checks everything the app relies on; throws PackError with a message for the learner. */
export function decodePack(buf: ArrayBuffer): { pack: Pack; asset(id: string): ArrayBuffer | undefined } {
  if (buf.byteLength < HEAD || !isPackStart(new Uint8Array(buf, 0, HEAD))) {
    throw new PackError('Job Hunter 문제팩 파일(.jhpack)이 아니에요.');
  }
  const len = new DataView(buf).getUint32(MAGIC.length, true);
  if (HEAD + len > buf.byteLength) throw new PackError('문제팩 파일이 중간에 잘렸어요. 다시 받아 주세요.');
  let raw: unknown;
  try {
    raw = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, HEAD, len)));
  } catch {
    throw new PackError('문제팩 내용이 깨졌어요. 다시 받아 주세요.');
  }
  // first: a newer format may look different in every other respect
  if (isObj(raw) && typeof raw.format === 'string' && raw.format !== 'jobhunter.pack.v1') {
    throw new PackError('이 문제팩은 더 새로운 앱이 필요해요. 오늘 화면에서 앱을 업데이트한 뒤 다시 받아 주세요.');
  }
  if (!isObj(raw) || !raw.format || !sound(raw)) throw new PackError('문제팩 내용이 깨졌어요. 다시 받아 주세요.');
  const pack = { ...raw, groups: isObj(raw.groups) ? raw.groups : {} } as unknown as Pack;
  const base = HEAD + len;
  const last = Object.values(pack.assets).reduce((m, a) => Math.max(m, a.o + a.l), 0);
  if (base + last > buf.byteLength) throw new PackError('문제팩 파일이 중간에 잘렸어요. 다시 받아 주세요.');
  return {
    pack,
    asset(id) {
      const a = pack.assets[id];
      return a && buf.slice(base + a.o, base + a.o + a.l);
    },
  };
}

/** Every picture id a list of blocks shows. */
export function blockImages(blocks: Block[] | undefined): string[] {
  return (blocks ?? []).flatMap((b) => (b.k === 'img' ? [b.id] : b.k === 'box' ? blockImages(b.b) : []));
}

/** Every string of a list of blocks (to validate or search the text). */
export function blockTexts(blocks: Block[] | undefined): string[] {
  const cell = (c: Cell) => (typeof c === 'string' ? c : c.t);
  const table = (b: Omit<TableOf<'table'>, 'k'>) => [b.title, b.unit, b.note, ...[...(b.head ?? []), ...b.rows].flat().map(cell)].filter((s): s is string => !!s);
  return (blocks ?? []).flatMap((b): string[] => {
    switch (b.k) {
      case 'p':
        return [b.t];
      case 'box':
        return [...(b.title ? [b.title] : []), ...blockTexts(b.b)];
      case 'list':
        return b.items.map((i) => i.t);
      case 'table':
        return table(b);
      case 'grid':
        return b.rows.flat().filter(Boolean);
      case 'img':
        return [...[b.title, b.alt].filter((s): s is string => !!s), ...(b.data ? table(b.data) : [])];
      case 'chart':
        return [b.title, b.unit, b.note, ...b.x, ...b.series.flatMap((s) => [s.name, ...s.v])].filter((s): s is string => !!s);
    }
  });
}

export const choiceImage = (c: Choice): string | undefined => ('img' in c ? c.img : undefined);

/** Every picture a question needs, its original cut-outs included. */
export function questionImages(q: Question): string[] {
  return [...blockImages(q.body), ...q.choices.flatMap((c) => choiceImage(c) ?? []), ...blockImages(q.sol), ...blockImages(q.tip), ...(q.scan ?? []), ...(q.solScan ?? [])];
}
