// Hamchiz as inline SVG: merged pixel runs from sprites.ts, animated by src/styles/pet.css.
// Breathing, blinking and dozing are CSS only (no render per frame, still under prefers-reduced-motion). The short
// shows (eat, hatch, grow) are a handful of still pictures one after the other: showOf() lists them.
import { memo, useEffect, useMemo, useRef, useState } from 'react';
import type { Bites, PetStage } from './pet';
import {
  boxOf,
  breathRow,
  clampStage,
  composeKeys,
  glowColors,
  heldKeys,
  mergeRuns,
  runsToPaths,
  shadowPath,
  SPRITE_SIZE,
  SPRITES,
  toColors,
  type Cheeks,
  type Eaten,
  type Face,
  type Look,
  type PathList,
} from './sprites';
import { prefersReducedMotion } from '../lib/platform';

export type PetMotion = 'idle' | 'none' | 'hop' | 'eat' | 'hatch' | 'grow';

/** One still picture of a show. */
export interface Scene {
  /** ms after the start */
  at: number;
  look: Look;
  food?: { id: string; eaten: Eaten };
  /** the shape only, glowing: between two stages */
  flash?: boolean;
  /** crumbs (hatching) or stars (growing) fly */
  burst?: 'crumbs' | 'stars';
  cls?: string;
}
export interface Show {
  scenes: Scene[];
  end: number;
}

interface ShowInput {
  stage: PetStage;
  from: PetStage;
  cheeks: Cheeks;
  /** cheeks before the snack */
  cheeksFrom: Cheeks;
  face: Face;
  bites: Bites;
  food: string;
}

export const HOP_MS = 560;
const FLICKER = [240, 210, 180, 150, 130, 110];

/** The pictures of a motion; `still` (reduced motion) = the first one stays for a moment, then the end. */
export function showOf(motion: PetMotion, s: ShowInput, still = false): Show {
  if (motion === 'eat' && s.stage > 0) {
    const bite = (at: number, eaten: Eaten, cheeks: Cheeks): Scene => ({
      at,
      look: { stage: s.stage, cheeks, face: eaten ? 'chew' : 'normal', holding: eaten < 3 },
      food: eaten < 3 ? { id: s.food, eaten } : undefined,
      cls: eaten ? 'pet-chew' : 'pet-reach',
    });
    if (still) return { scenes: [bite(0, 0, s.cheeksFrom)], end: 1400 };
    return { scenes: [bite(0, 0, s.cheeksFrom), bite(550, 1, s.cheeksFrom), bite(1050, 2, s.cheeksFrom), bite(1550, 3, s.cheeks)], end: 2150 };
  }
  if ((motion === 'hatch' || motion === 'grow') && s.stage > 0) {
    const before: Look = motion === 'hatch' ? { stage: 0, bites: 3 } : { stage: s.from || 1, cheeks: s.cheeks, face: 'happy' };
    const after: Look = { stage: s.stage, cheeks: s.cheeks, face: 'happy' };
    const burst = motion === 'hatch' ? 'crumbs' : 'stars';
    if (still) return { scenes: [{ at: 0, look: before }], end: 1000 };
    const scenes: Scene[] = [{ at: 0, look: before, cls: motion === 'hatch' ? 'pet-wobble' : 'pet-hop' }];
    let t = motion === 'hatch' ? 1200 : HOP_MS + 60;
    if (motion === 'grow')
      FLICKER.forEach((ms, i) => {
        scenes.push({ at: t, look: i % 2 ? after : before, flash: true });
        t += ms;
      });
    scenes.push({ at: t, look: motion === 'hatch' ? before : after, flash: true, cls: 'pet-swell' });
    scenes.push({ at: t + 260, look: after, burst, cls: 'pet-pop' });
    return { scenes, end: t + 1300 };
  }
  return { scenes: [], end: motion === 'hop' || motion === 'eat' ? (still ? 0 : HOP_MS) : 0 };
}

// ---------------------------------------------------------------- pictures, drawn once and kept

