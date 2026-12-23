// Four-function calculator (pure). Numbers are exact fractions, so 0.1 + 0.2 is 0.3 and 1 ÷ 3 × 3 is 1.
// It works step by step like the simple calculator on a PC: a second operator first finishes the first one,
// and the line above the number always says what was worked out.

export interface Num {
  n: bigint;
  /** > 0, no common factor with n */
  d: bigint;
}
export type Op = '+' | '−' | '×' | '÷';
export type Key = Op | '0' | '1' | '2' | '3' | '4' | '5' | '6' | '7' | '8' | '9' | '.' | '±' | '%' | '=' | 'C' | '⌫';

export interface Calc {
  /** digits being typed, e.g. "-12.50"; null = `value` is shown */
  entry: string | null;
  value: Num;
  /** waiting for its second number */
  pending: { left: Num; op: Op } | null;
  /** the operation that "=" repeats */
  again: { op: Op; right: Num } | null;
  /** the line above the number */
  line: string;
  /** the finished calculation before this one, "120 × 3 = 360"; survives C */
  last: string;
  error: boolean;
}

const MAX_DIGITS = 14;
const DIGITS = 12;

const abs = (x: bigint) => (x < 0n ? -x : x);
function gcd(a: bigint, b: bigint): bigint {
  a = abs(a);
  while (b) [a, b] = [b, a % b];
  return a;
}
function num(n: bigint, d: bigint): Num {
  if (d < 0n) [n, d] = [-n, -d];
  const g = gcd(n, d) || 1n;
  return { n: n / g, d: d / g };
}
const ZERO: Num = { n: 0n, d: 1n };

/** "-12.50" → −25/2 */
export function parse(s: string): Num {
  const [int, dec = ''] = s.replace('-', '').split('.');
  const v = num(BigInt((int || '0') + dec), 10n ** BigInt(dec.length));
  return s.startsWith('-') ? { n: -v.n, d: v.d } : v;
}

/** null = division by zero */
function work(a: Num, op: Op, b: Num): Num | null {
  switch (op) {
    case '+':
      return num(a.n * b.d + b.n * a.d, a.d * b.d);
    case '−':
      return num(a.n * b.d - b.n * a.d, a.d * b.d);
    case '×':
      return num(a.n * b.n, a.d * b.d);
    case '÷':
      return b.n ? num(a.n * b.d, a.d * b.n) : null;
  }
}

const group = (int: string) => int.replace(/\B(?=(\d{3})+$)/g, ',');

/** "1234.5" as typed → "1,234.5"; keeps a point or zeros at the end */
export function typed(s: string): string {
  const [int, dec] = s.replace('-', '').split('.');
  return (s.startsWith('-') ? '−' : '') + group(int) + (dec === undefined ? '' : `.${dec}`);
}

/** At most 12 digits, rounded half up; very large and very small numbers as a power of ten. */
export function show({ n, d }: Num): string {
  if (!n) return '0';
  const sign = n < 0n ? '−' : '';
  const a = abs(n);
  // exponent of the first digit
  let e = a.toString().length - d.toString().length;
  if (e >= 0 ? a < d * 10n ** BigInt(e) : a * 10n ** BigInt(-e) < d) e--;
  const round = (shift: number) => {
    const p = shift >= 0 ? a * 10n ** BigInt(shift) : a;
    const q = shift >= 0 ? d : d * 10n ** BigInt(-shift);
    return (2n * p + q) / (2n * q);
  };
  let digits = round(DIGITS - 1 - e).toString();
  if (digits.length > DIGITS) {
    digits = digits.slice(0, DIGITS);
    e++;
  }
  if (e >= DIGITS + 3 || e < -7) {
    const m = digits.replace(/0+$/, '');
    return `${sign}${m[0]}${m.length > 1 ? `.${m.slice(1)}` : ''} × 10^${String(e).replace('-', '−')}`;
  }
  if (d === 1n) return sign + group(a.toString()); // whole numbers in full
  const padded = e < 0 ? '0'.repeat(-e) + digits : digits.padEnd(e + 1, '0');
  const cut = Math.max(e, 0) + 1;
  const dec = padded.slice(cut).replace(/0+$/, '');
  return sign + group(padded.slice(0, cut)) + (dec && `.${dec}`);
}

