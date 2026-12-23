// The way out of the player: back to the page the set was started from, whatever lies in the history.
import { goBack, navigate } from '../../lib/router';

/** `then` runs once the player is no longer on screen (or as good as). */
export function leaveTo(from: string, then?: () => void): void {
  const target = from.startsWith('#') ? from : `#${from || '/apt'}`;
  let over = false;
  const land = () => {
    if (over) return;
    over = true;
    window.removeEventListener('hashchange', land);
    clearTimeout(timer);
    if (location.hash !== target) navigate(target, { replace: true });
    then?.();
  };
  const timer = setTimeout(land, 600);
  window.addEventListener('hashchange', land);
  goBack(target);
}
