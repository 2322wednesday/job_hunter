// From a start button into a game. The tap itself starts the countdown; opening the address without a tap
// (iOS brings the app back to where it was) shows a start button first.
import { navigate } from '../lib/router';
import { unlockAudio } from '../lib/sfx';
import type { GameId, GameMode, Options } from './types';

let tapped = false;

export function startGame(id: GameId, mode: GameMode, opts: Options = {}): void {
  unlockAudio();
  tapped = true;
  navigate(`/games/${id}/play?${new URLSearchParams({ mode, ...opts })}`);
}

/** The game was opened by startGame(), not by its address. */
export const wasTapped = (): boolean => tapped;
export function clearTap(): void {
  tapped = false;
}
