import { expect, it } from 'vitest';
import { move, type Trail } from './visit';

const walk = (...to: string[]): Trail => to.reduce<Trail>((t, p) => move(t, p), { stack: ['/apt'], back: false });

it('knows a step back from a new way in', () => {
  expect(walk('/apt/calc', '/q/1')).toEqual({ stack: ['/apt', '/apt/calc', '/q/1'], back: false });
  expect(walk('/apt/calc', '/q/1', '/apt/calc')).toEqual({ stack: ['/apt', '/apt/calc'], back: true });
  expect(walk('/apt/calc', '/', '/me', '/apt/calc').back).toBe(false);
});

it('replaces the screen when the router does', () => {
  expect(move({ stack: ['/apt/calc'], back: false }, '/apt', true)).toEqual({ stack: ['/apt'], back: false });
});

it('does not grow for ever', () => {
  let t: Trail = { stack: ['/'], back: false };
  for (let i = 0; i < 200; i++) t = move(t, `/${i}`);
  expect(t.stack).toHaveLength(50);
});
