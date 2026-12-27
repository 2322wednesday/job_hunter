// Inline markup of question text → tokens: **bold**, __underline__, ~~struck out~~, $latex$, "\n".
// Pure and shared with the pack builder (scripts/pack), which rejects text that does not parse.
import { LatexError, mathToText, parseLatex, type MathNode } from './latex.ts';

interface Marks {
  b?: boolean;
  u?: boolean;
  /** struck out */
  x?: boolean;
}
export type RichToken =
  | ({ k: 'text'; s: string } & Marks)
  | ({ k: 'math'; n: MathNode; src: string } & Marks)
  | { k: 'br' };

const cache = new Map<string, RichToken[]>();
const CACHE_MAX = 600;

/**
 * Splits a rich string. Unpaired markers stay as plain text ("2 ** 3", a lone "$"), so a price in
 * dollars must be written \$ inside question text. A formula that does not parse becomes plain text here;
 * `richErrors` reports it at build time.
 */
export function parseRich(src: string): RichToken[] {
  const hit = cache.get(src);
  if (hit) return hit;
  const out: RichToken[] = [];
  let b = false;
  let u = false;
  let x = false;
  let buf = '';
  const marks = (): Marks => ({ ...(b && { b }), ...(u && { u }), ...(x && { x }) });
  const flush = () => {
    if (buf) out.push({ k: 'text', s: buf, ...marks() });
    buf = '';
  };
  for (let i = 0; i < src.length; ) {
    const two = src.slice(i, i + 2);
    if (two === '\\$') {
      buf += '$';
      i += 2;
    } else if (two === '**' && (b || src.indexOf('**', i + 2) > 0)) {
      flush();
      b = !b;
      i += 2;
    } else if (two === '~~' && (x || src.indexOf('~~', i + 2) > 0)) {
      flush();
      x = !x;
      i += 2;
    } else if (src[i] === '_') {
      // exactly two = underline marker; a longer run is a printed blank
      const run = /^_+/.exec(src.slice(i))![0].length;
      if (run === 2 && (u || closesUnderline(src, i + 2))) {
        flush();
        u = !u;
      } else buf += '_'.repeat(run);
      i += run;
    } else if (src[i] === '$') {
      const end = findDollar(src, i + 1);
      if (end < 0) {
        buf += '$';
        i += 1;
        continue;
      }
      const body = src.slice(i + 1, end);
      flush();
      try {
        out.push({ k: 'math', n: parseLatex(body), src: body, ...marks() });
      } catch {
        out.push({ k: 'text', s: body, ...marks() });
      }
      i = end + 1;
    } else if (src[i] === '\n') {
      flush();
      out.push({ k: 'br' });
      i += 1;
    } else {
      buf += src[i];
      i += 1;
    }
  }
  flush();
  if (cache.size >= CACHE_MAX) cache.delete(cache.keys().next().value as string);
  cache.set(src, out);
  return out;
}

const CLOSE = ')\\]〕〉》」』】%℃';
const inside = new RegExp(`([${CLOSE}])(?=[가-힣])`, 'g');
const endsClosed = new RegExp(`[${CLOSE}]$`);
const WJ = '\u2060'; // word joiner: no line break here, no width

