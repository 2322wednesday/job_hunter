// Draws the blocks of a question or solution: paragraphs, framed boxes, lists, tables, pictures.
import { createContext, memo, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type RefObject } from 'react';
import { createPortal } from 'react-dom';
import type { Block, Cell, ChartOf } from '../types/question';
import { borrowAsset, useLibrary } from '../pack/library';
import { Chart } from './Chart';
import { Icon } from './Icon';
import { Rich } from './Rich';
import { tableColumns } from './tableColumns';

/** Which pack the pictures below this point belong to. */
export const PackId = createContext('');

const ALIGN = { l: 'left', c: 'center', r: 'right' } as const;
const align = (a?: 'l' | 'c' | 'r'): CSSProperties | undefined => (a ? { textAlign: ALIGN[a] } : undefined);

export const Blocks = memo(function Blocks({ blocks }: { blocks: Block[] }) {
  return (
    <>
      {blocks.map((b, i) => (
        <One key={i} b={b} />
      ))}
    </>
  );
});

function One({ b }: { b: Block }) {
  switch (b.k) {
    case 'p':
      return (
        <p className="qb-p" style={align(b.a)}>
          <Rich text={b.t} />
        </p>
      );
    case 'box':
      return (
        <div className={`qb-box ${b.title ? 'titled' : ''}`}>
          {b.title && (
            <div className="qb-box-title">
              <Rich text={b.title} />
            </div>
          )}
          <Blocks blocks={b.b} />
        </div>
      );
    case 'list':
      return (
        <ul className="qb-list">
          {b.items.map((it, i) => (
            <li key={i}>
              <span className="qb-m">{it.m ?? '•'}</span>
              <span>
                <Rich text={it.t} />
              </span>
            </li>
          ))}
        </ul>
      );
    case 'table':
      return <TableBlock b={b} />;
    case 'grid': {
      const cols = Math.max(...b.rows.map((r) => r.length));
      return (
        <div className={`qb-grid ${cols > 7 ? 'many' : ''}`} style={{ gridTemplateColumns: `repeat(${cols}, minmax(auto, max-content))` }}>
          {b.rows.flatMap((r, i) =>
            r.map((c, j) => (
              <span key={`${i}-${j}`} style={{ gridRow: i + 1, gridColumn: j + 1 }}>
                <Rich text={c} />
              </span>
            )),
          )}
        </div>
      );
    }
    case 'img':
      return <Figure b={b} />;
    case 'chart':
      return <ChartFigure b={b} />;
  }
}

/** What the pack knows about a picture: its size. */
const useAsset = (id: string) => {
  const pack = useContext(PackId);
  return useLibrary((s) => s.packs.find((p) => p.pack.id === pack)?.pack.assets[id]);
};

/** A picture with its caption; under it "크게 보기" (large ones) and the printed values as a table. */
function Figure({ b }: { b: Extract<Block, { k: 'img' }> }) {
  const [table, setTable] = useState(false);
  const [open, setOpen] = useState(false);
  const large = (useAsset(b.id)?.w ?? 0) > 300;
  return (
    <figure className="qb-fig">
      {b.title && (
        <figcaption>
          <Rich text={b.title} />
        </figcaption>
      )}
      <PackImage id={b.id} alt={b.alt} zoom={{ open, set: setOpen }} />
      {(large || b.data) && (
        <div className="qb-tools">
          {large && (
            <button type="button" onClick={() => setOpen(true)}>
              <Icon name="zoom" size={16} /> 크게 보기
            </button>
          )}
          {b.data && (
            <button type="button" aria-expanded={table} onClick={() => setTable(!table)}>
              <Icon name="list" size={16} /> {table ? '표 접기' : '값을 표로 보기'}
            </button>
          )}
        </div>
      )}
      {/* many captions already say the unit */}
      {b.data && table && <TableBlock b={{ k: 'table', ...b.data, unit: b.data.unit && b.title?.includes(b.data.unit) ? undefined : b.data.unit }} />}
    </figure>
  );
}

