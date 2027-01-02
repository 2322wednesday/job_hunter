// Job Hunter — persisted user state (this phone only, IndexedDB). Question packs live elsewhere (src/pack).

/** Study day "YYYY-MM-DD" (Asia/Seoul, 04:00 rollover — lib/dates.ts). */
export type DayKey = string;

/** 인적성 questions · 역량검사 games · alphabet order */
export type Module = 'apt' | 'game' | 'abc';

export type GoalTier = 'light' | 'steady' | 'hard' | 'intense';

export interface AptPrefs {
  /** questions per set */
  count: 5 | 10 | 20;
  /** 'smart' = due reviews and unseen first, then weak ones; 'book' = printed order */
  order: 'smart' | 'random' | 'book';
  /** 'now' = solution after every question; 'end' = like the test, results at the end */
  feedback: 'now' | 'end';
  /** 'pace' = shows the target time per question; 'exam' = the set ends when the total time is up; 'off' */
  timer: 'pace' | 'exam' | 'off';
  /** a question that is solved again: 'new' = with other numbers where there are any, 'book' = as printed */
  numbers: 'new' | 'book';
}

export interface Settings {
  onboarded: boolean;
  goalTier: GoalTier;
  sound: boolean;
  theme: 'system' | 'light' | 'dark';
  /** size of question text */
  textSize: 's' | 'm' | 'l';
  apt: AptPrefs;
  /** remind to back up after this many days */
  backupRemindDays: number;
}

/** What is remembered about one question. */
export interface QState {
  /** attempts and correct attempts */
  n: number;
  ok: number;
  /** the very first answer was right (absent in records without it: see atFirst) */
  first?: 0 | 1;
  /** seconds and choice of the very first answer: later ones are quick because the solution is known */
  firstSec?: number;
  firstPick?: number;
  /** last result, time (epoch ms), seconds used, choice picked (1-based, 0 = 모르겠어요) */
  last: 0 | 1;
  at: number;
  sec: number;
  pick: number;
  /** the last answer was given to this version with other numbers (twins.ts); absent = as printed */
  twin?: number;
  /** answered as printed since: the version before that, so that the next one is a new one and not the first again */
  past?: number;
  /** 오답 복습: stage 0-3 and the study day it is due; absent = not in review */
  box?: number;
  due?: DayKey;
}

export interface GameResult {
  at: number;
  /** 'real' = the test's own length and timing, no feedback */
  mode: 'practice' | 'real';
  /** main number in the unit of the game (src/games/registry.ts: %, 개, 점) */
  score: number;
  /** answered correctly / asked */
  ok: number;
  n: number;
  /** median response time (ms) when the game measures it */
  rt?: number;
  seconds: number;
  /** what was played, e.g. "2번째 전 · 천천히"; only plays with the same mode and variant are compared */
  variant?: string;
  /** the app was in the background meanwhile */
  paused?: boolean;
  /** per-category tallies for the weakness view: label → [ok, n] */
  parts?: Record<string, [number, number]>;
}

/** Alphabet trainer: one direction ("a2n" letter → number, "n2a" number → letter) of one letter. */
export interface LetterStat {
  n: number;
  ok: number;
  /** smoothed response time of correct answers (ms) */
  ms: number;
  /** smoothed share of right answers, 0-1; older records do not have it */
  recent?: number;
  at: number;
}
export type AbcDir = 'a2n' | 'n2a';

export interface AbcState {
  /** key `${dir}:${letter}` */
  letters: Record<string, LetterStat>;
  /** best number of correct answers in a 60 s sprint, per `${dir|'mix'}:${'choice'|'type'}` */
  best: Record<string, { ok: number; at: number }>;
}

