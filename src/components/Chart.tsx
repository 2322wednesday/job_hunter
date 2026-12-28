// Charts with other numbers than the book prints (types/question.ts ChartOf): drawn here, every value printed. Bars and a
// line that have different units get two plots above each other instead of two scales in one.
import { Component, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { Icon } from './Icon';
import type { ChartOf } from '../types/question';
import { barPlot, besidePoints, insideSlice, linePlot, longest, slices, stackPlot, ticks, valueOf, widthOf, xLabels, type Plot } from '../lib/chart';
import { Rich } from './Rich';

type Series = ChartOf['series'][number] & { no: number };
interface Drawn {
  b: ChartOf;
  series: Series[];
  w: number;
  font: number;
}
/** The colour belongs to the series, wherever it is drawn. */
const colour = (no: number) => ({ '--s': `var(--c${(no % 6) + 1})`, '--on': `var(--c${(no % 6) + 1}-on)` }) as CSSProperties;

// ---------------------------------------------------------------- marks and names
const SHAPES = [
  'M-4 0A4 4 0 1 1 4 0A4 4 0 1 1 -4 0Z',
  'M-3.7 -3.7H3.7V3.7H-3.7Z',
  'M0 -4.8L4.6 3.6H-4.6Z',
  'M0 -5.2L5.2 0L0 5.2L-5.2 0Z',
  'M0 4.8L4.6 -3.6H-4.6Z',
  'M-5 -1.6H-1.6V-5H1.6V-1.6H5V1.6H1.6V5H-1.6V1.6H-5Z',
];

function Key({ s, line }: { s: { no: number }; line: boolean }) {
  return (
    <svg className="ch-key" width={line ? 22 : 11} height="12" viewBox={line ? '-11 -6 22 12' : '0 0 11 12'} style={colour(s.no)} aria-hidden>
      {line ? (
        <>
          <path className="ch-line" d="M-11 0H11" />
          <path className="ch-dot" d={SHAPES[s.no % 6]} />
        </>
      ) : (
        <rect className="ch-fill" y=".5" width="11" height="11" rx="3" />
      )}
    </svg>
  );
}

const Name = ({ s, line }: { s: Series; line: boolean }) => (
  <span className="ch-name">
    <Key s={s} line={line} />
    <span>
      <Rich text={s.name} />
    </span>
  </span>
);

// ---------------------------------------------------------------- lines, bars, stacked bars
const bar = (x: number, y: number, w: number, h: number, down: boolean) => {
  const r = Math.min(4, w / 2, h);
  return down
    ? `M${x} ${y}H${x + w}V${y + h - r}Q${x + w} ${y + h} ${x + w - r} ${y + h}H${x + r}Q${x} ${y + h} ${x} ${y + h - r}Z`
    : `M${x} ${y + h}V${y + r}Q${x} ${y} ${x + r} ${y}H${x + w - r}Q${x + w} ${y} ${x + w} ${y + r}V${y + h}Z`;
};

function Marks({ kind, series, plot }: { kind: 'line' | 'bar' | 'stack'; series: Series[]; plot: Plot }) {
  if (kind === 'line') {
    return (
      <>
        {series.map((s, i) => {
          let pen = 'M';
          const d = plot.marks[i].map((m) => (m ? `${pen}${m.x} ${m.y}${((pen = 'L'), '')}` : ((pen = 'M'), ''))).join('');
          return <path key={s.no} className="ch-line" style={colour(s.no)} d={d} />;
        })}
        {series.map((s, i) =>
          plot.marks[i].map((m, j) => m && <path key={`${s.no}-${j}`} className="ch-dot" style={colour(s.no)} d={SHAPES[s.no % 6]} transform={`translate(${m.x} ${m.y})`} />),
        )}
      </>
    );
  }
  return (
    <>
      {series.map((s, i) =>
        plot.marks[i].map(
          (m, j) =>
            m &&
            (kind === 'bar' ? (
              <path key={`${s.no}-${j}`} className="ch-fill" style={colour(s.no)} d={bar(m.x, m.y, m.w, m.h, valueOf(s.v[j])! < 0)} />
            ) : (
              <rect key={`${s.no}-${j}`} className="ch-fill" style={colour(s.no)} x={m.x} y={m.y} width={m.w} height={m.h} rx="2" />
            )),
        ),
      )}
    </>
  );
}

/** what a line may break into */
const words = (texts: string[]) => texts.flatMap((t) => t.split(/(?<=[ ·])/));
/** "전기·전자·기계" may break behind its points */
const parted = (t: string) => t.replace(/(?<=\S)·(?=\S)/g, '·\u200b');

function Columns({ b, series, w, font, still }: Drawn & { still?: boolean }) {
  /** the column that was tapped, or is under the mouse */
  const [at, setAt] = useState<number>();
  const [open, setOpen] = useState(false);
  const n = b.x.length;
  const { parts, width, beside } = useMemo(() => {
    const lines = series.filter((s) => s.line || b.kind === 'line');
    const others = series.filter((s) => !lines.includes(s));
    const groups = [
      { kind: 'line' as const, list: lines, h: others.length ? 5.5 * font + 34 : lines.length > 2 ? 200 : still ? 118 : 160 },
      { kind: b.kind === 'stack' ? ('stack' as const) : ('bar' as const), list: others, h: b.kind === 'stack' ? (still ? 150 : 210) : lines.length ? 130 : still ? 112 : 160 },
    ].filter((g) => g.list.length);
    const plots = (width: number) =>
      groups.map((g) => ({
        ...g,
        plot: { line: linePlot, bar: barPlot, stack: stackPlot }[g.kind](
          g.list.map((s) => s.v),
          width,
          g.h,
          font,
        ),
      }));
    // two steps to a row give its texts twice the room (a little less for the outer ones, which stay inside the frame);
    // what needs more scrolls
    const row = (texts: string[], gap: number) => (longest(texts) * font + gap) * n * 0.6;
    const least = Math.max(w, row(words(xLabels(b.x, 0, font).low), 2));
    const closed = plots(least);
    const beside = closed.every((g) => g.plot.labels);
    if (beside && !open) return { parts: closed, width: least, beside };
    // the values stand in rows below, each under its mark
    const width = Math.max(least, row(series.flatMap((s) => s.v), 4));
    const parts = width > least ? plots(width) : closed;
    return { parts, width, beside: beside && parts.every((g) => g.plot.labels) };
  }, [b, series, w, font, n, still, open]);
  const rows = !beside || open;
  const labels = xLabels(b.x, width / n, font);
  /** narrow columns: every other text stands one line lower, the outer ones keep inside the frame */
  const steps = (texts: string[]) => longest(texts) * font + 2 > width / n;
  const place = (i: number, lower: boolean): CSSProperties => ({
    gridColumn: i + 1,
    ...(lower && { gridRow: 1 + (i % 2), justifySelf: i === 0 ? 'start' : i === n - 1 ? 'end' : 'center' }),
  });
  const low = steps(words(labels.low));
  const grid = { gridTemplateColumns: `repeat(${n}, minmax(0, 1fr))` };
  const cls = (i: number) => (at === i ? 'on' : at === undefined ? undefined : 'off');
  const names = (list: Series[], line: boolean) =>
    list.some((s) => s.name) && (
      <div className="ch-names">
        {list.map((s) => (
          <Name key={s.no} s={s} line={line} />
        ))}
      </div>
    );
  return (
    <>
      {parts.length === 1 && beside && (series.length > 1 ? names(series, parts[0].kind === 'line') : <Only b={b} />)}
      <div className={`ch-scroll ${width > w ? 'wide' : ''}`} tabIndex={width > w && !still ? 0 : undefined}>
        <div style={{ width }}>
          {parts.map(({ kind, list, h, plot }) => (
            <div key={kind}>
              {parts.length > 1 && names(list, kind === 'line')}
              <svg className="ch-plot" width={width} height={h} aria-hidden onPointerLeave={(e) => e.pointerType === 'mouse' && setAt(undefined)}>
                {at !== undefined && <rect className="ch-at" x={(at * width) / n} y="0" width={width / n} height={h} rx="6" />}
                {kind === 'line' && plot.base !== undefined && <path className="ch-base zero" d={`M${plot.zero ? font : 0} ${plot.base}H${width}`} />}
                <Marks kind={kind} series={list} plot={plot} />
                {kind !== 'line' && plot.base !== undefined && <path className="ch-base" d={`M0 ${plot.base}H${width}`} />}
                {plot.zero && (
                  <text className="ch-zero" x="0" y={plot.base} dy=".35em">
                    0
                  </text>
                )}
                {beside &&
                  plot.labels!.map((l, i) => (
                    <text
                      key={i}
                      className={`ch-v ${kind} ${cls(l.col) ?? ''}`}
                      style={kind === 'stack' ? colour(list[Math.floor(i / n)].no) : undefined}
                      x={l.x}
                      y={l.y}
                      dy=".35em"
                    >
                      {l.t}
                    </text>
                  ))}
                {!still && b.x.map((_, i) => (
                  <rect
                    key={i}
                    className="ch-hit"
                    x={(i * width) / n}
                    y="0"
                    width={width / n}
                    height={h}
                    onPointerEnter={(e) => e.pointerType === 'mouse' && setAt(i)}
                    onClick={() => setAt(at === i ? undefined : i)}
                  />
                ))}
              </svg>
            </div>
          ))}
          <div className={`ch-x ${low ? 'steps' : ''}`} style={grid}>
            {labels.low.map((t, i) => (
              <span key={i} className={cls(i)} style={place(i, low)}>
                {parted(t)}
              </span>
            ))}
            {labels.high?.map((g, i) => (
              <span key={g.t} className="ch-high" style={{ gridColumn: `${1 + labels.high!.slice(0, i).reduce((sum, x) => sum + x.n, 0)} / span ${g.n}` }}>
                {g.t}
              </span>
            ))}
          </div>
          {rows &&
            series.map((s) => (
              <div key={s.no} className="ch-row">
                {s.name && <Name s={s} line={b.kind === 'line' || !!s.line} />}
                <div className={`ch-values ${steps(s.v) ? 'steps' : ''}`} style={grid}>
                  {s.v.map((t, i) => (
                    <span key={i} className={cls(i)} style={place(i, steps(s.v))}>
                      {t || '–'}
                    </span>
                  ))}
                </div>
              </div>
            ))}
        </div>
      </div>
      {beside && !still && (
        <button type="button" className="ch-more" aria-expanded={open} onClick={() => setOpen(!open)}>
          <Icon name="list" size={16} /> {open ? '표 접기' : '값을 표로 보기'}
        </button>
      )}
    </>
  );
}

/** The name of the only series, when the title does not say it: "비중(%)". */
const Only = ({ b }: { b: ChartOf }) => {
  const name = b.series[0].name;
  return name && !b.title?.includes(name) ? (
    <p className="ch-axis">
      <Rich text={name} />
    </p>
  ) : null;
};

// ---------------------------------------------------------------- lying bars
function Lying({ b, series, w: whole, font, still }: Drawn & { still?: boolean }) {
  const wide = (t: string) => widthOf(t) * font;
  // of a choice the names stand beside the bars, if they are short: five charts are to be compared
  const side = still && wide(' ') + longest(b.x) * font <= whole * 0.4 ? { width: longest(b.x) * font + 8 } : undefined;
  const w = whole - (side?.width ?? 0);
  const values = series.map((s) => s.v.map((t) => valueOf(t) ?? 0));
  const names =
    series.length > 1 ? (
      <div className="ch-names">
        {series.map((s) => (
          <Name key={s.no} s={s} line={false} />
        ))}
      </div>
    ) : (
      <Only b={b} />
    );
  if (b.kind !== 'stack') {
    // beside each end room for a value; bars below zero lie to the left of the line on which the others begin
    const text = longest(series.flatMap((s) => s.v)) * font + 8;
    const [low, high] = [Math.min(0, ...values.flat()), Math.max(0, ...values.flat())];
    const unit = (w - text * (low < 0 ? 2 : 1)) / (high - low || 1);
    const zero = low < 0 ? text - low * unit : 0;
    return (
      <>
        {names}
        {b.x.map((x, i) => (
          <div key={x} className={`ch-lying ${side ? 'beside' : ''}`}>
            <span style={side}>{x}</span>
            <div>
              {series.map((s, k) => {
                const a = valueOf(s.v[i]);
                const down = a !== null && a < 0;
                return (
                  <div key={s.no} className={`ch-bar ${down ? 'down' : ''}`} style={{ ...colour(s.no), ...(down ? { width: zero } : { marginLeft: zero }) }}>
                    {a !== null && <i style={{ width: Math.max(1, Math.abs(values[k][i]) * unit) }} />}
                    {s.v[i] || '–'}
                  </div>
                );
              })}
            </div>
          </div>
        ))}
      </>
    );
  }
  // a value that is too wide for its part: of the last part it stands behind the bar, otherwise all of them stand below
  const share = b.x.map((_, i) => {
    const sum = values.reduce((n, v) => n + v[i], 0) || 1;
    return values.map((v) => v[i] / sum);
  });
  const fits = (k: number, i: number, width: number) => values[k][i] > 0 && wide(series[k].v[i]) + 4 <= share[i][k] * width;
  const last = series.at(-1)!;
  const spare = b.x.every((_, i) => fits(series.length - 1, i, w)) ? 0 : longest(last.v) * font + 6;
  const inside = b.x.every((_, i) => series.every((_, k) => (spare && k === series.length - 1) || fits(k, i, w - spare)));
  return (
    <>
      {names}
      {b.x.map((x, i) => (
        <div key={x} className={`ch-lying ${side ? 'beside' : ''}`}>
          <span style={side}>{x}</span>
          <div className="ch-parts">
            {series.map(
              (s, k) =>
                values[k][i] > 0 && (
                  <span key={s.no} style={{ ...colour(s.no), flexGrow: share[i][k] }}>
                    {inside && !(spare && s === last) && s.v[i]}
                  </span>
                ),
            )}
            {inside && spare > 0 && <b style={{ width: spare - 4 }}>{last.v[i]}</b>}
          </div>
          {!inside && (
            <div className="ch-names">
              {series.map((s) => (
                <span key={s.no} className="ch-name">
                  <Key s={s} line={false} />
                  <b>{s.v[i]}</b>
                </span>
              ))}
            </div>
          )}
        </div>
      ))}
    </>
  );
}

// ---------------------------------------------------------------- pies
function Pies({ b, series, w, font }: Drawn) {
  const many = series.length > 1;
  // as many side by side as leave room for a name and its value under each of them; four in two rows
  const item = (longest(words(b.x)) + longest(series.flatMap((s) => s.v))) * font + 26;
  const row = Math.max(1, Math.min(series.length, series.length === 4 ? 2 : 3, Math.floor((w + 10) / (item + 10))));
  const r = Math.round(Math.min(many ? w / row / 2 - 8 : w * 0.21, 78));
  return (
    <>
      {!many && <Only b={b} />}
      <div className={`ch-pies ${many ? 'many' : ''}`}>
        {series.map((s) => (
          <div key={s.no} className="ch-pie" style={many ? { flexBasis: `${Math.floor(90 / row)}%` } : undefined}>
            <svg width={2 * r + 4} height={2 * r + 4} viewBox={`${-r - 2} ${-r - 2} ${2 * r + 4} ${2 * r + 4}`} aria-hidden>
              {slices(s.v.map((t) => valueOf(t) ?? 0)).map((p, i) => {
                const at = insideSlice(p, (widthOf(s.v[i]) * font) / r, font / r);
                return (
                  <g key={i} style={colour(i)}>
                    <path className="ch-slice" d={p.d} transform={`scale(${r})`} />
                    {at && (
                      <text className="ch-v stack" x={at.x * r} y={at.y * r} dy=".35em">
                        {s.v[i]}
                      </text>
                    )}
                  </g>
                );
              })}
            </svg>
            {many && (
              <b>
                <Rich text={s.name} />
              </b>
            )}
            <ul>
              {b.x.map((x, i) => (
                <li key={x}>
                  <Key s={{ no: i }} line={false} />
                  <span>{parted(x)}</span>
                  <b>{s.v[i]}</b>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </>
  );
}

// ---------------------------------------------------------------- a value to the right, a value upwards
function Points({ b, series, w, font }: Drawn) {
  const h = Math.round(w * 0.72);
  const [px, py] = series.map((s) => s.v.map((t) => valueOf(t) ?? 0));
  const text = (n: number) => n.toLocaleString('en-US').replace('-', '−');
  const ty = ticks(Math.min(...py), Math.max(...py));
  // the first and the last number of an axis stand half outside the plot; across, only as many as have room side by side
  const half = (t: number) => (widthOf(text(t)) * font) / 2;
  const across = [4, 3, 2, 1].map((want) => {
    const t = ticks(Math.min(...px), Math.max(...px), want);
    return { t, left: Math.max(...ty.map((a) => 2 * half(a) + 6), half(t[0])), right: Math.max(14, half(t.at(-1)!)) };
  });
  const { t: tx, left, right } = across.find(({ t, left, right }) => (w - left - right) / (t.length - 1) >= 2 * Math.max(...t.map(half)) + 6) ?? across[3];
  const [top, foot] = [Math.max(8, 0.6 * font), 1.8 * font + 2];
  const sx = (a: number) => left + ((a - tx[0]) / (tx.at(-1)! - tx[0])) * (w - left - right);
  const sy = (a: number) => top + ((ty.at(-1)! - a) / (ty.at(-1)! - ty[0])) * (h - top - foot);
  const names = besidePoints(
    px.map((a, i) => ({ x: sx(a), y: sy(py[i]) })),
    b.x,
    { l: left, r: w, t: 0, b: h - foot + font / 2 },
    font,
  );
  return (
    <>
      <p className="ch-axis">
        ↑ <Rich text={series[1].name} />
      </p>
      <svg className="ch-plot" width={w} height={h} aria-hidden style={colour(0)}>
        {tx.map((t) => (
          <g key={t}>
            <path className="ch-grid" d={`M${sx(t)} ${top}V${h - foot}`} />
            <text className="ch-tick" x={sx(t)} y={h - foot + 1.25 * font} dy=".35em" textAnchor="middle">
              {text(t)}
            </text>
          </g>
        ))}
        {ty.map((t) => (
          <g key={t}>
            <path className="ch-grid" d={`M${left} ${sy(t)}H${w}`} />
            <text className="ch-tick" x={left - 5} y={sy(t)} dy=".35em" textAnchor="end">
              {text(t)}
            </text>
          </g>
        ))}
        {px.map((a, i) => (
          <path key={i} className="ch-dot" d={SHAPES[0]} transform={`translate(${sx(a)} ${sy(py[i])})`} />
        ))}
        {names.map((p, i) => (
          <text key={i} className="ch-v line" x={p.x} y={p.y} dy=".35em">
            {b.x[i]}
          </text>
        ))}
      </svg>
      <p className="ch-axis right">
        <Rich text={series[0].name} /> →
      </p>
    </>
  );
}

// ----------------------------------------------------------------
/** A drawing that fails must not take the whole question with it: its values stand there as text then. */
class Safe extends Component<{ b: ChartOf; children: ReactNode }, { of: ChartOf; failed: boolean }> {
  state = { of: this.props.b, failed: false };
  static getDerivedStateFromError = () => ({ failed: true });
  static getDerivedStateFromProps = ({ b }: { b: ChartOf }, s: { of: ChartOf }) => (s.of === b ? null : { of: b, failed: false });
  render() {
    const { b, children } = this.props;
    if (!this.state.failed) return children;
    return b.series.map((s, i) => (
      <p key={i} className="ch-axis">
        <Rich text={`${s.name ? `**${s.name}** ` : ''}${b.x.map((x, k) => `${x} ${s.v[k] || '–'}`).join(' · ')}`} />
      </p>
    ));
  }
}

/** The drawing alone; title, note and the table of its values are up to the caller (Blocks). `still`: a choice, which is a
 *  button itself, so nothing inside can be tapped; and lower, so that several of them can be compared. */
export function Chart({ b, still }: { b: ChartOf; still?: boolean }) {
  const box = useRef<HTMLDivElement>(null);
  const [room, setRoom] = useState<{ w: number; font: number }>();
  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    const measure = () => {
      const next = { w: el.clientWidth, font: parseFloat(getComputedStyle(el).fontSize) || 12 };
      setRoom((r) => (r && r.w === next.w && r.font === next.font ? r : next));
    };
    measure();
    if (typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(measure); // the page turns, or the learner chooses another text size
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const series = useMemo(() => b.series.map((s, no) => ({ ...s, no })), [b]);
  let inside: ReactNode = null;
  if (room?.w) {
    const all = { b, series, ...room };
    inside = b.kind === 'pie' ? <Pies {...all} /> : b.kind === 'points' ? <Points {...all} /> : b.flat ? <Lying {...all} still={still} /> : <Columns {...all} still={still} />;
  }
  return (
    <div className="ch">
      {still && (b.title || b.unit) && (
        <p className="ch-axis">
          <Rich text={[b.title, b.unit].filter(Boolean).join(' ')} />
        </p>
      )}
      <div ref={box}>
        <Safe b={b}>{inside}</Safe>
      </div>
    </div>
  );
}