const Caption = ({ title, unit }: { title?: string; unit?: string }) =>
  (title || unit) && (
    <div className="qb-cap">
      {title && (
        <span className="qb-cap-t">
          <Rich text={title} />
        </span>
      )}
      {unit && (
        <span className="qb-unit">
          <Rich text={unit} />
        </span>
      )}
    </div>
  );

/** A chart that the app draws. Nobody can read exact values from the place of a point: those get a table as well. */
const ChartFigure = ({ b }: { b: ChartOf }) => (
  <figure className="qb-fig">
    <Caption title={b.title} unit={b.unit && b.title?.includes(b.unit) ? undefined : b.unit} />
    <Chart b={b} />
    {b.kind === 'points' && <TableBlock b={{ k: 'table', head: [['', ...b.series.map((s) => s.name)]], rows: b.x.map((x, i) => [{ t: x, h: true }, ...b.series.map((s) => s.v[i])]) }} />}
    {b.note && (
      <p className="qb-note">
        <Rich text={b.note} />
      </p>
    )}
  </figure>
);

// ---------------------------------------------------------------- tables
const cellOf = (c: Cell) => (typeof c === 'string' ? { t: c } : c);

/**
 * A table that is a little too wide is set tighter; one that still does not fit scrolls sideways inside its
 * own frame, with the columns that name the rows staying in view.
 */
function TableBlock({ b }: { b: Extract<Block, { k: 'table' }> }) {
  const wrap = useRef<HTMLDivElement>(null);
  const [fit, setFit] = useState<'' | 'tight' | 'wide'>('');
  const columns = useMemo(() => tableColumns(b), [b]);
  useLayoutEffect(() => {
    const el = wrap.current;
    if (!el) return;
    const check = () => {
      // measured on the element itself: state would need one more round per step
      const over = (cls: string) => {
        el.className = `qb-scroll ${cls}`;
        return el.scrollWidth > el.clientWidth + 1;
      };
      const next = !over('') ? '' : !over('tight') ? 'tight' : 'wide';
      el.className = `qb-scroll ${next}`;
      setFit(next);
      if (next !== 'wide') return;
      // where the label columns stop: all of them side by side, or only the last ones that leave room for the numbers
      const widths = Array.from({ length: columns.labels }, (_, k) => el.querySelector<HTMLElement>(`[data-col='${k}'][colspan='1']`)?.offsetWidth ?? 0);
      let first = columns.labels - 1;
      for (let sum = widths[first]; first > 0 && sum + widths[first - 1] <= el.clientWidth / 2; first--) sum += widths[first - 1];
      const start = (k: number) => widths.slice(0, k).reduce((n, w) => n + w, 0);
      widths.forEach((_, k) => el.style.setProperty(`--col${k}`, `${start(k) - start(first)}px`));
    };
    check();
    if (typeof ResizeObserver === 'undefined') return;
    // the width of the page, or the text size chosen by the learner (then only the table inside changes its size)
    const room = () => `${el.clientWidth} ${getComputedStyle(el).fontSize}`;
    let last = room();
    const ro = new ResizeObserver(() => {
      if (room() === last) return;
      last = room();
      check();
    });
    ro.observe(el);
    if (el.firstElementChild) ro.observe(el.firstElementChild);
    return () => ro.disconnect();
  }, [b, columns]);
  const wide = fit === 'wide';
  const row = (cells: Cell[], head: boolean, key: number) => (
    <tr key={key}>
      {cells.map((raw, i) => {
        const c = cellOf(raw);
        const T = head || c.h ? 'th' : 'td';
        const col = columns[head ? 'head' : 'rows'][key][i];
        const label = col + (c.cs ?? 1) <= columns.labels;
        return (
          <T key={i} colSpan={c.cs ?? 1} rowSpan={c.rs} data-col={col} className={label ? 'qb-label' : undefined} style={{ ...align(c.a), ...(label && { left: `var(--col${col})` }) }}>
            <Rich text={c.t} />
          </T>
        );
      })}
    </tr>
  );
  return (
    <div className="qb-table">
      <Caption title={b.title} unit={b.unit} />
      <div ref={wrap} className={`qb-scroll ${fit}`} tabIndex={wide ? 0 : undefined} role={wide ? 'region' : undefined} aria-label={wide ? '옆으로 넘겨 보는 표' : undefined}>
        <table>
          {b.head && <thead>{b.head.map((r, i) => row(r, true, i))}</thead>}
          <tbody>{b.rows.map((r, i) => row(r, false, i))}</tbody>
        </table>
      </div>
      {b.note && (
        <p className="qb-note">
          <Rich text={b.note} />
        </p>
      )}
    </div>
  );
}

