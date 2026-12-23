import { expect, it } from 'vitest';
import { fitsRow } from './Choice';

const def = (...labels: string[]) => ({ choices: labels.map((label) => ({ value: label, label })) });

it('long words become chips instead of being squeezed', () => {
  expect(fitsRow(def('전체', '요일', '장소', '메뉴', '버스'))).toBe(true);
  expect(fitsRow(def('기다려 줘요', '5초', '3초 (실전)'))).toBe(true);
  expect(fitsRow(def('1.5초', '1초', '0.55초 (실전)'))).toBe(true);
  expect(fitsRow(def('두 번만', '두 번 하나, 건너뛰기 하나', '실전'))).toBe(false);
  expect(fitsRow(def('1', '2', '3', '4', '5', '6'))).toBe(false);
});
