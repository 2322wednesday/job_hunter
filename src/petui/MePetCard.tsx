// The card on 나: all stages (the ones still to come as shapes), days together, the name.
import { useState } from 'react';
import { Icon } from '../components/Icon';
import { dayKey, diffDays } from '../lib/dates';
import { useStudyDay } from '../lib/platform';
import type { DayKey } from '../types/state';
import { bitesFor, DEFAULT_PET_NAME, shownStage, STAGES, type PetStage } from '../pet/pet';
import { PixelPet } from '../pet/PixelPet';
import { shapePath } from '../pet/sprites';
import { useStore } from '../state/store';
import { NameSheet } from './NameSheet';

/** The first day counts as day 1; a clock that was set back never shows less. */
export const daysTogether = (createdAt: number, today: DayKey): number => Math.max(1, diffDays(dayKey(createdAt), today) + 1);

const num = (n: number): string => n.toLocaleString('ko-KR');

const SIZE = 64;
const CROP = 5;

function Shape({ stage }: { stage: PetStage }) {
  return (
    <svg className="pet-shape" width={SIZE} height={(SIZE * (32 - CROP)) / 32} viewBox={`0 ${CROP} 32 ${32 - CROP}`} shapeRendering="crispEdges" aria-hidden="true">
      <path d={shapePath(stage)} />
    </svg>
  );
}

export function MePetCard() {
  const day = useStudyDay();
  const pet = useStore((s) => s.pet);
  const totalXp = useStore((s) => s.stats.totalXp);
  const stage = shownStage(pet, totalXp);
  const [picked, setPicked] = useState<PetStage | null>(null);
  const [naming, setNaming] = useState(false);
  const at = STAGES[picked ?? stage];
  const known = at.stage <= stage;

  return (
    <section className="card pet-me" aria-label="햄스터">
      <div className="spread">
        <div>
          <h2 className="pixel pet-me-nm">{pet?.name ?? DEFAULT_PET_NAME}</h2>
          <p className="small muted num">{pet ? `함께한 지 ${daysTogether(pet.createdAt, day)}일째` : '아직 치즈 속에 있어요'}</p>
        </div>
        <button type="button" className="icon-btn" aria-label="이름 바꾸기" onClick={() => setNaming(true)}>
          <Icon name="pen" />
        </button>
      </div>
      <div className="pet-stages" role="group" aria-label="자라는 모습">
        {STAGES.map((s) => {
          const met = s.stage <= stage;
          return (
            <button key={s.stage} type="button" className={`${at.stage === s.stage ? 'on' : ''} ${met ? '' : 'later'}`} aria-pressed={at.stage === s.stage} onClick={() => setPicked(s.stage)}>
              {met ? <PixelPet stage={s.stage} size={SIZE} crop={CROP} bites={s.stage === stage ? bitesFor(totalXp) : 3} motion={at.stage === s.stage ? 'idle' : 'none'} /> : <Shape stage={s.stage} />}
              <span className="small">{s.name}</span>
            </button>
          );
        })}
      </div>
      <p className="small muted pet-me-d" role="status">
        {known ? at.desc : `${num(at.minXp)} XP가 되면 만나요. ${num(Math.max(0, at.minXp - totalXp))} XP 남았어요.`}
      </p>
      <NameSheet open={naming} onClose={() => setNaming(false)} />
    </section>
  );
}
