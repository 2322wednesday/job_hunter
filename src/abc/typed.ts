// Typing a number from 1 to 26 with as few taps as possible, and reading a real keyboard. Pure.

export interface Typed {
  text: string;
  /** the answer is complete: mark it */
  done: boolean;
}

/** 3-9 can only stand alone and two digits are always complete; 1 and 2 wait for a second digit or 확인. */
export function typeDigit(text: string, digit: number): Typed {
  if (text === '') return digit === 0 ? { text, done: false } : { text: String(digit), done: digit >= 3 };
  return { text: text.slice(0, 1) + digit, done: true };
}

export type KeyPress = { k: 'digit'; d: number } | { k: 'letter'; l: string } | { k: 'enter' } | { k: 'back' };

/** A key of a real keyboard. `key` gives the letter of the learner's layout; with Hangul on, `code` does. */
export function readKey(e: Pick<KeyboardEvent, 'key' | 'code' | 'ctrlKey' | 'metaKey' | 'altKey'>): KeyPress | null {
  if (e.ctrlKey || e.metaKey || e.altKey) return null;
  if (e.key === 'Enter' || e.code === 'Enter' || e.code === 'NumpadEnter') return { k: 'enter' };
  if (e.key === 'Backspace' || e.code === 'Backspace') return { k: 'back' };
  if (/^[a-z]$/i.test(e.key)) return { k: 'letter', l: e.key.toUpperCase() };
  if (/^[0-9]$/.test(e.key)) return { k: 'digit', d: Number(e.key) };
  const letter = /^Key([A-Z])$/.exec(e.code);
  if (letter) return { k: 'letter', l: letter[1] };
  const digit = /^(?:Digit|Numpad)([0-9])$/.exec(e.code);
  if (digit) return { k: 'digit', d: Number(digit[1]) };
  return null;
}
