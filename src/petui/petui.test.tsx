import { act, StrictMode, type ReactNode } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { DayStats, PetState } from '../types/state';
import { dayKey } from '../lib/dates';
import { normDay } from '../lib/gamify';
import { initialState, useStore } from '../state/store';
import { daysTogether, MePetCard } from './MePetCard';
import { endsSyllable, NameSheet } from './NameSheet';
import { goalMove, ResultPet } from './ResultPet';
import { TodayPet, trayOf } from './TodayPet';
import { GREW } from './lines';

vi.mock('../state/store', async (load) => ({ ...(await load<typeof import('../state/store')>()), persistNow: vi.fn(async () => undefined) }));
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let root: Root;
let el: HTMLElement;
const pet = (seenStage: number, name = '콩'): PetState => ({ name, createdAt: Date.now(), seenStage });
function seed(totalXp: number, p?: PetState, today?: Partial<DayStats>) {
  const s = initialState();
  useStore.setState({ ...s, hydrated: false, pet: p, stats: { ...s.stats, totalXp, days: today ? { [dayKey()]: normDay(today) } : {} } });
}
const xp = (apt: number) => ({ xp: { apt, game: 0, abc: 0 } });
const show = (node: ReactNode) => act(async () => root.render(<StrictMode>{node}</StrictMode>));
const wait = (ms: number) => act(async () => void (await vi.advanceTimersByTimeAsync(ms)));
const drawn = () => document.querySelector('.pet-px')?.getAttribute('data-stage');
const bubble = () => document.querySelector('.pet-bubble')?.textContent;
const dialog = () => document.querySelector('[role="dialog"]');

beforeEach(() => {
  vi.useFakeTimers({ now: new Date('2026-03-04T01:00:00Z') });
  el = document.body.appendChild(document.createElement('div'));
  root = createRoot(el);
});
afterEach(async () => {
  await act(async () => root.unmount());
  el.remove();
  vi.useRealTimers();
});

describe('growing up', () => {
  it('hatches once, then asks for a name when there is none yet', async () => {
    seed(45, undefined, { ...xp(45), foods: ['seed'], sessions: 1 });
    await show(<ResultPet xp={45} events={[]} food="seed" />);
    expect(drawn()).toBe('0');
    expect(useStore.getState().pet).toBeUndefined();
    await wait(3000);
    expect(drawn()).toBe('1');
    expect(bubble()).toBe(GREW[1]);
    expect(useStore.getState().pet).toMatchObject({ name: 'Hamchiz', seenStage: 1 });
    expect(dialog()).toBeNull();
    await wait(2000);
    expect(dialog()).not.toBeNull();
  });
  it('does not ask again for a name that was chosen before', async () => {
    seed(45, { name: '콩', createdAt: 1 }, xp(45));
    await show(<ResultPet xp={45} events={[]} />);
    await wait(9000);
    expect(useStore.getState().pet).toMatchObject({ name: '콩', seenStage: 1 });
    expect(dialog()).toBeNull();
  });
  it('a show that was cut off plays again on 오늘; one that ended does not', async () => {
    seed(720, pet(1), { ...xp(40), foods: ['ham'], sessions: 1 });
    await show(<ResultPet xp={40} events={[]} food="ham" />);
    await wait(2600); // the meal is over, the show has just begun
    await show(null);
    expect(useStore.getState().pet?.seenStage).toBe(1);
    await show(<TodayPet />);
    await wait(4000);
    expect(useStore.getState().pet?.seenStage).toBe(2);
    expect(bubble()).toBe(GREW[2]);
    await show(null);
    await show(<TodayPet />);
    expect(bubble()).not.toMatch(/간질|어린이/);
    expect(drawn()).toBe('2');
  });
  it('shows every stage in turn when several wait', async () => {
    seed(4000, undefined);
    await show(<TodayPet />);
    const seen = new Set<number>();
    for (let i = 0; i < 60; i++) {
      await wait(300);
      seen.add(useStore.getState().pet?.seenStage ?? 0);
    }
    expect([...seen]).toEqual([0, 1, 2, 3]);
  });
  it('stays in the cheese below the first stage', async () => {
    seed(2, undefined, { ...xp(2), foods: ['corn'], sessions: 1 });
    await show(<ResultPet xp={2} events={[]} food="corn" />);
    await wait(5000);
    expect(drawn()).toBe('0');
    expect(useStore.getState().pet).toBeUndefined();
  });
});