export interface DayStats {
  xp: Record<Module, number>;
  seconds: Record<Module, number>;
  /** questions answered / correct (apt), rounds played (game), letters answered (abc) */
  n: Record<Module, number>;
  ok: Record<Module, number>;
  /** finished sessions */
  sessions: number;
  /** snacks won today, in order (pet/foods.ts ids) — Hamchiz's tray on 오늘 */
  foods: string[];
  /** a session counted for the streak */
  qualified: boolean;
  /** daily goal in XP when something was last booked on this day */
  goal?: number;
}

export interface Streak {
  current: number;
  longest: number;
  lastDay: DayKey | null;
  /** streak protections: earned ones up to 2, a gift on top */
  freezes: number;
  /** days covered by a protection */
  frozenDays: DayKey[];
  /**
   * The one protection given to everybody who used the app before 2027-01, when protections came late: 'new' = given, the
   * notice on 오늘 is still to be read. Absent in records from before. Lies here because older versions keep it.
   */
  gift?: 'none' | 'new' | 'seen';
}

export interface Stats {
  totalXp: number;
  days: Record<DayKey, DayStats>;
  streak: Streak;
}

export interface PetState {
  /** 1-10 characters */
  name: string;
  createdAt: number;
  hatchedAt?: number;
  /** highest stage whose celebration was shown */
  seenStage?: number;
}

/** What a set is drawn from (src/apt/select.ts). Absent fields do not restrict. */
export interface SetSpec {
  types?: string[];
  subs?: string[];
  /** pack ids */
  packs?: string[];
  /** never answered · in 오답 복습 · 오답 복습 due today · bookmarked */
  status?: 'new' | 'wrong' | 'due' | 'marked';
}

export interface RunAnswer {
  /** 1-based choice, 0 = 모르겠어요, null = seen but not answered */
  pick: number | null;
  /** seconds spent on the question, over all visits */
  sec: number;
  /** present once the answer is marked and recorded: it is never booked a second time */
  ok?: boolean;
}

/** What happened to the streak, for the result screens. */
export interface StreakEvent {
  type: 'started' | 'extended' | 'freeze-used' | 'freeze-earned';
  value: number;
}

/** The set being solved: saved after every answer so that it survives iOS closing the app (src/apt/run.ts). */
export interface AptRun {
  id: string;
  title: string;
  /** hash route to go back to, e.g. "#/apt/gsat-calc" */
  from: string;
  qids: string[];
  /** index of the current question */
  i: number;
  answers: Record<string, RunAnswer>;
  prefs: AptPrefs;
  /** questions that this set asks with other numbers: id → version (twins.ts) */
  twins?: Record<string, number>;
  /** time limit of the whole set in seconds (timer 'exam') */
  limit: number;
  /** seconds used so far; stands still while the app is in the background */
  used: number;
  /** the clock stood still at least once although it was an exam */
  paused?: boolean;
  startedAt: number;
  /** what the set was drawn from, for "한 세트 더" */
  spec?: SetSpec;
  /** printed mock test (ExamInfo.id) */
  examId?: string;
  /** earned so far in this set */
  xp: number;
  events: StreakEvent[];
  food?: string;
  /** finished: the result is on screen until the learner leaves it */
  done?: boolean;
}

/** One finished printed mock test. */
export interface ExamResult {
  at: number;
  ok: number;
  /** questions answered / in the test */
  answered: number;
  n: number;
  sec: number;
}

/** A problem the learner reported in a question (sent to Claude Code from 설정). */
export interface QuestionReport {
  qid: string;
  text: string;
  at: number;
  /** it is about this version with other numbers */
  twin?: number;
}

export interface PersistedState {
  schemaVersion: number;
  settings: Settings;
  /** question id → record */
  q: Record<string, QState>;
  /** question id → when it was bookmarked */
  marks: Record<string, number>;
  /** question id → the learner's own note */
  notes: Record<string, string>;
  reports: QuestionReport[];
  run: AptRun | null;
  /** ExamInfo.id → results, oldest first */
  exams: Record<string, ExamResult[]>;
  games: Record<string, GameResult[]>;
  abc: AbcState;
  stats: Stats;
  pet?: PetState;
  lastBackupAt?: number;
}
