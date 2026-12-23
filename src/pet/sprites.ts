// Hamchiz's pixels (sprites.json) and the pure functions that put a picture together: no React, no DOM.
// Format and drawing rules: STYLE.md. Look at every change: `python3 scripts/render-pet.py out.png`.
import type { Bites, PetStage } from './pet';
import type { FoodId } from './foods';
import raw from './sprites.json';

export const SPRITE_SIZE = 32;
export const FOOD_SIZE = 16;

/** `oh` is a surprised little mouth, not sadness: Hamchiz is never sad about the learner. */
export type Face = 'normal' | 'blink' | 'happy' | 'oh' | 'sleepy' | 'chew';
export const FACES: readonly Face[] = ['normal', 'blink', 'happy', 'oh', 'sleepy', 'chew'];
/** the stages with a hamster to see: 1 아기, 2 어린이, 3 청소년 */
export const OUT_STAGES = [1, 2, 3] as const;
export type Cheeks = 0 | 1 | 2 | 3;
/** how much of the snack in the paws is gone; 3 = all */
export type Eaten = 0 | 1 | 2 | 3;

/** [x, y, palette key]: one pixel put over the body */
export type Pixel = [x: number, y: number, key: string];
/** [x0, x1, y]: inclusive span of the shadow on the ground */
export type Span = [x0: number, x1: number, y: number];

export interface StageSprite {
  /** 32 rows with empty cheeks and the normal face */
  body: string[];
  /** cheeks 1-3: whole rows that replace those of the body from row `y` on */
  cheeks: { y: number; rows: string[] }[];
  faces: Record<Exclude<Face, 'normal'>, Pixel[]>;
  /** first row that stands still; the rows above dip one pixel while Hamchiz breathes */
  breath: number;
  /** top left corner of the snack in the paws */
  hold: [number, number];
  /** covers the resting paws while they hold a snack */
  letGo: Pixel[];
  shadow: Span[];
}

export interface FoodSprite {
  /** 16 × 16, for the tray */
  icon: string[];
  /** 9 × 7, in the paws: same pixel size as Hamchiz */
  mini: string[];
}

export interface SpriteData {
  size: number;
  palette: Record<string, string>;
  shadow: { color: string; opacity: number };
  /** the block of cheese with 0-3 bites taken from the inside */
  cheese: { frames: string[][]; shadow: Span[] };
  stages: Record<'1' | '2' | '3', StageSprite>;
  /** the paws around the snack, relative to `hold` */
  grip: Pixel[];
  food: Record<FoodId, FoodSprite>;
}

export const SPRITES = raw as unknown as SpriteData;

/** Any number → a stage that can be drawn (also one saved by some other version). */
export function clampStage(stage: number): PetStage {
  if (!(stage >= 1)) return 0;
  return Math.min(3, Math.floor(stage)) as PetStage;
}
const level = (n: number | undefined): 0 | 1 | 2 | 3 => Math.max(0, Math.min(3, Math.round(n ?? 0) || 0)) as 0 | 1 | 2 | 3;

export const stageSprite = (stage: number, data: SpriteData = SPRITES): StageSprite => data.stages[String(clampStage(stage) || 1) as '1'];

export interface Look {
  stage: PetStage;
  face?: Face;
  cheeks?: Cheeks;
  /** stage 0 only */
  bites?: Bites;
  /** the paws are up, holding a snack */
  holding?: boolean;
}

/** 32 × 32 palette keys ('.' = nothing): cheese block, or body → cheeks → face → lifted paws. */
export function composeKeys(look: Look, data: SpriteData = SPRITES): string[][] {
  const stage = clampStage(look.stage);
  if (stage === 0) return data.cheese.frames[level(look.bites)].map((r) => r.split(''));
  const s = stageSprite(stage, data);
  const grid = s.body.map((r) => r.split(''));
  const c = s.cheeks[level(look.cheeks) - 1];
  c?.rows.forEach((r, i) => (grid[c.y + i] = r.split('')));
  const face = look.face ?? 'normal';
  if (face !== 'normal') for (const [x, y, k] of s.faces[face]) grid[y][x] = k;
  if (look.holding) for (const [x, y, k] of s.letGo) grid[y][x] = k;
  return grid;
}

/** Rows gone per column of the 9 px wide snack, after the first and the second bite. */
const BITES = ['112222211', '444444444'];

