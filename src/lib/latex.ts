// A small LaTeX subset for aptitude-test maths: fractions, roots, powers, indices, bars, operators.
// Pure parser → tree (rendered by components/Rich.tsx). The pack builder runs the same parser, so a
// question whose formula cannot be drawn never reaches the phone. No KaTeX: this covers what the books
// use in ~2 KB instead of ~300 KB of script and fonts.

export type MathNode =
  | { k: 'row'; c: MathNode[] }
  /** `cls`: 'num' upright digits, 'var' italic letter, 'op' binary operator or relation (spaced), 'txt' upright text */
  | { k: 'sym'; s: string; cls: 'num' | 'var' | 'op' | 'txt' }
  | { k: 'frac'; n: MathNode; d: MathNode }
  | { k: 'sqrt'; c: MathNode; i?: MathNode }
  | { k: 'over'; c: MathNode; mark: 'bar' | 'vec' }
  | { k: 'script'; base: MathNode; sup?: MathNode; sub?: MathNode }
  /** stacked rows, left column aligned: \begin{cases} … */
  | { k: 'cases'; rows: MathNode[][] }
  /** large delimiters around a row: \left( … \right) */
  | { k: 'fence'; l: string; r: string; c: MathNode }
  | { k: 'space'; w: number };

const OPS: Record<string, string> = {
  times: '×', div: '÷', pm: '±', mp: '∓', cdot: '·', le: '≤', leq: '≤', ge: '≥', geq: '≥', ne: '≠', neq: '≠',
  approx: '≈', equiv: '≡', fallingdotseq: '≒', risingdotseq: '≒', to: '→', rightarrow: '→', leftarrow: '←',
  Rightarrow: '⇒', leftrightarrow: '↔', Leftrightarrow: '⇔', in: '∈', notin: '∉', subset: '⊂', cup: '∪', cap: '∩',
  land: '∧', wedge: '∧', lor: '∨', vee: '∨', lt: '<', gt: '>', propto: '∝', mid: '|',
};
const SYMS: Record<string, string> = {
  cdots: '⋯', ldots: '…', dots: '…', vdots: '⋮', infty: '∞', therefore: '∴', because: '∵', sim: '~', neg: '¬', lnot: '¬',
  circ: '°', degree: '°', prime: '′', angle: '∠', triangle: '△', square: '□', bigcirc: '○', star: '☆', bullet: '•',
  sum: '∑', prod: '∏', forall: '∀', exists: '∃', emptyset: '∅', perp: '⊥', parallel: '∥',
  alpha: 'α', beta: 'β', gamma: 'γ', delta: 'δ', Delta: 'Δ', theta: 'θ', lambda: 'λ', mu: 'μ', pi: 'π', sigma: 'σ',
  Sigma: 'Σ', omega: 'ω', Omega: 'Ω', phi: 'φ', epsilon: 'ε', rho: 'ρ', tau: 'τ',
  '%': '%', '&': '&', '#': '#', _: '_', '{': '{', '}': '}', $: '$',
};
/** function names printed upright */
const FUNCS = new Set(['log', 'ln', 'sin', 'cos', 'tan', 'max', 'min', 'gcd', 'lim', 'exp']);
const SPACES: Record<string, number> = { ',': 0.17, ':': 0.22, ';': 0.28, ' ': 0.33, quad: 1, qquad: 2, '!': 0 };

export class LatexError extends Error {}

type Tok = { t: 'cmd'; v: string } | { t: 'ch'; v: string } | { t: 'open' } | { t: 'close' } | { t: 'sup' } | { t: 'sub' };

