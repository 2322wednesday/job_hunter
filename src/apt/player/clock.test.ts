import { describe, expect, it } from 'vitest';
import { clockText, noticeFor, paceText, RunClock } from './clock';

function setup() {
  let t = 0;
  const booked: [string, number][] = [];
  const clock = new RunClock((qid, sec) => booked.push([qid, Math.round(sec * 1000) / 1000]), () => t);
  return { clock, booked, pass: (s: number) => void (t += s * 1000) };
}

describe('RunClock', () => {
  it('stands still until the page is in front', () => {
    const { clock, booked, pass } = setup();
    clock.time('a');
    pass(5);
    expect(clock.live).toBe(0);
    clock.setFront(true);
    pass(2);
    expect(clock.live).toBe(2);
    clock.setFront(false);
    expect(booked).toEqual([['a', 2]]);
    pass(600);
    clock.setFront(true);
    pass(1);
    clock.flush();
    expect(booked).toEqual([['a', 2], ['a', 1]]);
  });
  it('hands the time to the question it was spent on', () => {
    const { clock, booked, pass } = setup();
    clock.setFront(true);
    clock.time('a');
    pass(3);
    clock.time('b');
    pass(4);
    clock.time(null);
    pass(60);
    clock.time('c');
    pass(1);
    clock.flush();
    expect(booked).toEqual([['a', 3], ['b', 4], ['c', 1]]);
  });
  it('keeps at most ten seconds to itself', () => {
    const { clock, booked, pass } = setup();
    clock.setFront(true);
    clock.time('a');
    for (let i = 0; i < 50; i++) {
      pass(0.5);
      clock.tick();
      expect(clock.live).toBeLessThan(10);
    }
    expect(booked).toEqual([['a', 10], ['a', 10]]);
  });
  it('books nothing twice when it is stopped and started again (StrictMode)', () => {
    const { clock, booked, pass } = setup();
    clock.setFront(true);
    clock.time('a');
    clock.setFront(false);
    clock.setFront(true);
    clock.time('a');
    pass(2);
    clock.setFront(false);
    clock.setFront(false);
    clock.flush();
    expect(booked).toEqual([['a', 2]]);
  });
});

describe('texts', () => {
  it('clock', () => {
    expect(clockText(0)).toBe('0:00');
    expect(clockText(75.9)).toBe('1:15');
    expect(clockText(75.1, true)).toBe('1:16');
    expect(clockText(0.2, true)).toBe('0:01');
    expect(clockText(-3, true)).toBe('0:00');
    expect(clockText(3600)).toBe('60:00');
  });
  it('pace', () => {
    expect(paceText(30, 90)).toEqual({ over: false, text: '목표 1:30' });
    expect(paceText(90.9, 90)).toEqual({ over: false, text: '목표 1:30' });
    expect(paceText(102, 90)).toEqual({ over: true, text: '목표 +0:12' });
  });
  it('notices once, when a limit is passed', () => {
    expect(noticeFor(300.2, 299.9, 1800)).toBe(300);
    expect(noticeFor(299.9, 299.7, 1800)).toBeNull();
    expect(noticeFor(60.1, 60, 1800)).toBe(60);
    expect(noticeFor(300.2, 299.9, 420)).toBeNull();
    expect(noticeFor(60.1, 59.9, 100)).toBeNull();
    expect(noticeFor(0.1, 0, 1800)).toBeNull();
  });
});
