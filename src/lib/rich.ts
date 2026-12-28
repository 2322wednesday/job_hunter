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

const NB = '\u00a0';
/** letters of a sum that stays on one line; what is longer may break before an operator */
const SHORT = 16;
/** a number with its unit, a formula, a short bracket; bold marks may touch it */
const TERM = String.raw`(?:\*\*)?(?:\$[^$]+\$|\((?:[^()$]|\$[^$]+\$){1,16}\)|[^\s()$=≒→×÷]+)[^\s()$=≒→×÷]{0,5}`;
const PRODUCT = new RegExp(`${TERM}(?: [×÷] ${TERM})+`, 'g');
const SUM = new RegExp(`${TERM}(?:[ ${NB}][×÷+−][ ${NB}]${TERM})+`, 'g');
/** joins the words of a text, but leaves the formulas in it alone */
const join = (s: string) => s.replace(/\$[^$]*\$| /g, (x) => (x === ' ' ? NB : x));
/** a fraction is as wide as its longer part */
const letters = (s: string) => richPlain(s.replace(/\$\\frac\{([^{}$]*)\}\{([^{}$]*)\}\$/g, (_, a: string, b: string) => (a.length > b.length ? a : b))).length;
const whole = (s: string) => (letters(s) <= SHORT ? join(s) : s);

/** For the screen: a short product, sum or bracket stays whole, a longer one ends no line with an operator ("360 ÷ 5 / = 72명"),
 *  and "5 : 4", "연필 : 공책" and "①, ④" are not parted either. */
export function sums(s: string): string {
  return s
    .replace(PRODUCT, whole)
    .replace(SUM, whole)
    .replace(/\((?:[^()$]|\$[^$]+\$)+\)/g, whole)
    .replace(/(?<=(?:^|\s)[^\s:]{1,7}) : (?=[^\s:]{1,7}(?:\s|$))/g, `${NB}:${NB}`)
    .replace(/(?<=(?:^|\s)[=≒×÷+−→]) (?=\S)/g, NB)
    .replace(/(?<=[①-⑤㉠-㉤],) (?=[①-⑤㉠-㉤])/g, NB)
    .replace(/(?<=\S) · (?=\S)/g, `${NB}· `)
    .replace(/(?<=\S)·(?=\S)/g, `${WJ}·`);
}

/** "14 → 28": bare numbers on both sides, neither of them part of a sum */
const NUMBER_TO = new RegExp(`(?:^|[^=≒×÷+−→:\\s] |→${NB})[−\\d.,]*\\d$`);
const TO_NUMBER = /^→ [−\d.,]*\d(?:[가-힣]{0,3}(?=$|[\s,.])(?! ?[=≒×÷+−:]))/;

/** "거리가 같아요 → 시간비는 3 : 2" in two parts, the second with its arrow: a line should end before the arrow and not
 *  within the sum behind it. An arrow inside a formula or inside bold text stays where it is, and so does that of
 *  "14 → 28". */
export function arrows(s: string): string[] {
  const out: string[] = [];
  for (const bit of s.split(/ (?=→ )/)) {
    const last = out[out.length - 1];
    if (last === undefined) {
      out.push(bit);
      continue;
    }
    const to = NUMBER_TO.test(last) && TO_NUMBER.exec(bit)?.[0];
    if (['$', '**', '__', '~~'].some((m) => last.split(m).length % 2 === 0)) out[out.length - 1] += ` ${bit}`;
    else if (to && last.length - last.lastIndexOf(' ') + to.length <= SHORT) out[out.length - 1] += NB + bit.replace(' ', NB);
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
    const a = prev?.k === 'text' ? (/(?:(?<!\S)(?:\S{1,9}\u00a0)+)?\S{0,8}$/.exec(prev.s)?.[0] ?? '') : '';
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

/** letters side by side: a fraction takes only the place of its longer part */
export const wide = (n: MathNode): number => (n.k === 'frac' ? Math.max(wide(n.n), wide(n.d)) : n.k === 'row' ? n.c.reduce((s, c) => s + wide(c), 0) : mathToText(n).length);

export interface Run {
  k: 'run';
  t: RichToken[];
}
/** letters of a run at most: it has to fit into a line */
const RUN = 20;

/** For the screen: like `tie`, but formulas and words that no-break spaces hold together ("⅔ × (1 + ¼)", from `sums`) become
 *  one run that is never parted. */
export function runs(tokens: RichToken[]): (RichToken | Tied | Run)[] {
  if (!tokens.some((t) => t.k === 'math') || !tokens.some((t) => t.k === 'text' && t.s.includes(NB))) return tie(tokens);
  const words: RichToken[][] = [[]];
  for (const t of tokens) {
    if (t.k === 'math') words[words.length - 1].push(t);
    else if (t.k === 'br') words.push([t], []);
    else for (const s of t.s.split(/( )/)) if (s === ' ') words.push([{ ...t, s }], []); else if (s) words[words.length - 1].push({ ...t, s });
  }
  const out: (RichToken | Tied | Run)[] = [];
  let flow: RichToken[] = [];
  const flush = () => {
    out.push(...tie(flow));
    flow = [];
  };
  for (const w of words) {
    const size = w.reduce((n, t) => n + (t.k === 'text' ? t.s.length : t.k === 'math' ? wide(t.n) : 0), 0);
    if (w.length > 1 && size <= RUN && w.some((t) => t.k === 'math') && w.some((t) => t.k === 'text' && t.s.includes(NB))) {
      flush();
      out.push({ k: 'run', t: w });
      continue;
    }
    for (const t of w) {
      const last = flow[flow.length - 1];
      if (t.k === 'text' && last?.k === 'text' && last.b === t.b && last.u === t.u && last.x === t.x) flow[flow.length - 1] = { ...last, s: last.s + t.s };
      else flow.push(t);
    }
  }
  flush();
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
