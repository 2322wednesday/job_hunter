// The card on 오늘: Hamchiz with today's snacks, a line that fits the moment, and how far it is to the next stage.
import { useEffect, useState } from 'react';
import { ProgressBar } from '../components/ui';
import { dayNum, kstHour } from '../lib/dates';
import { dayXp, normDay, TIERS } from '../lib/gamify';
import { useStudyDay } from '../lib/platform';
import { foodName } from '../pet/foods';
import { bitesFor, cheeksFor, DEFAULT_PET_NAME, growthOf, moodFor, STAGES } from '../pet/pet';
import { PixelPet } from '../pet/PixelPet';
import { useStore } from '../state/store';
import { Bubble } from './Bubble';
import { FoodIcon } from './FoodIcon';
import { GREW, linesFor } from './lines';
import { NameSheet } from './NameSheet';
import { useGrowth } from './useGrowth';
import { useNaming } from './useNaming';

/** most snacks drawn on the tray; the rest is counted */
const ON_TRAY = 5;

export function trayOf(foods: readonly string[]): { shown: string[]; more: number } {
  const shown = foods.length > ON_TRAY ? foods.slice(-(ON_TRAY - 1)) : [...foods];
  return { shown, more: foods.length - shown.length };
}

function Tray({ foods }: { foods: readonly string[] }) {
  const { shown, more } = trayOf(foods);
  const label = foods.length ? `오늘 간식 ${foods.length}개: ${[...new Set(foods)].map(foodName).join(', ')}` : '간식 접시가 비어 있어요';
  return (
    <div className="pet-tray" role="img" aria-label={label}>
      {shown.length === 0 && <span className="tiny">간식 접시</span>}
      {shown.map((f, i) => (
        <FoodIcon key={`${foods.length - shown.length + i}${f}`} id={f} />
      ))}
      {more > 0 && <span className="pet-more num">+{more}</span>}
    </div>
  );
}

/** The hour in Seoul, looked at again whenever the app comes back to the front. */
function useHour(): number {
  const [hour, setHour] = useState(() => kstHour());
  useEffect(() => {
    const look = () => document.visibilityState === 'visible' && setHour(kstHour());
    document.addEventListener('visibilitychange', look);
    return () => document.removeEventListener('visibilitychange', look);
  }, []);
  return hour;
}

export function TodayPet() {
  const day = useStudyDay();
  const hour = useHour();
  const totalXp = useStore((s) => s.stats.totalXp);
  const saved = useStore((s) => s.stats.days[day]);
  const goal = TIERS[useStore((s) => s.settings.goalTier)].xp;
  const name = useStore((s) => s.pet?.name) ?? DEFAULT_PET_NAME;
  const { stage, from, show, grew, onShowEnd } = useGrowth(true);
  const { naming, closeNaming } = useNaming(grew);
  const [taps, setTaps] = useState(0);
  const [tickled, setTickled] = useState(false);
  const [grewAt, setGrewAt] = useState(0);

  const { foods, sessions } = normDay(saved);
  const mood = moodFor(saved, goal);
  const bites = bitesFor(totalXp);
  const lines = linesFor({ stage, mood, hour, foods, bites }, dayNum(day) + sessions);
  const line = show === 'hatch' ? '어, 치즈가 흔들려요' : show === 'grow' ? '어, 몸이 간질간질해요' : grew && taps === grewAt ? GREW[grew] : lines[taps % lines.length];
  const growth = growthOf(totalXp);
  const waiting = show !== null;

  const awake = mood === 'sleepy' && taps > 0 ? 'normal' : mood;
  const face = tickled ? (mood === 'sleepy' && taps === 1 ? 'oh' : 'happy') : awake;

  return (
    <section className="card pet-today" aria-label={name}>
      <div className="pet-scene">
        <button
          type="button"
          className="pet-touch"
          aria-label={`${name} 쓰다듬기`}
          onClick={() => {
            if (waiting) return;
            setTaps((n) => n + 1);
            setTickled(true);
          }}
        >
          <PixelPet
            stage={stage}
            from={from}
            size={128}
            crop={5}
            face={face}
            cheeks={cheeksFor(dayXp(saved), goal)}
            bites={bites}
            motion={show ?? (taps ? 'hop' : 'idle')}
            motionKey={show ? '' : taps}
            onEnd={() => {
              setTickled(false);
              if (!waiting) return;
              setGrewAt(taps);
              onShowEnd();
            }}
          />
        </button>
        <div className="pet-side">
          <Bubble>{line}</Bubble>
          <Tray foods={foods} />
        </div>
      </div>
      <div className="pet-who">
        <span className="pixel pet-nm">{name}</span>
        {(waiting ? from : stage) > 0 && <span className="small muted">{STAGES[waiting ? from : stage].name}</span>}
        <span className="small muted num pet-next">{growth.text}</span>
      </div>
      <ProgressBar value={growth.progress} thin label={growth.text} />
      <NameSheet open={naming} onClose={closeNaming} />
    </section>
  );
}
