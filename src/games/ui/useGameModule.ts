import { useEffect, useState } from 'react';
import type { GameInfo, GameModule } from '../types';

const loaded = new Map<string, GameModule>();

/** The code of a game, loaded when it is needed and there at once the next time. `failed`: offline before it was stored, or the app was updated meanwhile. */
export function useGameModule(info: GameInfo): { module?: GameModule; failed: boolean } {
  const [state, setState] = useState<{ module?: GameModule; failed: boolean }>(() => ({ module: loaded.get(info.id), failed: false }));
  useEffect(() => {
    let live = true;
    info.load().then(
      (m) => {
        loaded.set(info.id, m.default);
        if (live) setState({ module: m.default, failed: false });
      },
      () => live && setState({ failed: true }),
    );
    return () => {
      live = false;
    };
  }, [info]);
  return state;
}
