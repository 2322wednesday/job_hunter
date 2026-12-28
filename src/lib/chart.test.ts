import { describe, expect, it } from 'vitest';
import { barPlot, besidePoints, insideSlice, linePlot, slices, stackPlot, ticks, valueOf, widthOf, xLabels, type Label } from './chart';

const FONT = 12;
const box = (l: Label) => ({ l: l.x - (widthOf(l.t) * FONT) / 2, r: l.x + (widthOf(l.t) * FONT) / 2, t: l.y - FONT / 2, b: l.y + FONT / 2 });
const hit = (a: ReturnType<typeof box>, b: ReturnType<typeof box>) => a.l < b.r && b.l < a.r && a.t < b.b && b.t < a.b;
const clash = (labels: Label[]) => labels.some((a, i) => labels.some((b, j) => j > i && hit(box(a), box(b))));

/** the same numbers on every machine */
const random = (seed: number) => () => (seed = (seed * 48271) % 2147483647) / 2147483647;

describe('charts of the app', () => {
  it('reads printed values', () => {
    expect(['1,234', '−3.2%', '-5', '△7', '▼0.4', '▲7', '12.0', '약 40명', '–', ''].map(valueOf)).toEqual([1234, -3.2, -5, -7, -0.4, 7, 12, 40, null, null]);
  });

  it('writes a year once over its terms, and drops 년 where the columns are narrow', () => {
    expect(xLabels(['2023년 1학기', '2023년 2학기', '2024년 1학기'], 60, FONT)).toEqual({
      low: ['1학기', '2학기', '1학기'],
      high: [
        { t: '2023년', n: 2 },
        { t: '2024년', n: 1 },
      ],
    });
    expect(xLabels(['2023년', '2024년'], 60, FONT).low).toEqual(['2023년', '2024년']);
    expect(xLabels(['2023년', '2024년'], 30, FONT).low).toEqual(['2023', '2024']);
    // nothing to share: the names stay whole
    expect(xLabels(['2023년 상반기', '2024년 상반기'], 60, FONT)).toEqual({ low: ['2023년 상반기', '2024년 상반기'] });
  });

  it('puts every value beside its mark, or none of them', () => {
    let placed = 0;
    for (let seed = 1; seed <= 400; seed++) {
      const r = random(seed);
      const [columns, series, digits] = [2 + Math.floor(r() * 9), 1 + Math.floor(r() * 4), 1 + Math.floor(r() * 4)];
      const v = Array.from({ length: series }, () => Array.from({ length: columns }, () => String(Math.floor((r() - (seed % 3 ? 0 : 0.4)) * 10 ** digits)).replace('-', '−')));
      for (const plot of [linePlot(v, 300, 180, FONT), barPlot(v, 300, 180, FONT)]) {
        for (const m of plot.marks.flat()) expect(m && m.y >= 0 && m.y + m.h <= 180.01 && m.x >= -1 && m.x + m.w <= 301).toBe(true);
        if (!plot.labels) continue;
        placed++;
        expect(plot.labels.map((l) => l.t).sort()).toEqual(v.flat().sort());
        expect(clash(plot.labels)).toBe(false);
        for (const l of plot.labels) expect(box(l).t >= -0.01 && box(l).b <= 180.01 && box(l).l >= -1.01 && box(l).r <= 301.01).toBe(true);
      }
    }
    expect(placed).toBeGreaterThan(300);
  });

  it('draws the line of zero where a line crosses it, with a 0 where there is room', () => {
    const { base, zero, marks } = linePlot([['8.2%', '−3.4%', '1.3%']], 300, 118, FONT);
    expect(marks[0][0]!.y).toBeLessThan(base!);
    expect(marks[0][1]!.y).toBeGreaterThan(base!);
    expect(zero).toBe(true);
    expect(linePlot([['8.2%', '3.4%', '0%']], 300, 118, FONT).base).toBeUndefined();
    expect(linePlot([['0.1%', '−9%', '9%', '4%', '3%', '2%', '1%', '3%', '4%', '5%', '6%', '7%', '1%', '2%']], 300, 118, FONT).zero).toBe(false);
  });

  it('keeps values off a minus sign and inside the frame', () => {
    // wide values on many columns: the outer ones would hang over the edge
    const { labels } = linePlot([['100.0%', '103.7%', '107.4%', '111.1%', '114.8%', '118.5%', '122.2%', '125.9%']], 300, 160, FONT);
    expect(labels![0].x).toBeGreaterThan(300 / 16);
    expect(box(labels![0]).l).toBeCloseTo(0, 5);
    expect(box(labels!.at(-1)!).r).toBeCloseTo(300, 5);
    // a line that falls through both places, above on the left, below on the right: the minus sign stands on the left
    const [plus, minus] = [
      ['60', '10', '−50'],
      ['40', '−10', '−70'],
    ].map((v) => linePlot([v], 120, 160, FONT));
    expect(plus.labels![1].y).toBeLessThan(plus.marks[0][1]!.y);
    expect(minus.labels![1].y).toBeGreaterThan(minus.marks[0][1]!.y);
    // the line rises steeply through one corner of the place above the second and the first point: they stand below
    const steep = linePlot([['−18', '−44', '33', '9', '−11']], 290, 118, FONT);
    expect(steep.labels![1].y).toBeGreaterThan(steep.marks[0][1]!.y);
    const first = linePlot([['−31.2', '−3.9', '−5.1', '−4.3', '−6.2']], 290, 118, FONT);
    expect(first.labels![0].y).toBeGreaterThan(first.marks[0][0]!.y);
  });

  it('writes the larger one of two close values above the other', () => {
    let seed = 3;
    const next = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
    let close = 0;
    for (let k = 0; k < 3000; k++) {
      const v = [0, 1].map(() => Array.from({ length: 5 }, () => String(Math.round(100 + next() * 100))));
      const plot = linePlot(v, 339, 160, 11.7);
      if (!plot.labels) continue;
      for (let i = 0; i < 5; i++) {
        const [a, b] = [0, 1].map((s) => ({ v: Number(v[s][i]), y: plot.labels![2 * i + s].y }));
        if (a.v === b.v) continue;
        if (Math.abs(a.v - b.v) < 3) close++;
        expect(a.y < b.y, `${a.v} and ${b.v}`).toBe(a.v > b.v);
      }
    }
    expect(close).toBeGreaterThan(100);
  });

  it('names points without covering other names, points or the frame', () => {
    const frame = { l: 0, r: 300, t: 0, b: 200 };
    const at = [[20, 100], [60, 120], [100, 95], [112, 100], [124, 92], [292, 100], [150, 6], [160, 194]].map(([x, y]) => ({ x, y }));
    const names = ['광주', '강원', '대구', '충북', '부산', '서울', '울산', '인천'];
    const boxes = besidePoints(at, names, frame, FONT).map((p, i) => box({ ...p, t: names[i], col: i }));
    boxes.forEach((a, i) => {
      expect(a.l >= 0 && a.r <= 300 && a.t >= 0 && a.b <= 200, names[i]).toBe(true);
      boxes.forEach((b, j) => expect(i !== j && hit(a, b), `${names[i]} ${names[j]}`).toBe(false));
      at.forEach((p, j) => expect(hit(a, { l: p.x - 4, r: p.x + 4, t: p.y - 4, b: p.y + 4 }), `${names[i]} on ${names[j]}`).toBe(false));
    });
  });

  it('draws bars in proportion, standing on zero', () => {
    const { marks, base } = barPlot([['10', '20', '−5']], 300, 180, FONT);
    const [a, b, c] = marks[0].map((m) => m!);
    expect(b.h / a.h).toBeCloseTo(2, 5);
    expect(a.h / c.h).toBeCloseTo(2, 5);
    expect(a.y + a.h).toBeCloseTo(base!, 5);
    expect(c.y).toBeCloseTo(base!, 5);
  });

  it('piles up parts, the first one on top', () => {
    const { marks, labels } = stackPlot(
      [
        ['30', '50'],
        ['70', '50'],
      ],
      200,
      204,
      FONT,
    );
    expect(marks[0][0]!.y).toBeLessThan(marks[1][0]!.y);
    expect((marks[1][0]!.h + 2) / (marks[0][0]!.h + 2)).toBeCloseTo(7 / 3, 5);
    expect(labels!.map((l) => l.t)).toEqual(['30', '50', '70', '50']);
    // a part too thin for its number: no numbers inside at all
    expect(
      stackPlot(
        [
          ['1', '50'],
          ['99', '50'],
        ],
        200,
        204,
        FONT,
      ).labels,
    ).toBeUndefined();
  });

  it('leaves out a value that is not there', () => {
    const { marks, labels } = linePlot([['1', '', '3']], 300, 160, FONT);
    expect(marks[0][1]).toBeNull();
    expect(labels!.map((l) => l.t)).toEqual(['1', '3']);
  });

  it('finds whole steps for an axis', () => {
    expect(ticks(6.8, 16.1)).toEqual([5, 10, 15, 20]);
    expect(ticks(330, 420)).toEqual([300, 350, 400, 450]);
    expect(ticks(0.62, 0.95)).toEqual([0.6, 0.7, 0.8, 0.9, 1]);
  });

  it('cuts a circle into its shares', () => {
    const s = slices([50, 25, 25]);
    expect(s.map((p) => (p.to - p.from) / (2 * Math.PI))).toEqual([0.5, 0.25, 0.25]);
    expect(insideSlice(s[0], 0.3, 0.1)!.x).toBeGreaterThan(0); // the first one begins at the top and goes to the right
    expect(insideSlice(s[2], 0.3, 0.1)!.x).toBeLessThan(0);
    expect(insideSlice(s[2], 0.3, 0.1)!.y).toBeLessThan(0);
    expect(insideSlice(slices([3, 97])[0], 0.3, 0.1)).toBeUndefined();
    expect(insideSlice(slices([100, 0])[0], 0.3, 0.1)).toBeDefined();
  });
});
