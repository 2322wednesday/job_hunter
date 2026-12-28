// Charts that the app draws itself (components/Chart.tsx): the numbers of printed values, and where marks and values go
// (pure; lengths in px). In an exam every value of a chart is printed, so each one stands beside its mark. Where they
// would lie on top of each other the plot stays bare, and the component writes them in rows below it.

/** the number of a printed value: "1,234", "−3.2%", "△5"; null: there is none */
export function valueOf(v: string): number | null {
  const m = /([−\-△▼]?)\s*(\d[\d,]*(?:\.\d+)?)/.exec(v);
  return m ? Number(m[2].replaceAll(',', '')) * (m[1] ? -1 : 1) : null;
}

/** about how wide a text is, in font sizes; rather too much than too little */
export const widthOf = (t: string): number => [...t].reduce((w, c) => w + (/[\d−+~]/.test(c) ? 0.65 : /[.,:·'’|\s]/.test(c) ? 0.34 : /[%△▲▽▼ᄀ-ￜMW]/.test(c) ? 0.98 : 0.68), 0);

export const longest = (texts: readonly string[]) => Math.max(...texts.map(widthOf));

export interface XLabels {
  low: string[];
  /** "2023년" over "1학기" and "2학기" */
  high?: { t: string; n: number }[];
}

/** The names of the columns: a year that several share is written once; "2019년" becomes "2019" in narrow columns. */
export function xLabels(x: readonly string[], col: number, font: number): XLabels {
  const parts = x.map((t) => /^(’?\d{2,4}년)\s+(\S.*)$/.exec(t));
  if (parts.every((p) => p)) {
    const high: { t: string; n: number }[] = [];
    for (const p of parts) {
      if (high.at(-1)?.t === p![1]) high.at(-1)!.n++;
      else high.push({ t: p![1], n: 1 });
    }
    if (high.length < x.length) return { low: parts.map((p) => p![2]), high };
  }
  const years = x.every((t) => /^\d{4}년$/.test(t)) && widthOf(x[0]) * font > col - 2;
  return { low: years ? x.map((t) => t.slice(0, 4)) : [...x] };
}

interface Box {
  l: number;
  r: number;
  t: number;
  b: number;
}
const hit = (a: Box, b: Box) => a.l < b.r && b.l < a.r && a.t < b.b && b.t < a.b;

export interface Mark {
  x: number;
  y: number;
  /** bars: their width and height (from y down) */
  w: number;
  h: number;
}
export interface Label {
  /** the middle of the text */
  x: number;
  y: number;
  t: string;
  col: number;
}
export interface Plot {
  /** [series][column]; null: no value there */
  marks: (Mark | null)[][];
  /** the height of zero: bars stand on it, lines that cross it get a thin line there */
  base?: number;
  /** lines: a "0" has room at the left end of that line */
  zero?: boolean;
  /** missing: they do not fit */
  labels?: Label[];
}

type Values = readonly (readonly string[])[];

const spread = (v: Values) => {
  const all = v.flat().flatMap((t) => valueOf(t) ?? []);
  return all.length ? [Math.min(...all), Math.max(...all)] : [0, 1];
};

/** Points joined by lines. `v`: [series][column] */
export function linePlot(v: Values, w: number, h: number, font: number): Plot {
  const n = v[0].length;
  const col = w / n;
  const [min, max] = spread(v);
  const pad = font + 11;
  const y = (a: number) => (max === min ? h / 2 : pad + ((max - a) / (max - min)) * (h - 2 * pad));
  const marks = v.map((s) => s.map((t, i) => (valueOf(t) === null ? null : { x: (i + 0.5) * col, y: y(valueOf(t)!), w: 0, h: 0 })));
  const base = min < 0 && max > 0 ? y(0) : undefined;
  const labels = besideLines(v, marks, w, font, base);
  if (base === undefined) return { marks, labels };
  const own = { l: 0, r: 0.65 * font + 3, t: base - font / 2, b: base + font / 2 };
  const taken = [...marks.flatMap((row) => (row[0] ? [dotAt(row[0])] : [])), ...(labels ?? []).filter((l) => l.col < 2).map((l) => boxOf(l, font))];
  return { marks, labels, base, zero: !taken.some((b) => hit(own, b)) };
}

const DOT = 5;
const dotAt = (m: { x: number; y: number }): Box => ({ l: m.x - DOT, r: m.x + DOT, t: m.y - DOT, b: m.y + DOT });
const boxOf = (l: Label, font: number): Box => {
  const half = (widthOf(l.t) * font) / 2;
  return { l: l.x - half, r: l.x + half, t: l.y - font / 2, b: l.y + font / 2 };
};
/** from the edge of a text to a point */
const far = (s: Box, p: { x: number; y: number }) => Math.hypot(Math.max(s.l - p.x, 0, p.x - s.r), Math.max(s.t - p.y, 0, p.y - s.b));

/** Above or below each point, so that no value lies on another value or on another point, and on as few lines as can be. */
function besideLines(v: Values, marks: (Mark | null)[][], w: number, font: number, base?: number): Label[] | undefined {
  const n = v[0].length;
  type Way = { boxes: Box[]; labels: Label[]; cost: number };
  // below, a value is compared with those of the next column only: it must not reach the column after that
  const reach = (i: number) => {
    const half = (longest(v.map((row) => row[i])) * font) / 2;
    const x = Math.max(half, Math.min(w - half, ((i + 0.5) * w) / n));
    return [x - half, x + half];
  };
  for (let i = 2; i < n; i++) if (reach(i - 2)[1] + 2 > reach(i)[0]) return undefined;
  const lineY = (s: number, x: number) => {
    const row = marks[s];
    for (let i = 1; i < n; i++) {
      const [a, b] = [row[i - 1], row[i]];
      if (a && b && x >= a.x && x <= b.x) return a.y + ((x - a.x) / (b.x - a.x)) * (b.y - a.y);
    }
    return undefined;
  };
  const waysOf = (i: number): Way[] => {
    const here = marks.flatMap((row, s) => (row[i] ? [{ s, m: row[i]! }] : []));
    /** the points of this column and of the ones beside it */
    const near = marks.flatMap((row) => row.slice(Math.max(0, i - 1), i + 2)).filter((m) => m !== null);
    const out: Way[] = [];
    for (let bits = 0; bits < 2 ** here.length; bits++) {
      const labels = here.map(({ s, m }, k) => {
        const half = (widthOf(v[s][i]) * font) / 2;
        // the outer ones stay inside the frame
        return { x: Math.max(half, Math.min(w - half, m.x)), y: m.y + (bits & (1 << k) ? 1 : -1) * (DOT + 2 + font / 2), t: v[s][i], col: i };
      });
      const boxes = labels.map((l) => boxOf(l, font));
      if (boxes.some((b, k) => boxes.some((c, j) => j > k && hit(b, c)) || near.some((m) => m !== here[k].m && hit(b, dotAt(m))))) continue;
      // of two points that nearly coincide the value of the higher one stands above
      if (here.some((p, k) => here.some((q, j) => valueOf(v[p.s][i])! > valueOf(v[q.s][i])! && labels[k].y > labels[j].y))) continue;
      let cost = 0;
      for (const [k, b] of boxes.entries()) {
        cost += 0.1 * ((bits >> k) & 1);
        if (base !== undefined && base > b.t && base < b.b) cost += 0.3;
        // between two points a value belongs to the nearer one
        for (const m of near) if (m !== here[k].m && far(b, m) < far(b, here[k].m)) cost += 0.8;
        const minus = /^[−-]/.test(labels[k].t) ? b.l + 0.7 * font : b.l;
        for (let s = 0; s < marks.length; s++)
          for (let part = 0; part <= 8; part++) {
            const x = b.l + 1 + ((b.r - b.l - 2) * part) / 8;
            const at = lineY(s, x);
            // worst of all: a line through a minus sign
            if (at !== undefined && at > b.t && at < b.b) cost += (s === here[k].s ? 0.35 : 0.5) * (x < minus ? 3 : 1);
          }
      }
      out.push({ boxes, labels, cost });
    }
    return out;
  };
  let paths: (Way & { sum: number; before?: unknown; all: Label[] })[] = [];
  for (let i = 0; i < n; i++) {
    const next: typeof paths = [];
    for (const way of waysOf(i)) {
      let best: (typeof paths)[number] | undefined;
      for (const p of i ? paths : [undefined]) {
        if (p && p.boxes.some((a) => way.boxes.some((b) => hit({ ...a, r: a.r + 2 }, b)))) continue;
        const sum = (p?.sum ?? 0) + way.cost;
        if (!best || sum < best.sum) best = { ...way, sum, all: [...(p?.all ?? []), ...way.labels] };
      }
      if (best) next.push(best);
    }
    if (!next.length) return undefined;
    paths = next;
  }
  return paths.reduce((a, b) => (b.sum < a.sum ? b : a)).all;
}

/** Names beside single points, where they cover the least of other names and points, and inside `frame`. */
export function besidePoints(at: readonly { x: number; y: number }[], names: readonly string[], frame: Box, font: number): { x: number; y: number }[] {
  type Spot = Box & { x: number; y: number };
  const area = (a: Box, b: Box) => Math.max(0, Math.min(a.r, b.r) - Math.max(a.l, b.l)) * Math.max(0, Math.min(a.b, b.b) - Math.max(a.t, b.t));
  const dots = at.map(dotAt);
  const spots = at.map(({ x, y }, i): Spot[] => {
    const [half, side, up] = [(widthOf(names[i]) * font) / 2, 8, font / 2 + 7];
    // to the right, above, to the left, below, then the corners
    return [[half + side, 0], [0, -up], [-half - side, 0], [0, up], [half + 4, -up + 2], [-half - 4, -up + 2], [half + 4, up - 2], [-half - 4, up - 2]].map(([dx, dy]) => ({ x: x + dx, y: y + dy, l: x + dx - half, r: x + dx + half, t: y + dy - font / 2, b: y + dy + font / 2 }));
  });
  const out: (Spot | undefined)[] = at.map(() => undefined);
  // once more when all have a place: the first ones did not know where the others would stand
  for (let round = 0; round < 3; round++) {
    for (const [i, list] of spots.entries()) {
      const cost = (s: Spot, k: number) =>
        dots.reduce((sum, d) => sum + area(s, d), 0) +
        out.reduce((sum, o, j) => sum + (o && j !== i ? area(s, o) : 0), 0) +
        // a name that is about as near to another point could be the name of that one
        at.reduce((sum, p, j) => sum + (j !== i ? 6 * Math.max(0, far(s, at[i]) + 3 - far(s, p)) : 0), 0) +
        (s.l < frame.l || s.r > frame.r || s.t < frame.t || s.b > frame.b ? 1e4 : 0) +
        k * 0.01;
      const costs = list.map(cost);
      out[i] = list[costs.reduce((best, c, k) => (c < costs[best] ? k : best), 0)];
    }
  }
  return out.map((s) => ({ x: s!.x, y: s!.y }));
}

/** Bars side by side, standing on zero. */
export function barPlot(v: Values, w: number, h: number, font: number): Plot {
  const n = v[0].length;
  const col = w / n;
  const [min, max] = spread(v);
  const [lo, hi] = [Math.min(0, min), Math.max(0, max)];
  const [over, under] = [max >= 0 ? font + 6 : 2, lo < 0 ? font + 6 : 0];
  const y = (a: number) => over + ((hi - a) / (hi - lo || 1)) * (h - over - under);
  const slot = Math.min((col - Math.max(6, col * 0.16)) / v.length, v.length > 1 ? 28 : 26);
  const marks = v.map((row, s) =>
    row.map((t, i) => {
      const a = valueOf(t);
      if (a === null) return null;
      const size = Math.max(1, Math.abs(y(a) - y(0)));
      return { x: (i + 0.5) * col + (s - v.length / 2) * slot + 1, y: a < 0 ? y(0) : y(0) - size, w: slot - 2, h: size };
    }),
  );
  const labels: Label[] = [];
  const boxes: Box[] = [];
  const bars = marks.flat().filter((m) => m !== null);
  for (const [s, row] of marks.entries()) {
    for (const [i, m] of row.entries()) {
      if (!m) continue;
      const down = valueOf(v[s][i])! < 0;
      const l = { x: m.x + m.w / 2, y: down ? m.y + m.h + 3 + font / 2 : m.y - 3 - font / 2, t: v[s][i], col: i };
      const half = (widthOf(l.t) * font) / 2;
      const box = { l: l.x - half, r: l.x + half, t: l.y - font / 2, b: l.y + font / 2 };
      if (
        box.l < -1 ||
        box.r > w + 1 ||
        boxes.some((b) => hit({ ...b, r: b.r + 3 }, { ...box, r: box.r + 3 })) ||
        bars.some((b) => b !== m && hit(box, { l: b.x, r: b.x + b.w, t: b.y, b: b.y + b.h }))
      )
        return { marks, base: y(0) };
      labels.push(l);
      boxes.push(box);
    }
  }
  return { marks, base: y(0), labels };
}

/** Bars made of parts, the first series on top. */
export function stackPlot(v: Values, w: number, h: number, font: number): Plot {
  const n = v[0].length;
  const col = w / n;
  const sums = v[0].map((_, i) => v.reduce((sum, row) => sum + (valueOf(row[i]) ?? 0), 0));
  const k = (h - 4) / Math.max(...sums);
  const width = Math.min(col - 8, 44);
  const labels: Label[] = [];
  let fits = true;
  const at = sums.map((sum) => h - sum * k);
  const marks = v.map((row) =>
    row.map((t, i) => {
      const a = valueOf(t);
      if (a === null) return null;
      const m = { x: (i + 0.5) * col - width / 2, y: at[i], w: width, h: Math.max(1, a * k - 2) }; // 2 px between the parts
      at[i] += a * k;
      fits &&= m.h >= font + 1 && widthOf(t) * font <= width - 2;
      labels.push({ x: (i + 0.5) * col, y: m.y + m.h / 2, t, col: i });
      return m;
    }),
  );
  return { marks, base: h, labels: fits ? labels : undefined };
}

/** Whole steps of 1, 2 or 5 that cover the values: about `want` of them, and never only one. */
export function ticks(min: number, max: number, want = 4): number[] {
  const raw = (max - min || 1) / want;
  const ten = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 5, 10].map((s) => s * ten).find((s) => s >= raw * 0.99)!;
  const from = Math.floor(min / step);
  return Array.from({ length: Math.max(2, Math.ceil(max / step) - from + 1) }, (_, i) => Number(((from + i) * step).toPrecision(12)));
}

const TURN = 2 * Math.PI;

/** The slices of a circle of radius 1, clockwise from the top: outline and angles. */
export function slices(v: readonly number[]): { d: string; from: number; to: number }[] {
  const sum = v.reduce((a, b) => a + b, 0) || 1;
  const p = (a: number) => `${Math.sin(a).toFixed(4)} ${(-Math.cos(a)).toFixed(4)}`;
  let from = 0;
  return v.map((a) => {
    const [a0, a1] = [from, from + (a / sum) * TURN];
    from = a1;
    return { d: a >= sum ? 'M0 -1A1 1 0 1 1 0 1A1 1 0 1 1 0 -1Z' : `M0 0L${p(a0)}A1 1 0 ${a1 - a0 > Math.PI ? 1 : 0} 1 ${p(a1)}Z`, from: a0, to: a1 };
  });
}

/** Where a text of this size (in radii) lies completely inside a slice; undefined: nowhere. */
export function insideSlice({ from, to }: { from: number; to: number }, w: number, h: number): { x: number; y: number } | undefined {
  const mid = (from + to) / 2;
  for (const far of [0.68, 0.62, 0.56, 0.5, 0.44]) {
    const [x, y] = [far * Math.sin(mid), -far * Math.cos(mid)];
    const inside = [x - w / 2, x + w / 2].every((cx) =>
      [y - h / 2, y + h / 2].every((cy) => {
        const angle = (Math.atan2(cx, -cy) + TURN) % TURN;
        return Math.hypot(cx, cy) < 0.97 && (to - from >= TURN - 1e-9 || (angle > from + 0.02 && angle < to - 0.02));
      }),
    );
    if (inside) return { x, y };
  }
  return undefined;
}