/** a short word with one slash: units, "참/거짓" */
const unit = /((?:^|[\s(\[‘“])[^\s/]{1,9})\/(?=[^\s/]{1,7}(?:\s|$))/g;
/** "(단위: 천 명)" at the end of a title */
const unitNote = /\(단위[^()]{1,14}\)/g;

/**
 * For the screen: keeps a particle with the word it belongs to. Browsers may break a line after ")", which leaves
 * "용량(리터)" on one line and "를" on the next, and after the slash of "300m/min". A short "(단위: %)" moves as a whole.
 */
export function glue(tokens: RichToken[]): RichToken[] {
  return tokens.map((t, i) => {
    if (t.k !== 'text') return t;
    let s = t.s
      .replace(inside, `$1${WJ}`)
      .replace(unit, `$1/${WJ}`)
      .replace(unitNote, (x) => x.replaceAll(' ', '\u00a0'));
    const before = tokens[i - 1];
    if (before?.k === 'text' && endsClosed.test(before.s) && /^[가-힣]/.test(s)) s = WJ + s;
    return s === t.s ? t : { ...t, s };
  });
}

type TextToken = Extract<RichToken, { k: 'text' }>;
export interface Tied {
  k: 'tied';
  before?: TextToken;
  math: Extract<RichToken, { k: 'math' }>;
  after?: TextToken;
}

/** For the screen: a line never ends with an operator, and a short ratio stays whole ("360 ÷ 5 / × 4 / = 288g", "5 : 4"). */
export function sums(s: string): string {
  return s.replace(/(?<=[\d%]) : (?=\d)/g, '\u00a0:\u00a0').replace(/(?<=(?:^|\s)[=≒×÷+−→]) (?=\S)/g, '\u00a0');
}

/** "거리가 같아요 → 시간비는 3 : 2" in two parts, the second with its arrow: a line should end before the arrow and not
 *  within the sum behind it. An arrow inside a formula or inside bold text stays where it is. */
export function arrows(s: string): string[] {
  const out: string[] = [];
  for (const bit of s.split(/ (?=→ )/)) {
    const open = out.length > 0 && ['$', '**', '__', '~~'].some((m) => out[out.length - 1].split(m).length % 2 === 0);
    if (open) out[out.length - 1] += ` ${bit}`;
    else out.push(bit);
  }
  return out;
}

/**
 * For the screen: a formula together with the characters that touch it (a particle, a unit, a bracket), to be drawn on
 * one line. Browsers may always break next to an inline block, whatever character stands there, a no-break space too:
 * the word before that is taken along.
 */
export function tie(tokens: RichToken[]): (RichToken | Tied)[] {
  const out: (RichToken | Tied)[] = [];
  const cut = (t: TextToken, s: string) => ({ ...t, s });
  let taken = 0; // characters of the next text that the formula before it took
  tokens.forEach((t, i) => {
    if (t.k === 'text') {
      const s = t.s.slice(taken);
      taken = 0;
      if (s) out.push(cut(t, s));
      return;
    }
    if (t.k !== 'math') return void out.push(t);
    const prev = out[out.length - 1];
    const next = tokens[i + 1];
    const a = prev?.k === 'text' ? (/(?:[^\s]{1,3}\u00a0)*\S{0,8}$/.exec(prev.s)?.[0] ?? '') : '';
    const z = next?.k === 'text' ? (/^\S{1,8}/.exec(next.s)?.[0] ?? '') : '';
    if (a) {
      const p = out.pop() as TextToken;
      if (p.s.length > a.length) out.push(cut(p, p.s.slice(0, -a.length)));
    }
    taken = z.length;
    out.push(a || z ? { k: 'tied', math: t, ...(a && { before: cut(prev as TextToken, a) }), ...(z && { after: cut(next as TextToken, z) }) } : t);
  });
  return out;
}

function findDollar(src: string, from: number): number {
  for (let i = from; i < src.length; i++) {
    if (src[i] === '\\') i++;
    else if (src[i] === '$') return i;
  }
  return -1;
}

/** "__" opens an underline only when a closing pair follows (a printed blank "____" is not one). */
function closesUnderline(src: string, from: number): boolean {
  return /[^_]__(?!_)/.test(src.slice(from));
}

/** Problems of a rich string (empty = fine): formulas that cannot be drawn, unpaired markers. */
export function richErrors(src: string): string[] {
  const errs: string[] = [];
  let plain = '';
  for (let i = 0; i < src.length; ) {
    if (src.slice(i, i + 2) === '\\$') {
      i += 2;
    } else if (src[i] === '$') {
      const end = findDollar(src, i + 1);
      if (end < 0) {
        errs.push('unpaired $');
        break;
      }
      const body = src.slice(i + 1, end);
      try {
        parseLatex(body);
      } catch (e) {
        errs.push(`$${body}$: ${e instanceof LatexError ? e.message : String(e)}`);
      }
      i = end + 1;
    } else {
      plain += src[i];
      i += 1;
    }
  }
  if ((plain.match(/\*\*/g)?.length ?? 0) % 2) errs.push('unpaired **');
  if ((plain.match(/~~/g)?.length ?? 0) % 2) errs.push('unpaired ~~');
  // runs of 3+ underscores are printed blanks
  if ((plain.replace(/_{3,}/g, '').match(/__/g)?.length ?? 0) % 2) errs.push('unpaired __');
  if (/\\(frac|times|sqrt|div|text)\b/.test(plain)) errs.push('LaTeX command outside $…$');
  return errs;
}

/** Text without markup, for list rows, search and screen readers. */
export function richPlain(src: string): string {
  return parseRich(src)
    .map((t) => (t.k === 'text' ? t.s : t.k === 'math' ? mathToText(t.n) : ' '))
    .join('')
    .replace(/\s+/g, ' ')
    .trim();
}
