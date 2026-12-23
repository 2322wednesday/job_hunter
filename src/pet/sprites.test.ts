import { describe, expect, it } from 'vitest';
import { FOODS } from './foods';
import { STAGES } from './pet';
import { showOf } from './PixelPet';
import { bittenMini, boxOf, breathRow, clampStage, composeKeys, FACES, glowColors, heldKeys, mergeRuns, OUT_STAGES, runsToPaths, shapePath, SPRITES, toColors, validateSprites, type Cheeks } from './sprites';

const CHEEKS: Cheeks[] = [0, 1, 2, 3];
const width = (keys: string[][]) => boxOf(keys).x1 - boxOf(keys).x0 + 1;
const height = (keys: string[][]) => boxOf(keys).y1 - boxOf(keys).y0 + 1;

describe('the drawings', () => {
  it('have the right sizes and only colours of the palette', () => {
    expect(validateSprites()).toEqual([]);
  });
  it('notice mistakes', () => {
    const bad = structuredClone(SPRITES);
    bad.stages['1'].body[3] = '?'.repeat(31);
    bad.cheese.frames.pop();
    expect(validateSprites(bad).join()).toMatch(/31 columns.*unknown key|unknown key.*31 columns/);
    expect(validateSprites(bad).join()).toContain('3 frames, want 4');
  });
  it('exist for every snack on the menu', () => {
    expect(Object.keys(SPRITES.food).sort()).toEqual(FOODS.map((f) => f.id).sort());
  });
  it('stand on one ground line and grow a little with every stage', () => {
    const all = STAGES.map((s) => composeKeys({ stage: s.stage }));
    expect(all.map((k) => boxOf(k).y1)).toEqual([30, 30, 30, 30]);
    const [, baby, kid, teen] = all;
    // without the crumb of cheese on the baby's head (ears start at row 13)
    expect([30 - 13 + 1, height(kid), height(teen)]).toEqual([18, 22, 25]);
    expect(width(baby)).toBeLessThan(width(kid));
    // chubby at every stage: never taller than wide, ears and tail included
    for (const k of [baby, kid, teen]) expect(height(k)).toBeLessThanOrEqual(width(k));
  });
  it('have a closed outline: no colour touches the background', () => {
    for (const stage of [0, ...OUT_STAGES] as const)
      for (const cheeks of CHEEKS) {
        const k = composeKeys({ stage, cheeks, bites: cheeks });
        k.forEach((row, y) =>
          row.forEach((c, x) => {
            if (c === '.' || c === 'K') return;
            for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) expect(k[y + dy]?.[x + dx] ?? '.', `stage ${stage} cheeks ${cheeks} at ${x},${y}`).not.toBe('.');
          }),
        );
      }
  });
});

