// The browser's back button and the swipe from the edge of the iPhone must not throw away a running game. While a play
// is open a second history entry with the same address lies on top: "back" takes only that one away (the router sees
// no change) and the game asks what to do.
import { useCallback, useEffect, useRef } from 'react';
import { goBack } from '../../lib/router';

const guarded = (): boolean => (history.state as { gmGuard?: boolean } | null)?.gmGuard === true;

/**
 * `active`: a play or its result is open. `onBack` is called when the learner went back: true = stay here (call `arm`
 * when the game goes on), false = leave. Returns `leave` for the close buttons.
 */
export function useBackGuard(active: boolean, home: string, onBack: () => boolean): { leave: () => void; arm: () => void } {
  const now = useRef(onBack);
  const leaving = useRef(false);
  const gone = useRef(false);
  useEffect(() => {
    now.current = onBack;
  });

  const arm = useCallback(() => {
    if (!guarded()) history.pushState({ gmGuard: true }, '', location.href);
  }, []);
  const go = useCallback(() => {
    if (gone.current) return;
    gone.current = true;
    goBack(home);
  }, [home]);

  useEffect(() => {
    if (active) arm();
  }, [active, arm]);
  useEffect(() => {
    const here = location.hash;
    const onPop = () => {
      if (location.hash !== here || guarded()) return;
      if (leaving.current || !now.current()) go();
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, [go]);

  const leave = useCallback(() => {
    if (leaving.current) return;
    leaving.current = true;
    if (!guarded()) return go();
    history.back(); // onPop does the rest
    setTimeout(go, 500); // a restored tab may have no entry below
  }, [go]);
  return { leave, arm };
}