interface Layers {
  upper: PathList;
  lower: PathList;
  /** closed eyes for blinking; only over the normal face */
  blink: PathList;
  shadow: string;
  /** row of the lower "z" of a nap, beside the right ear */
  nap: number;
}

const cache = new Map<string, Layers>();
function layersOf(look: Look, flash: boolean): Layers {
  const { stage, face = 'normal', cheeks = 0, bites = 0, holding = false } = look;
  const key = [stage, face, cheeks, stage ? 0 : bites, holding, flash].join();
  let l = cache.get(key);
  if (!l) {
    const keys = composeKeys(look);
    const grid = flash ? glowColors(keys) : toColors(keys);
    const cut = breathRow(stage);
    const lids = SPRITES.stages[String(stage) as '1']?.faces.blink ?? [];
    const lidGrid = Array.from({ length: SPRITE_SIZE }, () => Array<string>(SPRITE_SIZE).fill('.'));
    if (face === 'normal' && !flash) for (const [x, y, k] of lids) lidGrid[y][x] = k;
    const box = boxOf(keys);
    l = {
      upper: runsToPaths(mergeRuns(grid, 0, cut)),
      lower: runsToPaths(mergeRuns(grid, cut)),
      blink: runsToPaths(mergeRuns(toColors(lidGrid))),
      shadow: shadowPath(stage),
      nap: Math.max(8, box.y0 + 1),
    };
    cache.set(key, l);
  }
  return l;
}

const heldCache = new Map<string, PathList>();
function heldPaths(stage: PetStage, food: string, eaten: Eaten): PathList {
  const key = `${stage}${food}${eaten}`;
  let p = heldCache.get(key);
  if (!p) heldCache.set(key, (p = runsToPaths(mergeRuns(toColors(heldKeys(stage, food, eaten))))));
  return p;
}

/** Bits that fly off: [x, y, size] in sprite pixels. */
const BITS: [number, number, number][] = [
  [3, 12, 2],
  [27, 10, 2],
  [1, 20, 1],
  [30, 19, 1],
  [8, 5, 1],
  [23, 4, 2],
  [15, 2, 1],
];
const BURSTS: Record<'crumbs' | 'stars', PathList> = {
  crumbs: [
    { fill: SPRITES.palette.y, d: BITS.map(([x, y, s]) => `M${x} ${y + 1}h${s + 1}v${s}h-${s + 1}z`).join('') },
    { fill: SPRITES.palette.Y, d: BITS.map(([x, y, s]) => `M${x} ${y}h${s + 1}v${s}h-${s + 1}z`).join('') },
  ],
  stars: [
    { fill: SPRITES.palette.Y, d: BITS.map(([x, y, s]) => `M${x - s} ${y}h${2 * s + 1}v1h-${2 * s + 1}zM${x} ${y - s}h1v${2 * s + 1}h-1z`).join('') },
    { fill: SPRITES.palette.W, d: BITS.map(([x, y]) => `M${x} ${y}h1v1h-1z`).join('') },
  ],
};

const letterZ = (x: number, y: number): string => `M${x} ${y}h4v1h-4zM${x + 2} ${y + 1}h1v1h-1zM${x + 1} ${y + 2}h1v1h-1zM${x} ${y + 3}h4v1h-4z`;

const Paths = memo(function Paths({ paths }: { paths: PathList }) {
  return paths.map((p) => <path key={p.fill} fill={p.fill} d={p.d} />);
});

// ---------------------------------------------------------------- component

export interface PixelPetProps {
  stage: PetStage;
  face?: Face;
  cheeks?: Cheeks;
  /** bites in the cheese (stage 0) */
  bites?: Bites;
  /** CSS px of the 32 × 32 square; multiples of 32 are the crispest */
  size?: number;
  /** rows cut off at the top (the smaller stages leave them empty); the picture gets lower by the same share */
  crop?: number;
  motion?: PetMotion;
  /** change it to play the same motion again */
  motionKey?: string | number;
  /** motion 'eat' */
  food?: string;
  cheeksFrom?: Cheeks;
  /** motion 'grow': the stage before */
  from?: PetStage;
  /** each time a bite is taken */
  onBite?: () => void;
  /** a hop, meal or growth show is over; also called with reduced motion */
  onEnd?: () => void;
  /** accessible name; without it the picture is decoration */
  title?: string;
  className?: string;
}

