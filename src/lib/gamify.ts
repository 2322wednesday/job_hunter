// XP, daily goals, levels and streak rules (pure, unit-tested). The learner never loses anything:
// XP is never taken away, there are no hearts, and copy never threatens a loss.
import type { DayKey, DayStats, GoalTier, Module, Stats, Streak, StreakEvent } from '../types/state';
import { addDays, diffDays, weekStart } from './dates';

export const TIERS: Record<GoalTier, { label: string; xp: number; minutes: string; hint: string }> = {
  light: { label: '가볍게', xp: 40, minutes: '약 10분', hint: '문제 5개와 게임 한 판' },
  steady: { label: '꾸준히', xp: 80, minutes: '약 20분', hint: '문제 10개와 게임 두세 판' },
  hard: { label: '열심히', xp: 140, minutes: '약 35분', hint: '출퇴근길 양쪽을 다 쓰는 날' },
  intense: { label: '몰입', xp: 220, minutes: '약 55분', hint: '시험이 코앞일 때' },
};

export const XP = {
  /** a 인적성 question: thinking it through counts even when the answer is wrong */
  aptOk: 4,
  aptTry: 1,
  /** finishing a set of 5 or more */
  aptSet: 5,
  /** a wrong question answered right later */
  fixed: 2,
  /** games: per started minute of play */
  gameMinute: 4,
  /** alphabet: per 4 right answers */
  abcPer4: 1,
};

/** Smallest activity that counts for the streak. */
export const QUALIFY = { apt: 3, game: 1, abc: 20 } as const satisfies Record<Module, number>;

export const MAX_FREEZES = 2;
/** study days in a Monday–Sunday week that earn one streak protection */
export const FREEZE_WEEK_DAYS = 5;

const three = (v: Partial<Record<Module, number>> | undefined): Record<Module, number> => ({ apt: 0, game: 0, abc: 0, ...(v ?? {}) });

/** Missing or partial day records → full shape. */
export function normDay(d?: Partial<DayStats>): DayStats {
  return {
    xp: three(d?.xp),
    seconds: three(d?.seconds),
    n: three(d?.n),
    ok: three(d?.ok),
    sessions: d?.sessions ?? 0,
    foods: d?.foods ?? [],
    qualified: d?.qualified ?? false,
    ...(d?.goal && { goal: d.goal }),
  };
}

export function emptyStats(): Stats {
  return { totalXp: 0, days: {}, streak: { current: 0, longest: 0, lastDay: null, freezes: 1, frozenDays: [] } };
}

export const dayXp = (d: DayStats | undefined): number => (d ? d.xp.apt + d.xp.game + d.xp.abc : 0);

/** Each completed Mon–Sun week with enough study days earns one protection (at most MAX_FREEZES kept). */
function creditWeeks(s: Streak, days: Record<DayKey, DayStats>, today: DayKey, events: StreakEvent[]): void {
  const lastFull = addDays(weekStart(today), -7);
  let w = s.weekChecked ? addDays(s.weekChecked, 7) : lastFull;
  for (let guard = 0; diffDays(w, lastFull) >= 0 && guard < 60; guard++, w = addDays(w, 7)) {
    let n = 0;
    for (let i = 0; i < 7; i++) if (days[addDays(w, i)]?.qualified) n++;
    if (n >= FREEZE_WEEK_DAYS && s.freezes < MAX_FREEZES) {
      s.freezes += 1;
      events.push({ type: 'freeze-earned', value: s.freezes });
    }
    s.weekChecked = w;
  }
}

/** Registers the first counting activity of `today`; missed days are bridged with earned protections. */
export function touchStreak(streak: Streak, days: Record<DayKey, DayStats>, today: DayKey): { streak: Streak; events: StreakEvent[] } {
  if (streak.lastDay && diffDays(streak.lastDay, today) <= 0) return { streak, events: [] };
  const events: StreakEvent[] = [];
  const s: Streak = { ...streak, frozenDays: streak.frozenDays.slice(-90) };
  creditWeeks(s, days, today, events);
  const missed = s.lastDay ? diffDays(s.lastDay, today) - 1 : Infinity;
  if (missed <= s.freezes) {
    for (let i = 1; i <= missed; i++) s.frozenDays.push(addDays(s.lastDay!, i));
    if (missed > 0) events.push({ type: 'freeze-used', value: missed });
    s.freezes -= missed;
    s.current += 1;
    events.push({ type: 'extended', value: s.current });
  } else {
    s.current = 1;
    events.push({ type: 'started', value: 1 });
  }
  s.lastDay = today;
  s.longest = Math.max(s.longest, s.current);
  return { streak: s, events };
}

/**
 * The streak as shown today: still alive while the protections can bridge the gap. One that a finished week has earned
 * counts already, although only the next exercise writes it down (touchStreak).
 */
export function liveStreak(streak: Streak, days: Record<DayKey, DayStats>, today: DayKey): { current: number; doneToday: boolean; freezes: number } {
  if (!streak.lastDay) return { current: 0, doneToday: false, freezes: streak.freezes };
  const gap = diffDays(streak.lastDay, today);
  if (gap <= 0) return { current: streak.current, doneToday: true, freezes: streak.freezes };
  const s = { ...streak };
  creditWeeks(s, days, today, []);
  return { current: gap - 1 <= s.freezes ? s.current : 0, doneToday: false, freezes: s.freezes };
}

/** Level n needs 50·n·(n−1) total XP (L2 = 100, L5 = 1,000, L10 = 4,500). */
export function levelFor(totalXp: number): { level: number; into: number; need: number } {
  let level = 1;
  while (50 * (level + 1) * level <= totalXp && level < 99) level++;
  const floor = 50 * level * (level - 1);
  return { level, into: totalXp - floor, need: 100 * level };
}
