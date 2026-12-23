// The finger on the field. Touching a cell shows at once what lifting the finger will do; a short diagonal stroke draws
// that diagonal; sliding away from the cell takes it all back.
import { useEffect, useRef, type PointerEvent } from 'react';
import { CELLS, SIZE, type Fences } from './field';
import { cost, wanted, type Change, type Point } from './finger';

interface Props {
  fences: Fences;
  /** the fence that a tap places */
  active: 1 | 2;
  clicks: number;
  live: boolean;
  onGhost: (g: Change | undefined) => void;
  onChange: (c: Change) => void;
}

export function Cells({ fences, active, clicks, live, onGhost, onChange }: Props) {
  const box = useRef<HTMLDivElement>(null);
  /** the finger on the field, and what lifting it now would do */
  const press = useRef<{ id: number; from: Point; change?: Change } | null>(null);
  useEffect(() => () => onGhost(undefined), [onGhost]); // the field goes away under the finger

  const place = (e: PointerEvent): Point => {
    const r = box.current!.getBoundingClientRect();
    return { x: ((e.clientX - r.left) / r.width) * SIZE, y: ((e.clientY - r.top) / r.height) * SIZE };
  };
  const aim = (at: Point) => {
    const change = wanted(press.current!.from, at, fences, active);
    const price = change ? cost(fences, change) : 0;
    press.current!.change = price && price <= clicks ? change : undefined;
    onGhost(press.current!.change);
  };
  const end = (keep: boolean) => {
    const change = press.current?.change;
    press.current = null;
    onGhost(undefined);
    if (keep && change && live) onChange(change);
  };

  // two thumbs: when the next finger lands anywhere (another cell, the other fence, 제출), the first has done its work
  const finish = useRef(end);
  useEffect(() => {
    finish.current = end;
  });
  useEffect(() => {
    const onNext = (e: globalThis.PointerEvent) => press.current && press.current.id !== e.pointerId && finish.current(true);
    window.addEventListener('pointerdown', onNext, { capture: true });
    return () => window.removeEventListener('pointerdown', onNext, { capture: true });
  }, []);

  return (
    <div
      ref={box}
      className="gm-pa-cells"
      onPointerDown={(e) => {
        if (!live || e.button > 0) return;
        const from = place(e);
        e.preventDefault();
        press.current = { id: e.pointerId, from };
        e.currentTarget.setPointerCapture(e.pointerId);
        aim(from);
      }}
      onPointerMove={(e) => {
        if (press.current?.id === e.pointerId) aim(place(e));
      }}
      onPointerUp={(e) => {
        if (press.current?.id !== e.pointerId) return;
        aim(place(e));
        end(true);
      }}
      onPointerCancel={(e) => {
        if (press.current?.id === e.pointerId) end(false);
      }}
    >
      {Array.from({ length: CELLS }, (_, i) => (
        <button
          key={i}
          type="button"
          tabIndex={-1}
          aria-disabled={!live || undefined}
          aria-label={`${Math.floor(i / SIZE) + 1}행 ${(i % SIZE) + 1}열, ${['비어 있음', '╱ 울타리', '╲ 울타리'][fences[i]]}`}
          // only for screen readers: a finger is handled above
          onClick={(e) => {
            const change: Change = { cell: i, fence: fences[i] ? 0 : active };
            if (e.detail === 0 && live && cost(fences, change) <= clicks) onChange(change);
          }}
        />
      ))}
    </div>
  );
}
