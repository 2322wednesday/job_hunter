// End of every session: Hamchiz eats the snack, today's goal moves on, the streak in words, and a new stage when one
// was reached. Nothing here books anything except that a stage was seen (useGrowth).
import { useEffect, useState } from 'react';
import type { StreakEvent } from '../types/state';
import { Icon, type IconName } from '../components/Icon';
import { ProgressBar } from '../components/ui';
import { dayXp, levelFor, TIERS } from '../lib/gamify';
import { dayNum } from '../lib/dates';
import { prefersReducedMotion, useStudyDay } from '../lib/platform';
import { sfx } from '../lib/sfx';
import { bitesFor, cheeksFor, josa, shownStage } from '../pet/pet';
import { PixelPet } from '../pet/PixelPet';
import { useStore } from '../state/store';
import { Bubble } from './Bubble';
import { resultLine, streakLines } from './lines';
import { NameSheet } from './NameSheet';
import { useGrowth } from './useGrowth';
import { useNaming } from './useNaming';

export interface ResultPetProps {
  /** earned in the session that just ended */
  xp: number;
  events: StreakEvent[];
  food?: string;
  /** a good result: Hamchiz cheers a little more */
  good?: boolean;
}

/** The session whose snack is eaten: coming back from a question to the same result does not serve it again. */
let served: StreakEvent[] | null = null;

/** Today's XP before and after the session; a result opened again after midnight has nothing to add to the new day. */
export function goalMove(todayXp: number, xp: number): { before: number; after: number } {
  return { before: Math.max(0, todayXp - xp), after: todayXp };
}

export function ResultPet({ xp, events, food, good = false }: ResultPetProps) {
  const day = useStudyDay();
  const goal = TIERS[useStore((s) => s.settings.goalTier)].xp;
  const saved = useStore((s) => s.stats.days[day]);
  const today = dayXp(saved);
  const totalXp = useStore((s) => s.stats.totalXp);
  const { before, after } = goalMove(today, xp);
  const reached = before < goal && after >= goal;
  const level = levelFor(totalXp).level;

  // decided once, when the result opens
  const [again] = useState(() => served === events);
  const [eats] = useState(() => !again && !!food && shownStage(useStore.getState().pet, useStore.getState().stats.totalXp) > 0);
  const [ate, setAte] = useState(!eats);
  const [moved, setMoved] = useState(() => again || prefersReducedMotion());
  const { stage, from, show, grew, onShowEnd } = useGrowth(ate);
  const { naming, closeNaming } = useNaming(grew);

  useEffect(() => {
    if (moved) return;
    const t = window.setTimeout(() => setMoved(true), 600);
    return () => window.clearTimeout(t);
  }, [moved]);

  const end = () => {
    served = events;
    if (show) onShowEnd();
    else setAte(true);
  };

  const line = show === 'hatch' ? '어, 치즈가 흔들려요' : show === 'grow' ? '어, 몸이 간질간질해요' : resultLine({ stage, food, ate, good, reached, grew, empty: !xp }, dayNum(day) + (saved?.sessions ?? 0));
  const notes: { icon: IconName; text: string }[] = [...streakLines(events)];
  if (level > levelFor(Math.max(0, totalXp - xp)).level) notes.push({ icon: 'star', text: `레벨 ${level}${josa(String(level), '이/가')} 됐어요` });
  const cheer = good || reached || !!grew;

  return (
    <section className="card pet-result" aria-label="간식과 오늘 목표">
      <div className="pet-scene">
        <PixelPet
          stage={stage}
          from={from}
          size={128}
          crop={5}
          face="happy"
          cheeks={cheeksFor(moved || ate ? after : before, goal)}
          cheeksFrom={cheeksFor(before, goal)}
          bites={bitesFor(totalXp)}
          motion={show ?? (!ate ? 'eat' : cheer && !again ? 'hop' : 'idle')}
          food={food}
          onBite={sfx.bite}
          onEnd={end}
        />
        <div className="pet-side">
          {xp > 0 && <p className="pixel pet-xp">+{xp} XP</p>}
          <Bubble>{line}</Bubble>
        </div>
      </div>
      <div className="pet-goal">
        <div className="spread">
          <span className="h3">{after >= goal ? '오늘 목표를 채웠어요' : '오늘 목표'}</span>
          <span className="small muted num">
            {after} / {goal} XP
          </span>
        </div>
        <ProgressBar value={moved ? after : before} max={goal} tone={moved && after >= goal ? 'ok' : ''} label="오늘 목표" />
      </div>
      {notes.length > 0 && (
        <ul className="pet-notes">
          {notes.map((n) => (
            <li key={n.text}>
              <Icon name={n.icon} size={20} />
              {n.text}
            </li>
          ))}
        </ul>
      )}
      <NameSheet open={naming} onClose={closeNaming} />
    </section>
  );
}