describe('the result card', () => {
  it('moves the goal by what was earned; a result of yesterday adds nothing', () => {
    expect(goalMove(65, 35)).toEqual({ before: 30, after: 65 });
    expect(goalMove(0, 35)).toEqual({ before: 0, after: 0 });
  });
  it('serves the snack of one session once', async () => {
    seed(100, pet(1), { ...xp(30), foods: ['ham'], sessions: 1 });
    const events = [{ type: 'started' as const, value: 1 }];
    await show(<ResultPet xp={30} events={events} food="ham" />);
    expect(bubble()).toBe('햄 한 장 잘 먹을게요');
    await wait(3000);
    expect(bubble()).toBe('냠냠, 햄 한 장 맛있어요');
    await show(null);
    await show(<ResultPet xp={30} events={events} food="ham" />);
    expect(bubble()).toBe('냠냠, 햄 한 장 맛있어요');
  });
  it('says nothing about XP when there was none', async () => {
    seed(100, pet(1));
    await show(<ResultPet xp={0} events={[]} />);
    expect(document.querySelector('.pet-xp')).toBeNull();
    expect(document.body.textContent).not.toContain('+0');
  });
});

describe('the card on 오늘', () => {
  it('answers taps with a hop and another line', async () => {
    seed(100, pet(1), { ...xp(30), foods: ['ham'], sessions: 1 });
    await show(<TodayPet />);
    const lines = [bubble()];
    for (let i = 0; i < 4; i++) {
      await act(async () => document.querySelector<HTMLButtonElement>('.pet-touch')!.click());
      lines.push(bubble());
    }
    expect(new Set(lines).size).toBe(5);
    expect(document.querySelector('.pet-hop')).not.toBeNull();
    await wait(1000);
    expect(document.querySelector('.pet-hop')).toBeNull();
  });
  it('keeps the tray short', () => {
    const foods = (n: number) => Array.from({ length: n }, (_, i) => String(i));
    expect(trayOf(foods(5))).toEqual({ shown: ['0', '1', '2', '3', '4'], more: 0 });
    expect(trayOf(foods(24))).toEqual({ shown: ['20', '21', '22', '23'], more: 20 });
  });
});

describe('names', () => {
  const type = (v: string) =>
    act(async () => {
      const i = document.querySelector<HTMLInputElement>('input')!;
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(i, v);
      i.dispatchEvent(new Event('input', { bubbles: true }));
    });
  const submit = () => act(async () => void document.querySelector('form')!.requestSubmit());
  const open = async (onClose = vi.fn()) => {
    await show(<NameSheet open onClose={onClose} />);
    return onClose;
  };
  it('keep the syllable that is being typed: Enter only finishes it', async () => {
    expect(endsSyllable({ key: 'Enter', keyCode: 13, isComposing: true })).toBe(true);
    expect(endsSyllable({ key: 'Enter', keyCode: 229, isComposing: false })).toBe(true);
    expect(endsSyllable({ key: 'Enter', keyCode: 13, isComposing: false })).toBe(false);
    seed(10, pet(1));
    await open();
    const press = (init: KeyboardEventInit) => {
      const e = new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true, ...init });
      document.querySelector('input')!.dispatchEvent(e);
      return e.defaultPrevented;
    };
    expect(press({ isComposing: true })).toBe(true);
    expect(press({})).toBe(false);
  });
  it('are cleaned, saved and closed', async () => {
    seed(10, pet(1, 'Hamchiz'));
    const onClose = await open();
    expect(document.querySelector('input')!.value).toBe(''); // the default is a hint, not text to delete first
    await type('  햄   치즈 ');
    await submit();
    expect(useStore.getState().pet?.name).toBe('햄 치즈');
    expect(onClose).toHaveBeenCalledOnce();
  });
  it('that are too long are not cut behind the back', async () => {
    seed(10, pet(1));
    const onClose = await open();
    await type('가나다라마바사아자차카');
    await submit();
    expect(onClose).not.toHaveBeenCalled();
    expect(useStore.getState().pet?.name).toBe('콩');
    expect(document.querySelector('[role="alert"]')?.textContent).toContain('10자');
  });
  it('left empty are Hamchiz', async () => {
    seed(10, pet(1));
    await open();
    await type(' ');
    await submit();
    expect(useStore.getState().pet?.name).toBe('Hamchiz');
  });
});

describe('the card on 나', () => {
  it('counts the days together from the first', () => {
    const noon = Date.UTC(2026, 2, 4, 3);
    expect(daysTogether(noon, dayKey(noon))).toBe(1);
    expect(daysTogether(noon - 11 * 86_400_000, dayKey(noon))).toBe(12);
    expect(daysTogether(noon + 5 * 86_400_000, dayKey(noon))).toBe(1);
  });
  it('shows what was reached and keeps the rest a surprise', async () => {
    seed(800, pet(2));
    await show(<MePetCard />);
    expect(document.querySelectorAll('.pet-stages .pet-px')).toHaveLength(3);
    expect(document.querySelectorAll('.pet-shape')).toHaveLength(1);
    await act(async () => document.querySelectorAll<HTMLButtonElement>('.pet-stages button')[3].click());
    expect(document.querySelector('.pet-me-d')?.textContent).toBe('3,200 XP가 되면 만나요. 2,400 XP 남았어요.');
  });
});
