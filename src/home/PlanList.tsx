// 오늘 할 것: each row starts its exercise with one tap; a game never played shows its rules first.
import { useRef } from 'react';
import type { Module } from '../types/state';
import { loadConfig } from '../abc/prefs';
import { nextDir, type LetterStats } from '../abc/stats';
import { WHY_AGAIN, WHY_LEFT } from '../apt/hub/words';
import { startReview, startSpec } from '../apt/start';
import { Icon, type IconName } from '../components/Icon';
import { startGame } from '../games/launch';
import { savedOptions } from '../games/registry';
import type { GameInfo } from '../games/types';
import { diffDays, dayKey } from '../lib/dates';
import { link, navigate } from '../lib/router';
import { unlockAudio } from '../lib/sfx';
import { useStore } from '../state/store';
import type { Plan, Task, Why } from './plan';

const ABC_SUB = { a2n: '글자를 보고 몇 번째인지 맞히기', n2a: '몇 번째인지 보고 글자 맞히기', mix: '두 방향을 섞어서 맞히기' } as const;
const WHY: Record<Why, string> = { weak: '요즘 자주 틀려요', new: '아직 안 풀어 본 유형', rest: '오랜만이에요', left: WHY_LEFT, again: WHY_AGAIN };

interface Row {
  icon: IconName;
  m: Module;
  title: string;
  sub: string;
  start: () => unknown;
}

/** Straight into 연습 with the options of last time; the page of the game when it cannot be loaded right now. */
async function openGame(g: GameInfo): Promise<void> {
  const here = location.hash;
  const m = await g.load().catch(() => null);
  if (location.hash !== here) return; // the learner went somewhere else meanwhile
  if (m) startGame(g.id, 'practice', savedOptions(g.id, m.default));
  else navigate(link('/games', g.id));
}

function rowOf(t: Task, day: string, setSize: number, letters: LetterStats): Row {
  switch (t.kind) {
    case 'review':
      return {
        icon: 'repeat',
        m: 'apt',
        title: t.done ? '오답 복습' : `오답 복습 ${t.left}문제`,
        sub: t.done ? '오늘 볼 오답을 다 풀었어요' : t.left > setSize ? `다시 풀 때가 됐어요 · ${setSize}문제씩` : '다시 풀 때가 됐어요',
        // nothing is due any more: the wrong ones can still be solved from the notes
        start: () => (t.done ? navigate('/notes') : startReview('#/')),
      };
    case 'type':
      return {
        icon: 'apt',
        m: 'apt',
        title: `${t.type.name} ${t.count}문제`,
        sub: `${t.area.exam} ${t.area.name} · ${t.done || (t.why === 'new' && t.today) ? `오늘 ${t.today}문제 풀었어요` : WHY[t.why]}`,
        start: () => startSpec(t.type.name, { types: [t.type.id] }, '#/', { count: 5 }),
      };
    case 'game': {
      const gap = t.at ? diffDays(dayKey(t.at), day) : 0;
      return {
        icon: 'game',
        m: 'game',
        title: `${t.game.name} 한 판`,
        sub: t.done ? '오늘 했어요' : t.at ? `마지막으로 한 지 ${gap}일 됐어요` : '아직 안 해 본 게임',
        start: () => (t.at ? openGame(t.game) : navigate(link('/games', t.game.id))),
      };
    }
    case 'abc': {
      const cfg = loadConfig();
      const dir = nextDir(letters, cfg.dir);
      return { icon: 'abc', m: 'abc', title: cfg.len === 60 ? '알파벳 60초' : '알파벳 20문제', sub: t.done ? '오늘 했어요' : ABC_SUB[dir], start: () => navigate(`/abc/play?dir=${dir}`) };
    }
  }
}

/** `lead`: the first open row is the next step of the screen (not while an unfinished set waits above). */
export function PlanList({ plan, day, setSize, lead }: { plan: Plan; day: string; setSize: number; lead: boolean }) {
  // a second tap while the first one is still opening the exercise does nothing
  const busy = useRef(false);
  const letters = useStore((s) => s.abc.letters);
  const run = async (start: Row['start']) => {
    if (busy.current) return;
    busy.current = true;
    unlockAudio();
    try {
      await start();
    } finally {
      setTimeout(() => (busy.current = false), 600);
    }
  };
  const next = lead ? plan.tasks.find((t) => !t.done) : undefined;
  return (
    <div className="list">
      {plan.tasks.map((t) => {
        const r = rowOf(t, day, setSize, letters);
        return (
          <button key={t.kind} type="button" data-m={r.m} className={`li hm-task ${t.done ? 'done' : ''} ${t === next ? 'next' : ''}`} onClick={() => void run(r.start)}>
            <span className="hm-task-i">
              <Icon name={r.icon} size={22} />
            </span>
            <span className="grow">
              <span className="hm-task-t">{r.title}</span>
              <span className="hm-task-s">{r.sub}</span>
            </span>
            <span className="hm-go">
              {t.done ? <Icon name="check" title="했어요" /> : <Icon name="play" size={18} />}
            </span>
          </button>
        );
      })}
    </div>
  );
}