// ---------------------------------------------------------------- pictures
/** The address of a picture of the current pack: undefined = being read, null = it cannot be shown. */
function useAssetUrl(id: string): [string | null | undefined, () => void] {
  const pack = useContext(PackId);
  const [url, setUrl] = useState<string | null | undefined>(undefined);
  useEffect(() => {
    let live = true;
    const pic = borrowAsset(pack, id);
    void pic.url.then((u) => live && setUrl(u));
    return () => {
      live = false;
      pic.release();
    };
  }, [pack, id]);
  return [url, () => setUrl(null)];
}

/** A picture of the current pack. `zoom`: tap to look at it full screen. */
export function PackImage({ id, alt, zoom }: { id: string; alt: string; zoom?: { open: boolean; set: (open: boolean) => void } }) {
  const info = useAsset(id);
  const [src, broken] = useAssetUrl(id);
  if (src === null) return <span className="qb-missing">그림을 불러오지 못했어요</span>;
  // figure puzzles are cut from small scans: shown a little larger than their pixels, never wider than the page
  const k = info && info.w < 320 ? Math.min(1.3, 320 / info.w) : 1;
  const img = <img src={src} alt={alt} width={info && Math.round(info.w * k)} height={info && Math.round(info.h * k)} draggable={false} onError={broken} />;
  if (!zoom) return <span className="qb-img">{img}</span>;
  return (
    <>
      <button type="button" className="qb-img tap" aria-label={`크게 보기: ${alt}`} onClick={() => zoom.set(true)}>
        {img}
      </button>
      {zoom.open && src && <Zoom pics={[{ id, alt }]} onClose={() => zoom.set(false)} />}
    </>
  );
}

function ZoomPic({ id, alt, ...rest }: { id: string; alt: string; hidden: boolean; style: CSSProperties }) {
  const [src, broken] = useAssetUrl(id);
  return src ? <img src={src} alt={alt} draggable={false} onError={broken} {...rest} /> : null;
}

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

export interface ZoomPicture {
  id: string;
  alt: string;
  /** on its button when there are several */
  label?: string;
  /** shown under the picture */
  caption?: string;
}

/** While `box`, a layer in <body>, is open, nothing below it can be reached. Closing it gives back only what it took. */
export function useAlone(box: RefObject<HTMLElement | null>): void {
  useEffect(() => {
    // messages (role=status) are still read out
    const below = [...document.body.children].filter((el): el is HTMLElement => el instanceof HTMLElement && el !== box.current && !el.inert && el.role !== 'status');
    for (const el of below) el.inert = true;
    return () => {
      for (const el of below) el.inert = false;
    };
  }, [box]);
}

/**
 * Pictures over the whole screen: pinch or double-tap to zoom, drag to move, tap ✕ (or Escape) to close. Several of them
 * (the choices of a figure puzzle) lie on the same spot and keep the zoom: going to and fro shows what is different.
 */