function lex(src: string): Tok[] {
  const out: Tok[] = [];
  for (let i = 0; i < src.length; ) {
    const c = src[i];
    if (c === '\\') {
      const m = /^\\([A-Za-z]+|.)/s.exec(src.slice(i));
      if (!m) throw new LatexError('trailing backslash');
      out.push({ t: 'cmd', v: m[1] });
      i += m[0].length;
      // a space only ends a control word
      if (/^[A-Za-z]/.test(m[1])) while (src[i] === ' ') i++;
    } else {
      i++;
      if (c === '{') out.push({ t: 'open' });
      else if (c === '}') out.push({ t: 'close' });
      else if (c === '^') out.push({ t: 'sup' });
      else if (c === '_') out.push({ t: 'sub' });
      else out.push({ t: 'ch', v: c });
    }
  }
  return out;
}

const DELIMS: Record<string, string> = { '{': '{', '}': '}', '|': '‖', lbrace: '{', rbrace: '}', langle: '⟨', rangle: '⟩', lfloor: '⌊', rfloor: '⌋', lceil: '⌈', rceil: '⌉' };

class Parser {
  i = 0;
  private toks: Tok[];
  constructor(toks: Tok[]) {
    this.toks = toks;
  }

  peek(): Tok | undefined {
    return this.toks[this.i];
  }
  isCmd(...names: string[]): boolean {
    const t = this.peek();
    return t?.t === 'cmd' && names.includes(t.v);
  }

  /** items until `stop` says so (the stopping token is not consumed) */
  row(stop: () => boolean): MathNode {
    const c: MathNode[] = [];
    while (this.i < this.toks.length && !stop()) {
      const n = this.scripted();
      if (n) c.push(n);
    }
    return c.length === 1 ? c[0] : { k: 'row', c };
  }

  group(): MathNode {
    const t = this.peek();
    if (!t) throw new LatexError('missing argument');
    if (t.t !== 'open') {
      // TeX rule: the argument is the next single token
      const n = this.atom();
      if (!n) throw new LatexError('missing argument');
      return n;
    }
    this.i++;
    const r = this.row(() => this.peek()?.t === 'close');
    if (this.peek()?.t !== 'close') throw new LatexError('missing }');
    this.i++;
    return r;
  }

  /** an atom with its ^ and _ */
  scripted(): MathNode | null {
    const first = this.peek();
    // a leading index belongs to the next letter: {}_nC_r, _nC_r
    let base: MathNode | null = first && (first.t === 'sub' || first.t === 'sup') ? { k: 'row', c: [] } : this.atom();
    if (!base) return null;
    let sup: MathNode | undefined;
    let sub: MathNode | undefined;
    for (;;) {
      const t = this.peek();
      if (t?.t === 'sup') {
        if (sup) throw new LatexError('double superscript');
        this.i++;
        sup = this.group();
      } else if (t?.t === 'sub') {
        if (sub) throw new LatexError('double subscript');
        this.i++;
        sub = this.group();
      } else break;
    }
    if (sup || sub) base = { k: 'script', base, sup, sub };
    return base;
  }

  delim(): string {
    const t = this.toks[this.i++];
    if (!t) throw new LatexError('missing delimiter');
    if (t.t === 'ch') return t.v === '.' ? '' : t.v;
    if (t.t === 'cmd' && DELIMS[t.v]) return DELIMS[t.v];
    throw new LatexError('unknown delimiter');
  }

  /** raw characters of a {…} group (for \text and environment names) */
  raw(): string {
    if (this.peek()?.t !== 'open') throw new LatexError('missing {');
    this.i++;
    let depth = 1;
    let s = '';
    for (;;) {
      const t = this.toks[this.i++];
      if (!t) throw new LatexError('missing }');
      if (t.t === 'open') depth++;
      else if (t.t === 'close') {
        if (--depth === 0) return s;
      } else if (t.t === 'ch') s += t.v;
      else if (t.t === 'sup') s += '^';
      else if (t.t === 'sub') s += '_';
      else s += t.v === ' ' ? ' ' : (SYMS[t.v] ?? OPS[t.v] ?? t.v);
    }
  }