/** The snack in the paws after `eaten` bites (from the top, where the mouth is), with a clean new edge. */
export function bittenMini(food: string, eaten: Eaten, data: SpriteData = SPRITES): string[] {
  const rows = (data.food[food as FoodId] ?? data.food.seed).mini;
  if (eaten <= 0) return rows;
  if (eaten >= 3) return rows.map((r) => '.'.repeat(r.length));
  return rows.map((r, y) =>
    [...r]
      .map((k, x) => {
        const cut = Number(BITES[eaten - 1][x]);
        return y < cut ? '.' : y === cut && k !== '.' ? 'K' : k;
      })
      .join(''),
  );
}

/** 32 × 32 keys of the snack and the paws around it (drawn over the body). */
export function heldKeys(stage: PetStage, food: string, eaten: Eaten, data: SpriteData = SPRITES): string[][] {
  const grid = Array.from({ length: SPRITE_SIZE }, () => Array<string>(SPRITE_SIZE).fill('.'));
  const [hx, hy] = stageSprite(stage, data).hold;
  bittenMini(food, eaten, data).forEach((row, y) => [...row].forEach((k, x) => k !== '.' && hy + y < SPRITE_SIZE && (grid[hy + y][hx + x] = k)));
  for (const [x, y, k] of data.grip) grid[hy + y][hx + x] = k;
  return grid;
}

// ---------------------------------------------------------------- pixels → SVG paths

export type ColorGrid = (string | null)[][];

/** Palette keys → colours. */
export const toColors = (keys: readonly (readonly string[] | string)[], data: SpriteData = SPRITES): ColorGrid => keys.map((row) => [...row].map((k) => (k === '.' ? null : (data.palette[k] ?? null))));

/** Only the shape, glowing: outline outside, one light colour inside, no face. */
export function glowColors(keys: string[][], data: SpriteData = SPRITES): ColorGrid {
  const empty = (x: number, y: number) => (keys[y]?.[x] ?? '.') === '.';
  return keys.map((row, y) => row.map((k, x) => (k === '.' ? null : empty(x - 1, y) || empty(x + 1, y) || empty(x, y - 1) || empty(x, y + 1) ? data.palette.K : data.palette.L)));
}

/** A block of pixels of one colour. */
export interface Run {
  x: number;
  y: number;
  w: number;
  h: number;
  color: string;
}

/** Joins equal pixels along each row, then equal runs in rows below each other. */
export function mergeRuns(grid: ColorGrid, fromRow = 0, toRow = grid.length): Run[] {
  const out: Run[] = [];
  let open = new Map<string, Run>();
  for (let y = Math.max(0, fromRow); y < Math.min(grid.length, toRow); y++) {
    const next = new Map<string, Run>();
    const row = grid[y];
    let x = 0;
    while (x < row.length) {
      const c = row[x];
      if (c === null) {
        x++;
        continue;
      }
      let w = 1;
      while (x + w < row.length && row[x + w] === c) w++;
      const key = `${x}:${w}:${c}`;
      const above = open.get(key);
      if (above) {
        above.h++;
        next.set(key, above);
      } else {
        const run = { x, y, w, h: 1, color: c };
        out.push(run);
        next.set(key, run);
      }
      x += w;
    }
    open = next;
  }
  return out;
}

export type PathList = { fill: string; d: string }[];

/** One path per colour. */
export function runsToPaths(runs: Run[]): PathList {
  const byColor = new Map<string, string>();
  for (const r of runs) byColor.set(r.color, `${byColor.get(r.color) ?? ''}M${r.x} ${r.y}h${r.w}v${r.h}h-${r.w}z`);
  return [...byColor].map(([fill, d]) => ({ fill, d }));
}

const spans = (list: Span[]): string => list.map(([x0, x1, y]) => `M${x0} ${y}h${x1 - x0 + 1}v1h-${x1 - x0 + 1}z`).join('');

export const shadowPath = (stage: PetStage, data: SpriteData = SPRITES): string => spans(stage === 0 ? data.cheese.shadow : stageSprite(stage, data).shadow);

/** First row that stands still while breathing; the cheese block does not breathe. */
export const breathRow = (stage: PetStage, data: SpriteData = SPRITES): number => (stage === 0 ? 0 : stageSprite(stage, data).breath);

