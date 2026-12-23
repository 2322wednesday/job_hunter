import { bitesFor, cheeksFor, moodFor, shownStage, type PetMood, type PetStage } from '../pet/pet';
import { PixelPet } from '../pet/PixelPet';
import { dayXp, TIERS } from '../lib/gamify';
import { useStudyDay } from '../lib/platform';
import { useStore } from '../state/store';

/** Hamchiz alone. `size` = CSS px of the square; `stage` and `mood` default to the learner's own hamster today. */
export function PetFigure({ size = 96, mood, stage }: { size?: number; mood?: PetMood; stage?: PetStage }) {
  const day = useStudyDay();
  const pet = useStore((s) => s.pet);
  const totalXp = useStore((s) => s.stats.totalXp);
  const today = useStore((s) => s.stats.days[day]);
  const goal = TIERS[useStore((s) => s.settings.goalTier)].xp;
  const own = stage === undefined;
  return (
    <PixelPet
      stage={stage ?? shownStage(pet, totalXp)}
      size={size}
      face={mood ?? (own ? moodFor(today, goal) : 'normal')}
      cheeks={own ? cheeksFor(dayXp(today), goal) : 0}
      bites={own ? bitesFor(totalXp) : 0}
    />
  );
}
