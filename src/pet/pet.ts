// Hamchiz: the learner's hamster (pure, unit-tested; no React, no store). It naps inside a block of cheese
// until the first finished session, then grows with total XP. It is never punished, never sick, never
// complains. Drawing: PixelPet.tsx + sprites.json. Saved as state.pet.
import type { DayStats, PetState } from '../types/state';
import { dayXp, levelFor } from '../lib/gamify';

export type PetStage = 0 | 1 | 2 | 3;
/** bites taken out of the cheese block, from the inside */
export type Bites = 0 | 1 | 2 | 3;
export type PetMood = 'sleepy' | 'normal' | 'happy';

export const DEFAULT_PET_NAME = 'Hamchiz';
export const PET_NAME_MAX = 10;

export interface StageInfo {
  stage: PetStage;
  name: string;
  desc: string;
  /** total XP at which the stage starts */
  minXp: number;
}

// Small and round at every stage: no adult form (the learner finds grown-up pets less cute).
export const STAGES: readonly StageInfo[] = [
  { stage: 0, name: '치즈 속', desc: '치즈 안에서 사각사각 소리가 나요', minXp: 0 },
  { stage: 1, name: '아기', desc: '치즈를 뚫고 나온 아기 햄스터', minXp: 5 },
  { stage: 2, name: '어린이', desc: '볼주머니가 제법 빵빵해졌어요', minXp: 700 },
  { stage: 3, name: '청소년', desc: '면접용 넥타이를 맨 든든한 단짝', minXp: 3200 },
];

export function stageFor(totalXp: number): PetStage {
  let s: PetStage = 0;
  for (const st of STAGES) if (totalXp >= st.minXp) s = st.stage;
  return s;
}

/** The cheese shows one bite per XP point earned before the first session ends. */
export const bitesFor = (xp: number): Bites => Math.max(0, Math.min(3, Math.floor(xp))) as Bites;

export interface Growth {
  stage: PetStage;
  stageName: string;
  level: number;
  /** 0..1 to the next stage; within the level at the final stage */
  progress: number;
  /** "어린이까지 320 XP"; without a promise at stage 0: 16 of 20 letters are 4 XP, one short of hatching */
  text: string;
}

export function growthOf(totalXp: number): Growth {
  const stage = stageFor(totalXp);
  const l = levelFor(totalXp);
  const next = STAGES[stage + 1];
  const base = { stage, stageName: STAGES[stage].name, level: l.level };
  if (stage === 0) return { ...base, progress: Math.min(1, totalXp / STAGES[1].minXp), text: totalXp > 0 ? '조금만 더 하면 치즈에서 나와요' : '연습하면 치즈를 갉아 먹고 나와요' };
  if (!next) return { ...base, progress: l.into / l.need, text: `Lv ${l.level + 1}까지 ${(l.need - l.into).toLocaleString('ko-KR')} XP` };
  const from = STAGES[stage].minXp;
  return { ...base, progress: (totalXp - from) / (next.minXp - from), text: `${next.name}까지 ${(next.minXp - totalXp).toLocaleString('ko-KR')} XP` };
}

/** The stage to draw: the last celebrated one until its celebration has been shown. */
export const shownStage = (pet: PetState | undefined, totalXp: number): PetStage => Math.min(stageFor(totalXp), pet?.seenStage ?? 0) as PetStage;

/** Stage waiting to be celebrated, or null. */
export function pendingStage(pet: PetState | undefined, totalXp: number): PetStage | null {
  const s = stageFor(totalXp);
  return s > (pet?.seenStage ?? 0) ? s : null;
}

/** sleepy = nothing done yet today, happy = today's goal reached. */
export function moodFor(today: DayStats | undefined, goalXp: number): PetMood {
  const xp = dayXp(today);
  if (xp <= 0) return 'sleepy';
  return xp >= goalXp ? 'happy' : 'normal';
}

/** Cheek pouches 0-3: how much of today's goal is packed away. */
export const cheeksFor = (xp: number, goalXp: number): 0 | 1 | 2 | 3 => Math.max(0, Math.min(3, Math.floor((xp / Math.max(1, goalXp)) * 3))) as 0 | 1 | 2 | 3;

// ---------------------------------------------------------------- names and Korean particles

const graphemes = (s: string): string[] =>
  typeof Intl !== 'undefined' && 'Segmenter' in Intl ? Array.from(new Intl.Segmenter('ko', { granularity: 'grapheme' }).segment(s), (x) => x.segment) : Array.from(s);

export const nameLength = (raw: string): number => graphemes(raw.trim()).length;

/** Trimmed, single-spaced, at most PET_NAME_MAX characters; empty → Hamchiz. */
export function cleanPetName(raw: string): string {
  const s = raw.normalize('NFC').replace(/\s+/g, ' ').trim();
  return graphemes(s).slice(0, PET_NAME_MAX).join('').trim() || DEFAULT_PET_NAME;
}

/** Final consonant of the last syllable as it is read (Latin letters and digits by their usual reading; "콩!" as 콩). */
function hasFinal(word: string): boolean {
  const c = word.replace(/[^\p{L}\p{N}]+$/u, '').slice(-1).toLowerCase();
  const code = c.charCodeAt(0);
  if (code >= 0xac00 && code <= 0xd7a3) return (code - 0xac00) % 28 !== 0;
  if (/[a-z]/.test(c)) return /[lmnbkptcgdq]/.test(c); // Hamchiz → 햄치즈 (no final)
  return /[013678]/.test(c);
}

/** josa('치즈', '이/가') → '가' */
export function josa(word: string, pair: '이/가' | '은/는' | '을/를' | '와/과' | '아/야'): string {
  const [withFinal, without] = pair === '와/과' ? ['과', '와'] : pair.split('/');
  return hasFinal(word) ? withFinal : without;
}