export function PixelPet({ stage: want, face = 'normal', cheeks = 0, bites = 0, size = 96, crop = 0, motion = 'idle', motionKey = '', food = 'seed', cheeksFrom = cheeks, from, onBite, onEnd, title, className = '' }: PixelPetProps) {
  const stage = clampStage(want);
  const before = from ?? (Math.max(0, stage - 1) as PetStage);
  const run = `${motion}|${motionKey}|${stage}|${before}`;
  // a show keeps the pictures it started with, even when the numbers around it change meanwhile
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const show = useMemo(() => showOf(motion, { stage, from: before, cheeks, cheeksFrom, face, bites, food }, prefersReducedMotion()), [run]);
  const [pos, setPos] = useState({ run: '', i: 0 });
  const i = pos.run === run ? pos.i : 0;
  const cbs = useRef({ onBite, onEnd });
  useEffect(() => {
    cbs.current = { onBite, onEnd };
  });

  useEffect(() => {
    if (motion === 'idle' || motion === 'none') return;
    const timers = show.scenes.slice(1).map((s, k) =>
      window.setTimeout(() => {
        setPos({ run, i: k + 1 });
        if (motion === 'eat') cbs.current.onBite?.();
      }, s.at),
    );
    timers.push(
      window.setTimeout(() => {
        setPos({ run, i: show.scenes.length });
        cbs.current.onEnd?.();
      }, show.end),
    );
    return () => timers.forEach((t) => window.clearTimeout(t));
  }, [run, motion, show]);

  const scene: Scene | undefined = show.scenes[i];
  const look: Look = scene?.look ?? { stage, face, cheeks, bites };
  const l = layersOf(look, !!scene?.flash);
  const resting = !scene && motion !== 'none';
  const hopping = !scene && motion === 'hop' && !(pos.run === run && i >= show.scenes.length);
  const cls = ['pet-px', look.stage === 0 ? 'pet-cheese' : '', scene?.cls ?? (hopping ? 'pet-hop' : ''), resting && !hopping ? 'pet-idle' : '', className].filter(Boolean).join(' ');
  return (
    <svg
      className={cls}
      width={size}
      height={(size * (SPRITE_SIZE - crop)) / SPRITE_SIZE}
      viewBox={`0 ${crop} ${SPRITE_SIZE} ${SPRITE_SIZE - crop}`}
      shapeRendering="crispEdges"
      role={title ? 'img' : undefined}
      aria-label={title}
      aria-hidden={title ? undefined : true}
      data-stage={look.stage}
      data-face={look.face ?? 'normal'}
      data-cheeks={look.cheeks ?? 0}
      data-bites={look.stage === 0 ? (look.bites ?? 0) : undefined}
    >
      <path className="pet-shadow" d={l.shadow} fill={SPRITES.shadow.color} fillOpacity={SPRITES.shadow.opacity} />
      {/* a new key restarts the CSS animation of the next picture */}
      <g className="pet-body" key={scene || hopping ? `${run}${scene?.cls ?? ''}${scene?.flash ? i : ''}` : 'rest'}>
        <g className="pet-lower">
          <Paths paths={l.lower} />
        </g>
        <g className="pet-upper">
          <Paths paths={l.upper} />
          {l.blink.length > 0 && (
            <g className="pet-blink">
              <Paths paths={l.blink} />
            </g>
          )}
        </g>
        {scene?.food && <Paths paths={heldPaths(look.stage, scene.food.id, scene.food.eaten)} />}
      </g>
      {/* the face in the third hole has its eyes open */}
      {resting && look.face === 'sleepy' && !(look.stage === 0 && look.bites === 3) && (
        <g className="pet-nap">
          <path d={letterZ(27, l.nap)} />
          <path d={letterZ(28, l.nap - 5)} />
        </g>
      )}
      {scene?.burst && (
        <g className="pet-burst">
          <Paths paths={BURSTS[scene.burst]} />
        </g>
      )}
    </svg>
  );
}
