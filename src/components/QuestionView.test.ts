import { describe, expect, it } from 'vitest';
import { choiceColumns } from './QuestionView';

describe('choiceColumns', () => {
  const pics = Array.from({ length: 5 }, (_, i) => ({ img: `a${i}`, alt: '' }));
  const wide = (w: number) => Object.fromEntries(pics.map((p) => [p.img, { o: 0, l: 0, m: 'image/webp', w, h: 180 }]));
  it('puts figures side by side and gives charts the whole width', () => {
    expect(choiceColumns(pics, wide(110))).toBe(2);
    expect(choiceColumns(pics, wide(200))).toBe(2);
    expect(choiceColumns(pics, wide(280))).toBe(1);
  });
});
