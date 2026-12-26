// Records and sets for the 인적성 screens.
import { useMemo, useRef, useState } from 'react';
import type { AptPrefs, SetSpec } from '../../types/state';
import { useStudyDay } from '../../lib/platform';
import { useLibrary } from '../../pack/library';
import { useStore } from '../../state/store';
import { drawSet, withRun } from '../select';
import { explained, startRun } from '../start';
import { statOf, type TypeStat } from '../stats';

/** 오답 that are due */
export const REVIEW: SetSpec = { status: 'due' };

export interface Draw {
  /** how many questions the set has: exactly these are started */
  n: number;
  qids: string[];
  start(): Promise<void>;
}

/** Runs one start at a time: a second tap while a sheet is open, or before the player appears, does nothing. */
export function useOnce(): (go: () => Promise<unknown>) => Promise<void> {
  const busy = useRef(false);
  return async (go) => {
    if (busy.current) return;
    busy.current = true;
    try {
      await go();
    } finally {
      busy.current = false;
    }
  };
}

/** What a new set is drawn from: the records, with the answers of an unfinished set counted in. */
export function useRecords() {
  const questions = useLibrary((s) => s.questions);
  const twins = useLibrary((s) => s.twins);
  const saved = useStore((s) => s.q);
  const run = useStore((s) => s.run);
  const marks = useStore((s) => s.marks);
  const today = useStudyDay();
  return useMemo(() => ({ q: withRun(saved, run, { questions, twins }, today), marks }), [saved, run, questions, twins, marks, today]);
}

/** Draws a set beforehand, so that the button can name its real size. `spec` and `prefs` must be stable objects; null = no set. */
export function useDraw(title: string, spec: SetSpec | null, from: string, prefs?: Partial<AptPrefs>): Draw {
  const lib = useLibrary();
  const rec = useRecords();
  const apt = useStore((s) => s.settings.apt);
  const today = useStudyDay();
  const once = useOnce();
  const { count, order } = { ...apt, ...prefs };
  const { questions, byType } = lib;
  const qids = useMemo(() => (spec ? drawSet(spec, { count, order }, { questions, byType }, rec, today) : []), [spec, count, order, questions, byType, rec, today]);
  return { n: qids.length, qids, start: () => once(() => startRun({ title, from, qids, prefs: { ...apt, ...prefs }, ...(spec && { spec }) })) };
}

/** 오답 복습 is always solved with the solution after every question. */
export function useReview(spec: SetSpec | null, from: string): Draw {
  const timer = useStore((s) => s.settings.apt.timer);
  return useDraw('오답 복습', spec, from, explained(timer));
}

/** type id → how the learner does, for every type on this phone */
export function useTypeStats(): Map<string, TypeStat> {
  const byType = useLibrary((s) => s.byType);
  const q = useStore((s) => s.q);
  const today = useStudyDay();
  return useMemo(() => new Map([...byType].map(([type, ids]) => [type, statOf(ids, q, today)])), [byType, q, today]);
}

/** An unfinished set that was started on this page waits there (ResumeCard). */
export const useWaiting = (from: string): boolean => useStore((s) => !!s.run && !s.run.done && s.run.from === from);

const EXAM_KEY = 'job-hunter:apt-exam';

/** The chosen exam (GSAT, SKCT), remembered; the first one while the remembered one has no questions here. */
export function useExam(exams: readonly string[]): [string, (e: string) => void] {
  const [saved, setSaved] = useState(() => {
    try {
      return localStorage.getItem(EXAM_KEY) ?? '';
    } catch {
      return '';
    }
  });
  return [
    exams.includes(saved) ? saved : (exams[0] ?? ''),
    (e) => {
      setSaved(e);
      try {
        localStorage.setItem(EXAM_KEY, e);
      } catch {
        /* storage blocked: remembered until the app closes */
      }
    },
  ];
}