  atom(): MathNode | null {
    const t = this.toks[this.i++];
    if (!t) return null;
    if (t.t === 'open') {
      this.i--;
      return this.group();
    }
    if (t.t === 'close') throw new LatexError('unexpected }');
    if (t.t === 'sup' || t.t === 'sub') throw new LatexError('script without a base');
    if (t.t === 'ch') {
      const c = t.v;
      if (/\s/.test(c)) return null;
      if (/\d/.test(c)) {
        let s = c;
        // 1,234.5 stays one number, also when it is written 1{,}234.5
        for (;;) {
          const n = this.peek();
          const [, comma, end, digit] = this.toks.slice(this.i, this.i + 4);
          if (n?.t === 'open' && comma?.t === 'ch' && comma.v === ',' && end?.t === 'close' && digit?.t === 'ch' && /\d/.test(digit.v)) {
            s += ',';
            this.i += 3;
            continue;
          }
          if (n?.t !== 'ch') break;
          if (/\d/.test(n.v)) s += n.v;
          else if (/[.,]/.test(n.v)) {
            const after = this.toks[this.i + 1];
            if (after?.t !== 'ch' || !/\d/.test(after.v)) break;
            s += n.v;
          } else break;
          this.i++;
        }
        return { k: 'sym', s, cls: 'num' };
      }
      if (/[A-Za-z]/.test(c)) return { k: 'sym', s: c, cls: 'var' };
      if (c === '-' || c === '−') return { k: 'sym', s: '−', cls: 'op' };
      if (/[+=<>×÷±≤≥≠≈≒→⇒∩∪∧∨]/.test(c)) return { k: 'sym', s: c, cls: 'op' };
      if (c === '&') throw new LatexError('& outside cases');
      return { k: 'sym', s: c, cls: 'txt' };
    }
    const v = t.v;
    if (v === 'frac' || v === 'dfrac' || v === 'tfrac') return { k: 'frac', n: this.group(), d: this.group() };
    if (v === 'sqrt') {
      let i: MathNode | undefined;
      const n = this.peek();
      if (n?.t === 'ch' && n.v === '[') {
        this.i++;
        i = this.row(() => {
          const p = this.peek();
          return p?.t === 'ch' && p.v === ']';
        });
        this.i++;
      }
      return { k: 'sqrt', c: this.group(), i };
    }
    if (v === 'overline' || v === 'bar') return { k: 'over', c: this.group(), mark: 'bar' };
    if (v === 'vec' || v === 'overrightarrow') return { k: 'over', c: this.group(), mark: 'vec' };
    if (v === 'text' || v === 'mathrm' || v === 'textbf' || v === 'mathbf' || v === 'operatorname') return { k: 'sym', s: this.raw(), cls: 'txt' };
    if (v === 'left') {
      const l = this.delim();
      const c = this.row(() => this.isCmd('right'));
      if (!this.isCmd('right')) throw new LatexError('\\left without \\right');
      this.i++;
      return { k: 'fence', l, r: this.delim(), c };
    }
    if (v === 'begin') return this.cases(this.raw());
    if (FUNCS.has(v)) return { k: 'sym', s: v, cls: 'txt' };
    if (v in SPACES) return { k: 'space', w: SPACES[v] };
    if (OPS[v]) return { k: 'sym', s: OPS[v], cls: 'op' };
    if (SYMS[v]) return { k: 'sym', s: SYMS[v], cls: 'txt' };
    if (v === 'displaystyle' || v === 'limits') return null;
    throw new LatexError(`unknown command \\${v}`);
  }

