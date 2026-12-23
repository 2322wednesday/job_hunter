import { useCallback, useEffect, useState } from 'react';
import { DEFAULT_PET_NAME, type PetStage } from '../pet/pet';
import { useStore } from '../state/store';

/** the line about the hatching is read before the sheet covers it */
const WAIT_MS = 1500;

/** Opens the naming sheet once, right after the hatching, unless the learner has chosen a name already. */
export function useNaming(grew: PetStage | null): { naming: boolean; closeNaming: () => void } {
  const [naming, setNaming] = useState(false);
  const hatched = grew === 1;
  useEffect(() => {
    if (!hatched) return;
    const t = window.setTimeout(() => {
      const name = useStore.getState().pet?.name;
      if (!name || name === DEFAULT_PET_NAME) setNaming(true);
    }, WAIT_MS);
    return () => window.clearTimeout(t);
  }, [hatched]);
  const closeNaming = useCallback(() => setNaming(false), []);
  return { naming, closeNaming };
}
