// The strokes of the 연습장 (pure except for draw()). Coordinates are CSS px from the top left corner of the sheet, so a
// sheet stays as it is when the panel changes its size or the phone is turned.

export interface Pt {
  x: number;
  y: number;
}
export type InkOp = { k: 'pen' | 'eraser'; pts: Pt[] } | { k: 'clear' };

export const WIDTH = { pen: 2.4, eraser: 26 } as const;

/** What is still on the sheet: everything after the last "clear". */
export const onSheet = (ops: readonly InkOp[]): readonly InkOp[] => ops.slice(ops.findLastIndex((o) => o.k === 'clear') + 1);
export const isEmpty = (ops: readonly InkOp[]): boolean => !onSheet(ops).some((o) => o.k === 'pen');

/** A "clear" can be undone like a stroke; clearing an empty sheet leaves nothing to undo. */
export const clearSheet = (ops: InkOp[]): InkOp[] => (isEmpty(ops) ? ops : [...ops, { k: 'clear' }]);

const mid = (a: Pt, b: Pt): Pt => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });

type Ctx = Pick<CanvasRenderingContext2D, 'beginPath' | 'moveTo' | 'lineTo' | 'quadraticCurveTo' | 'stroke' | 'lineWidth' | 'globalCompositeOperation'>;

/**
 * Draws a stroke from its point number `from` on. Curves run through the midpoints between the points, so
 * every new point adds one smooth piece. `end` closes the last half piece.
 */
export function draw(ctx: Ctx, op: InkOp, from = 0, end = true): void {
  if (op.k === 'clear' || !op.pts.length) return;
  const { pts } = op;
  ctx.globalCompositeOperation = op.k === 'eraser' ? 'destination-out' : 'source-over';
  ctx.lineWidth = WIDTH[op.k];
  ctx.beginPath();
  if (pts.length === 1) {
    // a tap is a dot: a decimal point
    ctx.moveTo(pts[0].x, pts[0].y);
    ctx.lineTo(pts[0].x + 0.1, pts[0].y);
  } else {
    const i0 = Math.max(1, from);
    const start = i0 === 1 ? pts[0] : mid(pts[i0 - 2], pts[i0 - 1]);
    ctx.moveTo(start.x, start.y);
    for (let i = i0; i < pts.length; i++) {
      const m = mid(pts[i - 1], pts[i]);
      ctx.quadraticCurveTo(pts[i - 1].x, pts[i - 1].y, m.x, m.y);
    }
    if (end) ctx.lineTo(pts[pts.length - 1].x, pts[pts.length - 1].y);
  }
  ctx.stroke();
}
