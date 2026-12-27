import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { describe, expect, it } from 'vitest';
import { TWINS_ID } from '../pack/twins';
import { useStore } from '../state/store';
import { JobCard } from './JobCard';
import type { ItemState, JobItem } from './store';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const item = (id: string, state: ItemState, remote = true): JobItem => ({ key: id, title: id, bytes: 9, done: 0, state, ...(remote ? { row: { id } as JobItem['row'] } : { id }) });
function read(items: JobItem[], running = false) {
  const el = document.createElement('div');
  const root = createRoot(el);
  act(() => root.render(<JobCard job={{ items, running }} />));
  const seen = { title: el.querySelector('h2')!.textContent, text: el.textContent! };
  act(() => root.unmount());
  return seen;
}
const title = (items: JobItem[], running = false) => read(items, running).title;

describe('the title of a download', () => {
  it('names what has come', () => {
    expect(title([item('aa', 'done'), item('bb', 'done')])).toBe('문제팩 2개를 받았어요');
    expect(title([item(TWINS_ID, 'done')])).toBe('숫자 바꾼 문제와 속산 풀이를 받았어요');
    expect(title([item('aa', 'done'), item(TWINS_ID, 'done')])).toBe('문제팩 1개, 숫자 바꾼 문제, 속산 풀이를 받았어요');
    expect(title([item('aa', 'error'), item(TWINS_ID, 'done')])).toBe('숫자 바꾼 문제와 속산 풀이를 받았어요');
    expect(title([item('aa', 'done', false), item('bb', 'error', false)])).toBe('문제팩 1개를 넣었어요');
  });
  it('says what is on its way, and what did not work', () => {
    expect(title([item('aa', 'load'), item(TWINS_ID, 'wait')], true)).toBe('문제팩을 받고 있어요');
    expect(title([item(TWINS_ID, 'load')], true)).toBe('숫자 바꾼 문제와 속산 풀이를 받고 있어요');
    expect(title([item(TWINS_ID, 'error')])).toBe('숫자 바꾼 문제와 속산 풀이를 받지 못했어요');
    expect(title([item('aa', 'stopped')])).toBe('받기를 멈췄어요');
  });
});

it('explains changed numbers to those who want them', () => {
  const said = (id = TWINS_ID) => /숫자와 정답이 바뀌어 있/.test(read([item(id, 'done')]).text);
  const quick = (id: string) => /빠르게 푸는 방법/.test(read([item(id, 'done')]).text);
  const { settings } = useStore.getState();
  expect([said(), quick(TWINS_ID)]).toEqual([true, true]);
  expect([said('aa'), quick('aa')]).toEqual([false, false]);
  useStore.setState({ settings: { ...settings, apt: { ...settings.apt, numbers: 'book' } } });
  expect([said(), quick(TWINS_ID)]).toEqual([false, true]);
  useStore.setState({ settings });
});