export const emptyCalc = (last = ''): Calc => ({ entry: '0', value: ZERO, pending: null, again: null, line: '', last, error: false });

const current = (c: Calc): Num => (c.entry === null ? c.value : parse(c.entry));
/** what stands on the display */
export const display = (c: Calc): string => (c.error ? '0으로 나눌 수 없어요' : c.entry === null ? show(c.value) : typed(c.entry));

const isOp = (k: Key): k is Op => k === '+' || k === '−' || k === '×' || k === '÷';
const failed = (c: Calc, line: string): Calc => ({ ...emptyCalc(c.last), line, error: true });

export function press(c: Calc, k: Key): Calc {
  if (k === 'C') return emptyCalc(c.last);
  if (c.error) return press(emptyCalc(c.last), k);

  if ((k >= '0' && k <= '9') || k === '.') {
    // a number typed after "=" starts a new calculation
    const base = c.entry ?? '0';
    const line = c.entry === null && !c.pending ? '' : c.line;
    if (k === '.') return { ...c, line, entry: base.includes('.') ? base : `${base}.` };
    if (base.replace(/\D/g, '').length >= MAX_DIGITS) return c;
    return { ...c, line, entry: base === '0' ? k : base === '-0' ? `-${k}` : base + k };
  }
  if (k === '⌫') {
    if (c.entry === null) return c;
    const cut = c.entry.slice(0, -1);
    return { ...c, entry: cut === '' || cut === '-' ? '0' : cut };
  }
  if (k === '±') {
    // after an operator the sign belongs to the number that comes next
    if (c.entry === null) return c.pending ? { ...c, entry: '-0' } : { ...c, line: '', value: { n: -c.value.n, d: c.value.d } };
    return { ...c, entry: c.entry.startsWith('-') ? c.entry.slice(1) : `-${c.entry}` };
  }
  if (k === '%') {
    if (c.pending && c.entry === null) return c;
    const v = current(c);
    // 200 + 10 % means 10 % of 200; everywhere else a hundredth
    const base = c.pending && (c.pending.op === '+' || c.pending.op === '−') ? c.pending.left : { n: 1n, d: 1n };
    const value = num(v.n * base.n, v.d * base.d * 100n);
    // "=" pressed out of habit after 200 + 10 % must not add the 20 once more
    return c.pending ? { ...settle(c, value, `${c.line} ${show(value)} =`), again: null } : { ...c, again: null, entry: null, value, line: `${show(v)}% =` };
  }
  if (isOp(k)) {
    if (c.pending && c.entry === null) return { ...c, pending: { ...c.pending, op: k }, line: `${show(c.pending.left)} ${k}` };
    const right = current(c);
    const left = c.pending ? work(c.pending.left, c.pending.op, right) : right;
    if (!left) return failed(c, `${c.line} ${show(right)}`);
    return { ...c, entry: null, value: left, pending: { left, op: k }, again: null, line: `${show(left)} ${k}` };
  }
  // "="
  if (c.pending) {
    const right = current(c);
    return settle(c, right, `${c.line} ${show(right)} =`);
  }
  if (c.again && c.entry === null) {
    const value = work(c.value, c.again.op, c.again.right);
    const line = `${show(c.value)} ${c.again.op} ${show(c.again.right)} =`;
    return value ? { ...c, value, line, last: `${line} ${show(value)}` } : failed(c, `${show(c.value)} ${c.again.op} ${show(c.again.right)}`);
  }
  return { ...c, entry: null, value: current(c) };
}

/** Works the pending operation out with `right`. */
function settle(c: Calc, right: Num, line: string): Calc {
  const p = c.pending!;
  const value = work(p.left, p.op, right);
  if (!value) return failed(c, line);
  return { entry: null, value, pending: null, again: { op: p.op, right }, line, last: `${line} ${show(value)}`, error: false };
}