/** Bounding box of everything drawn (inclusive). */
export function boxOf(keys: string[][]): { x0: number; y0: number; x1: number; y1: number } {
  const b = { x0: SPRITE_SIZE, y0: SPRITE_SIZE, x1: -1, y1: -1 };
  keys.forEach((row, y) =>
    row.forEach((k, x) => {
      if (k === '.') return;
      b.x0 = Math.min(b.x0, x);
      b.y0 = Math.min(b.y0, y);
      b.x1 = Math.max(b.x1, x);
      b.y1 = Math.max(b.y1, y);
    }),
  );
  return b;
}

/** Outline of everything drawn as one path: the shape of a stage that is still to come. */
export function shapePath(stage: PetStage, data: SpriteData = SPRITES): string {
  const solid = composeKeys({ stage }, data).map((row) => row.map((k) => (k === '.' ? null : 'x')));
  return runsToPaths(mergeRuns(solid))[0]?.d ?? '';
}

// ---------------------------------------------------------------- checks

/** Mistakes in the data (empty = fine). Used by the tests; handy after changing sprites.json by hand. */
export function validateSprites(data: SpriteData = SPRITES): string[] {
  const errs: string[] = [];
  const keys = new Set(Object.keys(data.palette));
  for (const [k, v] of Object.entries(data.palette)) {
    if (k.length !== 1 || k === '.') errs.push(`palette key "${k}" must be one character other than "."`);
    if (!/^#[0-9a-f]{6}$/i.test(v)) errs.push(`palette ${k}: "${v}" is not #rrggbb`);
  }
  const rows = (name: string, list: string[], w: number, h?: number) => {
    if (h !== undefined && list.length !== h) errs.push(`${name}: ${list.length} rows, want ${h}`);
    list.forEach((r, y) => {
      if (r.length !== w) errs.push(`${name} row ${y}: ${r.length} columns, want ${w}`);
      for (const k of r) if (k !== '.' && !keys.has(k)) errs.push(`${name} row ${y}: unknown key "${k}"`);
    });
  };
  const pixels = (name: string, list: Pixel[] | undefined) => {
    if (!list?.length) errs.push(`${name}: missing`);
    for (const [x, y, k] of list ?? []) {
      if (!(x >= 0 && y >= 0 && x < data.size && y < data.size)) errs.push(`${name}: (${x},${y}) is outside`);
      if (k !== '.' && !keys.has(k)) errs.push(`${name}: unknown key "${k}"`);
    }
  };
  if (data.size !== SPRITE_SIZE) errs.push(`size ${data.size}, want ${SPRITE_SIZE}`);
  if (data.cheese.frames.length !== 4) errs.push(`cheese: ${data.cheese.frames.length} frames, want 4`);
  data.cheese.frames.forEach((f, i) => rows(`cheese ${i}`, f, data.size, data.size));
  if (Object.keys(data.stages).join() !== '1,2,3') errs.push(`stages: ${Object.keys(data.stages).join()}, want 1,2,3`);
  for (const [n, s] of Object.entries(data.stages)) {
    rows(`stage ${n}`, s.body, data.size, data.size);
    if (s.cheeks.length !== 3) errs.push(`stage ${n}: ${s.cheeks.length} cheek sizes, want 3`);
    s.cheeks.forEach((c, i) => {
      rows(`stage ${n} cheeks ${i + 1}`, c.rows, data.size);
      if (c.y < 0 || c.y + c.rows.length > data.size) errs.push(`stage ${n} cheeks ${i + 1}: rows outside`);
    });
    for (const f of FACES) if (f !== 'normal') pixels(`stage ${n} face ${f}`, s.faces[f]);
    pixels(`stage ${n} letGo`, s.letGo);
    if (!(s.breath > 0 && s.breath < data.size)) errs.push(`stage ${n}: breath row ${s.breath}`);
    if (!(s.hold[0] >= 0 && s.hold[0] + 9 <= data.size && s.hold[1] + 7 <= data.size)) errs.push(`stage ${n}: snack outside`);
  }
  pixels('grip', data.grip);
  for (const [id, f] of Object.entries(data.food)) {
    rows(`food ${id} icon`, f.icon, FOOD_SIZE, FOOD_SIZE);
    rows(`food ${id} mini`, f.mini, 9, 7);
  }
  return errs;
}
