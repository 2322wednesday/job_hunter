// Hatching and growing up, exactly once per stage. The saved `seenStage` is the only memory: a show that was cut off
// (iOS closed the app, the learner left) plays again next time, one that ended never does.
import { useCallback, useEffect, useState } from 'react';
import { pendingStage, shownStage, type PetStage } from '../pet/pet';
import { persistNow, useStore } from '../state/store';

/** how long the line about a new stage stays before the next show starts */
export const GREW_MS = 2200;

export interface Growth {
  /** the stage to draw */
  stage: PetStage;
  from: PetStage;
  /** the show that is running */
  show: 'hatch' | 'grow' | null;
  /** the stage whose show has just ended here */
  grew: PetStage | null;
  onShowEnd: () => void;
}

/** `ready`: other things (a meal) come first. */
export function useGrowth(ready: boolean): Growth {
  const pet = useStore((s) => s.pet);
  const totalXp = useStore((s) => s.stats.totalXp);
  const from = shownStage(pet, totalXp);
  const pending = pendingStage(pet, totalXp);
  const [grew, setGrew] = useState<PetStage | null>(null);
  const more = pending !== null;

  useEffect(() => {
    if (grew === null || !more) return;
    const t = window.setTimeout(() => setGrew(null), GREW_MS);
    return () => window.clearTimeout(t);
  }, [grew, more]);

  const next = ready && more && grew === null ? ((from + 1) as PetStage) : null;
  const onShowEnd = useCallback(() => {
    if (next === null) return;
    useStore.getState().markPetSeen(next);
    void persistNow();
    setGrew(next);
  }, [next]);

  return { stage: next ?? from, from, show: next === null ? null : next === 1 ? 'hatch' : 'grow', grew, onShowEnd };
}
