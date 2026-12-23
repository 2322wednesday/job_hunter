// What a game of the 역량검사 consists of. docs/GAMES.md describes the rules of all nine.
import type { ComponentType, ReactNode } from 'react';
import type { Stage } from './stage';

export type GameId = 'nback' | 'promise' | 'cats' | 'rps' | 'numbers' | 'count' | 'rotate' | 'path' | 'potion';

/** 'practice' = 연습: options, answers shown · 'real' = 실전: length and timing of the test, no feedback */
export type GameMode = 'practice' | 'real';

export type Options = Record<string, string>;

/** One choice of 연습. Values are strings: they travel in the address and are remembered. */
export interface OptionDef {
  key: string;
  label: string;
  choices: { value: string; label: string }[];
  /** the choice for somebody who has never played */
  start: string;
  /** what the choices mean, if the labels do not say it */
  hint?: string;
}

export interface PlayProps {
  t: Stage;
  mode: GameMode;
  /** complete: every option of the game has a value */
  opts: Options;
  onDone: (r: PlayReport) => void;
}

export interface PlayReport {
  /** main number in the unit of the game (GameInfo.unit) */
  score: number;
  /** right / judged */
  ok: number;
  n: number;
  /** answers given, when some of them cannot be judged */
  answered?: number;
  /** what `ok` counts, when it is not 정답 */
  okLabel?: string;
  /** median response time in ms, when it says something about the game */
  rt?: number;
  /** tallies for the weakness view: label → [ok, n]. Same labels in every play */
  parts?: Record<string, [number, number]>;
  /** more numbers for the result, three at most */
  facts?: { label: string; value: string }[];
  /** one sentence: what to try next time, or what went well */
  advice?: string;
  /** the trials one by one, folded away under 다시 보기 */
  review?: ReactNode;
}

export interface GameModule {
  /** options of 연습 (3 at most) */
  options: OptionDef[];
  /** short name of what was played, kept with the result: plays with the same name are compared */
  variant: (opts: Options, mode: GameMode) => string;
  /** 하는 방법: rules with small pictures */
  Guide: ComponentType;
  /** 요령: 3-5 short pieces of advice */
  tips: string[];
  /** where the numbers of 실전 come from, one or two sentences */
  source: string;
  Play: ComponentType<PlayProps>;
}

export interface GameInfo {
  id: GameId;
  name: string;
  group: '기억' | '인지' | '분석';
  /** what you do, in one line */
  line: string;
  /** of the main number: accuracy, a count, or points */
  unit: '%' | '개' | '점';
  /** length of a 실전 run in minutes */
  minutes: number;
  load: () => Promise<{ default: GameModule }>;
}
