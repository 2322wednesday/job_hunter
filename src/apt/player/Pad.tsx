// 연습장: finger drawing over the lower part of the screen, one sheet per question.
import { useCallback, useEffect, useRef, useState, type PointerEvent } from 'react';
import { Icon } from '../../components/Icon';
import { clearSheet, draw, isEmpty, onSheet, type InkOp, type Pt } from './ink';

/** The strokes of one question; changed in place, so a stroke never re-renders the question. */
export interface InkSheet {
  ops: InkOp[];
}

const RATIO = () => Math.min(3, window.devicePixelRatio || 1);
/** points closer than this (px) only add noise */
const STEP = 0.8;

export function Pad({ sheet, big, onBig, onClose }: { sheet: InkSheet; big: boolean; onBig: (big: boolean) => void; onClose: () => void }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [tool, setTool] = useState<'pen' | 'eraser'>('pen');
  const [, bump] = useState(0);
  const changed = () => bump((n) => n + 1);
  const live = useRef<{ id: number; op: Extract<InkOp, { pts: Pt[] }> } | null>(null);

  const redraw = useCallback(() => {
    const el = canvas.current;
    const ctx = el?.getContext('2d');
    if (!el || !ctx) return;
    const k = RATIO();
    const w = Math.round(el.clientWidth * k);
    const h = Math.round(el.clientHeight * k);
    if (el.width !== w || el.height !== h) {
      el.width = w;
      el.height = h;
    }
    ctx.setTransform(k, 0, 0, k, 0, 0);
    ctx.clearRect(0, 0, el.clientWidth, el.clientHeight);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = getComputedStyle(el).color;
    for (const op of onSheet(sheet.ops)) draw(ctx, op);
  }, [sheet]);

  useEffect(() => {
    const el = canvas.current!;
    redraw();
    const ro = new ResizeObserver(redraw);
    ro.observe(el);
    const dark = window.matchMedia('(prefers-color-scheme: dark)');
    // after the new colours are in place
    const later = () => requestAnimationFrame(redraw);
    dark.addEventListener('change', later);
    document.addEventListener('visibilitychange', later);
    // iOS: no magnifier, no scrolling, no selection while writing
    const hold = (e: TouchEvent) => e.preventDefault();
    el.addEventListener('touchstart', hold, { passive: false });
    return () => {
      ro.disconnect();
      dark.removeEventListener('change', later);
      document.removeEventListener('visibilitychange', later);
      el.removeEventListener('touchstart', hold);
    };
  }, [redraw]);

  const down = (e: PointerEvent<HTMLCanvasElement>) => {
    if (live.current || e.button > 0) return; // the palm, a second finger
    const r = e.currentTarget.getBoundingClientRect();
    e.currentTarget.setPointerCapture?.(e.pointerId);
    live.current = { id: e.pointerId, op: { k: tool, pts: [{ x: e.clientX - r.left, y: e.clientY - r.top }] } };
  };
  const move = (e: PointerEvent<HTMLCanvasElement>) => {
    const l = live.current;
    const ctx = e.currentTarget.getContext('2d');
    if (!l || l.id !== e.pointerId || !ctx) return;
    const r = e.currentTarget.getBoundingClientRect();
    const { pts } = l.op;
    const from = pts.length;
    const all = e.nativeEvent.getCoalescedEvents?.() ?? [];
    for (const p of all.length ? all : [e.nativeEvent]) {
      const x = p.clientX - r.left;
      const y = p.clientY - r.top;
      const last = pts[pts.length - 1];
      if (Math.hypot(x - last.x, y - last.y) >= STEP) pts.push({ x, y });
    }
    if (pts.length > from) draw(ctx, l.op, from, false);
  };
  const up = (e: PointerEvent<HTMLCanvasElement>) => {
    const l = live.current;
    if (!l || l.id !== e.pointerId) return;
    live.current = null;
    const ctx = e.currentTarget.getContext('2d');
    if (ctx) draw(ctx, l.op, l.op.pts.length, true);
    sheet.ops = [...sheet.ops, l.op];
    changed();
  };
  const change = (ops: InkOp[]) => {
    sheet.ops = ops;
    redraw();
    changed();
  };

  return (
    <section className={`pl-panel pl-pad ${big ? 'big' : ''}`} aria-label="연습장">
      <div className="pl-paper">
        {isEmpty(sheet.ops) && <p className="pl-paper-hint">손가락으로 써 보세요</p>}
        <canvas ref={canvas} role="img" aria-label="손으로 쓰는 연습장" onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} />
      </div>
      <div className="pl-tools" role="toolbar" aria-label="연습장 도구">
        <button type="button" className={`icon-btn ${tool === 'pen' ? 'on' : ''}`} aria-label="펜" aria-pressed={tool === 'pen'} onClick={() => setTool('pen')}>
          <Icon name="pen" />
        </button>
        <button type="button" className={`icon-btn ${tool === 'eraser' ? 'on' : ''}`} aria-label="지우개" aria-pressed={tool === 'eraser'} onClick={() => setTool('eraser')}>
          <Icon name="eraser" />
        </button>
        <button type="button" className="icon-btn" aria-label="되돌리기" disabled={!sheet.ops.length} onClick={() => change(sheet.ops.slice(0, -1))}>
          <Icon name="undo" />
        </button>
        <button type="button" className="icon-btn" aria-label="모두 지우기" disabled={isEmpty(sheet.ops)} onClick={() => change(clearSheet(sheet.ops))}>
          <Icon name="trash" />
        </button>
        <span className="grow" />
        <button type="button" className="btn text small pl-size" onClick={() => onBig(!big)}>
          {big ? '작게' : '크게'}
        </button>
        <button type="button" className="btn text small" onClick={onClose}>
          접기
        </button>
      </div>
    </section>
  );
}