  cases(env: string): MathNode {
    if (env !== 'cases' && env !== 'aligned') throw new LatexError(`unknown environment ${env}`);
    const rows: MathNode[][] = [[]];
    const amp = () => {
      const p = this.peek();
      return p?.t === 'ch' && p.v === '&';
    };
    for (;;) {
      rows[rows.length - 1].push(this.row(() => this.isCmd('\\', 'end') || amp()));
      if (amp()) {
        this.i++;
      } else if (this.isCmd('\\')) {
        this.i++;
        rows.push([]);
      } else if (this.isCmd('end')) {
        this.i++;
        if (this.raw() !== env) throw new LatexError('environment mismatch');
        const kept = rows.filter((r) => r.some((c) => c.k !== 'row' || c.c.length > 0));
        return env === 'cases' ? { k: 'cases', rows: kept } : { k: 'cases', rows: kept };
      } else throw new LatexError(`\\begin{${env}} is not closed`);
    }
  }
}

/** Parses the text between two `$`. Throws LatexError on anything the renderer cannot draw. */
export function parseLatex(src: string): MathNode {
  const p = new Parser(lex(src));
  const r = p.row(() => false);
  return r;
}

// ---------------------------------------------------------------- line breaks
/** longer pieces (in letters of the plain text) may also break inside brackets */
const LONG = 20;
const isOp = (n: MathNode | undefined): boolean => n?.k === 'sym' && n.cls === 'op';
/** +1 for an opening bracket, -1 for a closing one, also with an exponent */
const bracket = (n: MathNode): number => {
  const b = n.k === 'script' ? n.base : n;
  return b.k !== 'sym' ? 0 : /^[([{]$/.test(b.s) ? 1 : /^[)\]}]$/.test(b.s) ? -1 : 0;
};

/** An operator at the start, or after another operator, a bracket or a comma, is a sign: "= −2", "(−3)". */
export const isSign = (n: MathNode, prev?: MathNode): boolean => isOp(n) && (!prev || isOp(prev) || bracket(prev) === 1 || (prev.k === 'sym' && prev.s === ','));

/**
 * The pieces of a formula that stay whole on a narrow screen. A new line may begin before an operator or after a comma:
 * outside of brackets if that is enough, otherwise inside them too.
 */
export function pieces(n: MathNode): MathNode[][] {
  if (n.k !== 'row') return [[n]];
  const cut = (nodes: MathNode[], inside: boolean): MathNode[][] => {
    const out: MathNode[][] = [[]];
    let depth = 0;
    nodes.forEach((c, i) => {
      const prev = nodes[i - 1];
      const free = i > 0 && (inside || !depth);
      const op = isOp(c) && !isSign(c, prev);
      const pause = (prev?.k === 'sym' && prev.s === ',') || (prev?.k === 'space' && prev.w >= 1);
      if (free && (op || pause)) out.push([]);
      out[out.length - 1].push(c);
      depth = Math.max(0, depth + bracket(c));
    });
    return out;
  };
  return cut(n.c, false).flatMap((p) => (mathToText({ k: 'row', c: p }).length > LONG ? cut(p, true) : [p]));
}

const PLAIN_SPACE = ' ';
/** Plain text of a formula for screen readers and previews: "3분의 2" style is left to the caller; this keeps "2/3". */
export function mathToText(n: MathNode): string {
  switch (n.k) {
    case 'row':
      return n.c.map(mathToText).join('');
    case 'sym':
      return n.cls === 'op' ? `${PLAIN_SPACE}${n.s}${PLAIN_SPACE}` : n.s;
    case 'frac':
      return `${wrap(n.n)}/${wrap(n.d)}`;
    case 'sqrt':
      return `√${wrap(n.c)}`;
    case 'over':
      return mathToText(n.c);
    case 'script':
      return `${mathToText(n.base)}${n.sub ? `_${wrap(n.sub)}` : ''}${n.sup ? `^${wrap(n.sup)}` : ''}`;
    case 'cases':
      return n.rows.map((r) => r.map(mathToText).join(' ')).join(', ');
    case 'fence':
      return `${n.l}${mathToText(n.c)}${n.r}`;
    case 'space':
      return n.w ? ' ' : '';
  }
}
function wrap(n: MathNode): string {
  const t = mathToText(n).trim();
  return /^[\p{L}\p{N}.,]+$/u.test(t) ? t : `(${t})`;
}
