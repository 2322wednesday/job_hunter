// "Back" returns to the same place: filters, how much of a list was open, and the scroll position. Coming in by a
// new way (a tab, a link) starts fresh. In memory only: a cold start of the app begins at the top anyway.
import { useCallback, useLayoutEffect, useState } from 'react';

export interface Trail {
  /** paths from the first screen to the current one */
  stack: string[];
  /** the last move went back to the screen before */
  back: boolean;
}

/** The same bookkeeping as goBack() in lib/router: a move to the last but one screen is a step back. */
export function move({ stack }: Trail, to: string, replace = false): Trail {
  if (stack.at(-1) === to) return { stack, back: false };
  if (replace) return { stack: [...stack.slice(0, -1), to], back: false };
  if (stack.at(-2) === to) return { stack: stack.slice(0, -1), back: true };
  return { stack: [...stack, to].slice(-50), back: false };
}

const pathOf = (hash: string): string => hash.replace(/^#/, '').split('?')[0] || '/';

interface Memory {
  view?: unknown;
  y: number;
}
const memory = new Map<string, Memory>();
let trail: Trail = { stack: typeof location === 'undefined' ? [] : [pathOf(location.hash)], back: false };

/** Notes where the learner was, once per move, while the old screen is still on the page. */
function moved(e: Event) {
  const from = trail.stack.at(-1)!;
  const to = pathOf(location.hash);
  if (from === to) return;
  memory.set(from, { ...memory.get(from), y: window.scrollY });
  // navigate(…, { replace }) sends a hashchange of its own
  trail = move(trail, to, !e.isTrusted);
  const m = memory.get(to);
  if (!trail.back) memory.delete(to);
  // after a set the learner looks for the next step, not for the row where the last one began
  else if (m && from === '/run') m.y = 0;
}

if (typeof window !== 'undefined') {
  // popstate comes first for links and for "back"; at hashchange React may already have drawn the new screen
  window.addEventListener('popstate', moved, { capture: true });
  window.addEventListener('hashchange', moved, { capture: true });
}

/** useState for filters: still there after a question or a set was opened from this screen. */
export function useVisit<T extends object>(path: string, initial: T): [T, (patch: Partial<T>) => void] {
  const [view, setView] = useState<T>(() => ({ ...initial, ...(memory.get(path)?.view as T | undefined) }));
  const patch = useCallback(
    (p: Partial<T>) =>
      setView((v) => {
        const next = { ...v, ...p };
        memory.set(path, { y: 0, ...memory.get(path), view: next });
        return next;
      }),
    [path],
  );
  return [view, patch];
}

/** Scrolls to where the learner left this screen, or to the top. `ready` = the rows are on the page. */
export function useScrollBack(path: string, ready: boolean): void {
  useLayoutEffect(() => {
    if (!ready) return;
    const y = memory.get(path)?.y ?? 0;
    window.scrollTo(0, y);
    // the browser may restore a position of its own after this
    const id = requestAnimationFrame(() => Math.abs(window.scrollY - y) > 1 && window.scrollTo(0, y));
    return () => cancelAnimationFrame(id);
  }, [path, ready]);
}
