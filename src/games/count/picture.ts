// The picture of a question on a canvas, in the pixels of the screen.
import type { Rand } from '../kit';
import type { Counts } from './items';
import { cloud, mixed, shares, sizesFor, type Spot } from './cloud';

export interface Picture {
  w: number;
  h: number;
  words: [string, string];
  spots: [Spot[], Spot[]];
}

interface Ink {
  left: number;
  up: number;
  w: number;
  h: number;
}

const fontOf = (size: number, family: string) => `500 ${size}px ${family}`;

/** The ink of a word at font size 1. */
function inkOf(ctx: CanvasRenderingContext2D, word: string, family: string): Ink {
  ctx.font = fontOf(100, family);
  const m = ctx.measureText(word);
  return {
    left: -m.actualBoundingBoxLeft / 100,
    up: m.actualBoundingBoxAscent / 100,
    w: (m.actualBoundingBoxLeft + m.actualBoundingBoxRight) / 100,
    h: (m.actualBoundingBoxAscent + m.actualBoundingBoxDescent) / 100,
  };
}

/** Finds the places for a picture as large as the canvas is now. `even`: both halves have the same share of large letters. */
export function compose(canvas: HTMLCanvasElement, words: [string, string], counts: Counts, even: boolean, rand: Rand = Math.random): Picture {
  const ctx = canvas.getContext('2d')!;
  const family = getComputedStyle(canvas).fontFamily;
  const w = canvas.clientWidth;
  const h = canvas.clientHeight;
  const inks = words.map((x) => inkOf(ctx, x, family));
  const em = { w: Math.max(inks[0].w, inks[1].w), h: Math.max(inks[0].h, inks[1].h) };
  const sizes = sizesFor(w, h);
  const half = (i: 0 | 1) => cloud(even ? shares(counts[i], sizes) : mixed(counts[i], sizes, rand), { x: i ? w / 2 + 6 : 6, y: 6, w: w / 2 - 12, h: h - 12 }, em, rand);
  return { w, h, words, spots: [half(0), half(1)] };
}

/** Draws it over the whole canvas; scaled when the canvas has another width than the picture was made for. */
export function draw(canvas: HTMLCanvasElement, p: Picture): void {
  const ctx = canvas.getContext('2d')!;
  const css = getComputedStyle(canvas);
  const dpr = Math.max(1, window.devicePixelRatio || 1);
  const k = canvas.clientWidth / p.w;
  canvas.width = Math.round(p.w * k * dpr);
  canvas.height = Math.round(p.h * k * dpr);
  ctx.setTransform(dpr * k, 0, 0, dpr * k, 0, 0);
  ctx.fillStyle = css.color;
  ctx.textBaseline = 'alphabetic';
  p.words.forEach((word, i) => {
    const ink = inkOf(ctx, word, css.fontFamily);
    let size = 0;
    for (const s of p.spots[i]) {
      if (s.size !== size) ctx.font = fontOf((size = s.size), css.fontFamily);
      ctx.fillText(word, s.x - (ink.left + ink.w / 2) * size, s.y + (ink.up - ink.h / 2) * size);
    }
  });
}

/**
 * Resolves when what was just changed is on the screen, and says for how many ms it has been there: the frame that
 * paints it is over when the next one begins. A slow first paint does not count as time to look.
 */
export const painted = (): Promise<number> => new Promise((done) => requestAnimationFrame((a) => requestAnimationFrame((b) => done(Math.min(17, b - a)))));
