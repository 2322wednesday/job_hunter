// What the learner chose last on #/abc, remembered on this phone.
import type { AbcDir } from '../types/state';

export interface AbcConfig {
  dir: AbcDir | 'mix';
  by: 'choice' | 'type';
  range: 'all' | 'am' | 'nz' | 'weak';
  /** 20 questions or 60 seconds */
  len: 20 | 60;
}

const KEY = 'job-hunter:abc';
export const DEFAULT_CONFIG: AbcConfig = { dir: 'a2n', by: 'choice', range: 'all', len: 20 };

const OPTIONS: { [K in keyof AbcConfig]: readonly AbcConfig[K][] } = {
  dir: ['a2n', 'n2a', 'mix'],
  by: ['choice', 'type'],
  range: ['all', 'am', 'nz', 'weak'],
  len: [20, 60],
};

/** Keeps what is valid, takes the rest from `base`. */
export function cleanConfig(raw: unknown, base: AbcConfig = DEFAULT_CONFIG): AbcConfig {
  const r = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const one = <K extends keyof AbcConfig>(k: K): AbcConfig[K] => OPTIONS[k].find((o) => String(o) === String(r[k])) ?? base[k];
  return { dir: one('dir'), by: one('by'), range: one('range'), len: one('len') };
}

export function loadConfig(): AbcConfig {
  try {
    return cleanConfig(JSON.parse(localStorage.getItem(KEY) ?? 'null'));
  } catch {
    return DEFAULT_CONFIG;
  }
}

export function saveConfig(c: AbcConfig): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(c));
  } catch {
    /* storage full: the choices are asked again next time */
  }
}

export const DIR_TEXT = { a2n: '글자 → 숫자', n2a: '숫자 → 글자', mix: '섞기' } as const;
export const BY_TEXT = { choice: '객관식', type: '직접 입력' } as const;

/** Key of state.abc.best. */
export const bestKey = (c: Pick<AbcConfig, 'dir' | 'by'>): string => `${c.dir}:${c.by}`;
/** Only runs over the whole alphabet are comparable. */
export const countsForBest = (c: AbcConfig): boolean => c.len === 60 && c.range === 'all';