export function Zoom({ pics, onClose }: { pics: ZoomPicture[]; onClose: () => void }) {
  const [n, setN] = useState(0);
  const [v, setV] = useState({ s: 1, x: 0, y: 0 });
  const layer = useRef<HTMLDivElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const pts = useRef(new Map<number, { x: number; y: number }>());
  const lastTap = useRef(0);
  const down = useRef({ x: 0, y: 0 });
  const moved = useRef(false);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      const step = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
      if (step) setN((i) => clamp(i + step, 0, pics.length - 1));
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose, pics.length]);

  useAlone(layer); // before the next effect: a button that is still inert takes no focus
  // back to the button that opened it (asked for before the ✕ takes the focus)
  const [opener] = useState(() => document.activeElement);
  useEffect(() => () => void (opener instanceof HTMLElement && opener.focus()), [opener]);

  /** zoom by `k` keeping the point (cx, cy) of the frame still; `dx, dy` = extra pan */
  const change = (k: number, cx: number, cy: number, dx = 0, dy = 0) =>
    setV((p) => {
      const s = clamp(p.s * k, 1, 6);
      const r = s / p.s;
      const w = box.current?.clientWidth ?? 0;
      const h = box.current?.clientHeight ?? 0;
      const lim = (size: number) => (size * (s - 1)) / 2 + size * 0.25;
      const ox = cx - w / 2;
      const oy = cy - h / 2;
      return { s, x: s === 1 ? 0 : clamp(ox - (ox - p.x) * r + dx, -lim(w), lim(w)), y: s === 1 ? 0 : clamp(oy - (oy - p.y) * r + dy, -lim(h), lim(h)) };
    });

  const at = (e: { clientX: number; clientY: number }) => {
    const r = box.current!.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  };

  return createPortal(
    <div ref={layer} className="zoomer" role="dialog" aria-modal="true" aria-label={pics.length > 1 ? '크게 보기' : pics[0].alt}>
      <div
        ref={box}
        className="zoomer-box"
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture?.(e.pointerId);
          pts.current.set(e.pointerId, at(e));
          moved.current = pts.current.size > 1;
          if (!moved.current) down.current = at(e);
        }}
        onPointerMove={(e) => {
          const prev = pts.current.get(e.pointerId);
          if (!prev) return;
          const cur = at(e);
          const other = [...pts.current.entries()].find(([id]) => id !== e.pointerId)?.[1];
          // a finger in a moving train slips a little: still a tap
          if (Math.hypot(cur.x - down.current.x, cur.y - down.current.y) > 10) moved.current = true;
          if (other) {
            const d0 = Math.hypot(prev.x - other.x, prev.y - other.y) || 1;
            const d1 = Math.hypot(cur.x - other.x, cur.y - other.y) || 1;
            change(d1 / d0, (cur.x + other.x) / 2, (cur.y + other.y) / 2, (cur.x - prev.x) / 2, (cur.y - prev.y) / 2);
          } else change(1, 0, 0, cur.x - prev.x, cur.y - prev.y);
          pts.current.set(e.pointerId, cur);
        }}
        onPointerUp={(e) => {
          const p = at(e);
          pts.current.delete(e.pointerId);
          if (moved.current || pts.current.size) return;
          const now = e.timeStamp;
          if (now - lastTap.current < 300) {
            change(v.s > 1.2 ? 1 / v.s : 2.5, p.x, p.y);
            lastTap.current = 0;
          } else lastTap.current = now;
        }}
        onPointerCancel={(e) => pts.current.delete(e.pointerId)}
        onWheel={(e) => {
          const p = at(e);
          change(e.deltaY < 0 ? 1.15 : 1 / 1.15, p.x, p.y);
        }}
      >
        {pics.map((p, i) => (
          <ZoomPic key={p.id} id={p.id} alt={p.alt} hidden={i !== n} style={{ transform: `translate(${v.x}px, ${v.y}px) scale(${v.s})` }} />
        ))}
      </div>
      <button type="button" className="icon-btn zoomer-x" aria-label="닫기" autoFocus onClick={onClose}>
        <Icon name="x" />
      </button>
      <div className="zoomer-foot">
        {pics[n].caption && <p className="zoomer-cap">{pics[n].caption}</p>}
        {pics.length > 1 && (
          <div className="zoomer-tabs" role="group" aria-label="그림 고르기">
            {pics.map((p, i) => (
              <button key={p.id} type="button" aria-pressed={i === n} onClick={() => setN(i)}>
                {p.label}
              </button>
            ))}
          </div>
        )}
        <div className="zoomer-hint">{pics.length > 1 ? '번호를 바꿔 누르며 비교해 봐요' : '두 손가락으로 확대 · 두 번 눌러 크게'}</div>
      </div>
    </div>,
    document.body,
  );
}
