// The questions of a round. One rule for everything: I win.
import type { Rand } from '../kit';
import { int, oneOf } from '../kit';

export type Hand = 'scissors' | 'rock' | 'paper';
/** whose hand is missing */
export type Side = 'me' | 'other';
export type Kind = Side | 'mix';

/** the order of the buttons, as in the test */
export const HANDS: readonly Hand[] = ['scissors', 'rock', 'paper'];
export const WORD: Record<Hand, string> = { scissors: '가위', rock: '바위', paper: '보' };

/** the hand that wins against this one */
export const winnerOver: Record<Hand, Hand> = { scissors: 'rock', rock: 'paper', paper: 'scissors' };
/** the hand that loses against this one */
export const loserTo: Record<Hand, Hand> = { scissors: 'paper', rock: 'scissors', paper: 'rock' };

export const answerFor = (side: Side, shown: Hand): Hand => (side === 'me' ? winnerOver : loserTo)[shown];

export interface Question {
  side: Side;
  /** the hand of the one who is not asked */
  shown: Hand;
  right: Hand;
  /** first question after the side changed */
  turn: boolean;
}

const SIDE_RUNS = [1, 2, 3, 2];
const otherHand = (rand: Rand, last?: Hand): Hand => oneOf(rand, HANDS.filter((h) => h !== last));

/**
 * `n` questions. One side only: the shown hand comes in runs of 1-3 equal ones, mostly 2.
 * Mixed: the side changes after 1, 2, 3, 2, 1 … questions and no hand comes twice in a row.
 */
export function makeRound(kind: Kind, n: number, rand: Rand = Math.random): Question[] {
  const out: Question[] = [];
  if (kind === 'mix') {
    let side: Side = rand() < 0.5 ? 'me' : 'other';
    for (let run = 0; out.length < n; run++) {
      if (run) side = side === 'me' ? 'other' : 'me';
      for (let i = 0; i < SIDE_RUNS[run % SIDE_RUNS.length]; i++) {
        const shown = otherHand(rand, out.at(-1)?.shown);
        out.push({ side, shown, right: answerFor(side, shown), turn: run > 0 && i === 0 });
      }
    }
  } else {
    while (out.length < n) {
      const shown = otherHand(rand, out.at(-1)?.shown);
      const run = rand() < 0.7 ? 2 : int(rand, 0, 1) * 2 + 1;
      for (let i = 0; i < run; i++) out.push({ side: kind, shown, right: answerFor(kind, shown), turn: false });
    }
  }
  return out.slice(0, n);
}