describe('putting Hamchiz together', () => {
  it('cheeks get wider step by step', () => {
    for (const stage of OUT_STAGES) {
      // measured at the cheeks: the tail sticks out further down
      const wide = CHEEKS.map((cheeks) => Math.max(...composeKeys({ stage, cheeks }).slice(0, 26).map((r) => r.join('').replaceAll('.', '').length)));
      expect([...wide].sort((a, b) => a - b)).toEqual(wide);
      expect(new Set(wide).size).toBe(4);
    }
  });
  it('bites show the four pictures of the cheese, and only there', () => {
    const cheese = CHEEKS.map((bites) => composeKeys({ stage: 0, bites }).map((r) => r.join('')).join());
    expect(new Set(cheese).size).toBe(4);
    expect(cheese[3]).toContain('E'); // the eyes look out
    expect(cheese[0]).not.toContain('E');
    expect(composeKeys({ stage: 1, bites: 3 })).toEqual(composeKeys({ stage: 1 }));
    expect(composeKeys({ stage: 0, cheeks: 3, face: 'happy' })).toEqual(composeKeys({ stage: 0 }));
  });
  it('every face differs, and faces move with the breathing head', () => {
    for (const stage of OUT_STAGES) {
      expect(new Set(FACES.map((face) => composeKeys({ stage, face }).join())).size).toBe(FACES.length);
      for (const patch of Object.values(SPRITES.stages[stage].faces)) for (const [, y] of patch) expect(y).toBeLessThan(breathRow(stage));
    }
  });
  it('breathing opens no gap: the rows on both sides of the cut have the same edges', () => {
    for (const stage of OUT_STAGES)
      for (const cheeks of CHEEKS) {
        const k = composeKeys({ stage, cheeks });
        const edges = (y: number) => [k[y].findIndex((c) => c !== '.'), k[y].findLastIndex((c) => c !== '.')];
        const cut = breathRow(stage);
        expect(edges(cut - 1), `stage ${stage} cheeks ${cheeks}`).toEqual(edges(cut));
      }
  });
  it('the snack gets smaller with every bite', () => {
    for (const { id } of FOODS) {
      const left = ([0, 1, 2, 3] as const).map((n) => bittenMini(id, n).join('').replaceAll('.', '').length);
      expect(left[0]).toBeGreaterThan(left[1]);
      expect(left[1]).toBeGreaterThan(left[2]);
      expect(left[3]).toBe(0);
    }
    for (const stage of OUT_STAGES) expect(boxOf(heldKeys(stage, 'corn', 0)).y1).toBeLessThan(31);
  });
  it('survives unknown numbers and snacks', () => {
    expect([-1, 0, 1, 2.9, 3, 9, NaN].map(clampStage)).toEqual([0, 0, 1, 2, 3, 3, 0]);
    expect(composeKeys({ stage: 9 as 3, cheeks: 7 as 3 })).toEqual(composeKeys({ stage: 3, cheeks: 3 }));
    expect(bittenMini('pizza', 0)).toEqual(SPRITES.food.seed.mini);
  });
});

describe('SVG paths', () => {
  it('cover every pixel exactly once', () => {
    const grid = toColors(composeKeys({ stage: 3, cheeks: 2 }));
    const back = grid.map((r) => r.map(() => null as string | null));
    for (const r of mergeRuns(grid))
      for (let y = r.y; y < r.y + r.h; y++)
        for (let x = r.x; x < r.x + r.w; x++) {
          expect(back[y][x]).toBeNull();
          back[y][x] = r.color;
        }
    expect(back).toEqual(grid);
  });
  it('one path per colour; the shape of a coming stage is a single one', () => {
    const paths = runsToPaths(mergeRuns([['#111111', '#111111', null], ['#111111', '#111111', '#222222']]));
    expect(paths).toEqual([{ fill: '#111111', d: 'M0 0h2v2h-2z' }, { fill: '#222222', d: 'M2 1h1v1h-1z' }]);
    expect(shapePath(2)).toMatch(/^M/);
    expect(new Set(glowColors(composeKeys({ stage: 2 })).flat()).size).toBe(3);
  });
});

describe('shows', () => {
  const input = { stage: 2, from: 1, cheeks: 2, cheeksFrom: 1, face: 'normal', bites: 3, food: 'corn' } as const;
  it('eating: whole, two bites, gone; then the cheeks are fuller', () => {
    const { scenes, end } = showOf('eat', input);
    expect(scenes.map((s) => s.food?.eaten)).toEqual([0, 1, 2, undefined]);
    expect(scenes.map((s) => s.look.cheeks)).toEqual([1, 1, 1, 2]);
    expect(end).toBeLessThan(2500);
  });
  it('hatching starts with the cheese, growing with the stage before; both end in the new one', () => {
    for (const [motion, from] of [['hatch', 0], ['grow', 1]] as const) {
      const { scenes, end } = showOf(motion, input);
      expect(scenes[0].look.stage).toBe(from);
      expect(scenes.at(-1)).toMatchObject({ look: { stage: 2 }, burst: motion === 'hatch' ? 'crumbs' : 'stars' });
      expect(scenes.every((s, i) => i === 0 || s.at > scenes[i - 1].at)).toBe(true);
      expect(end).toBeGreaterThan(scenes.at(-1)!.at);
    }
  });
  it('stand still with reduced motion: one picture without movement or flash', () => {
    for (const m of ['eat', 'hatch', 'grow', 'hop'] as const) {
      const { scenes } = showOf(m, input, true);
      expect(scenes.length).toBeLessThanOrEqual(1);
      expect(scenes.some((s) => s.flash || s.burst)).toBe(false);
    }
  });
});
