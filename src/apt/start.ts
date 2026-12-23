// Starting sets from any screen: asks before replacing an unfinished one, then opens the player.
import type { AptPrefs, SetSpec } from '../types/state';
import { confirmSheet, toast } from '../components/ui';
import { dayKey } from '../lib/dates';
import { navigate } from '../lib/router';
import { useLibrary } from '../pack/library';
import { persistNow, useStore } from '../state/store';
import { answeredCount, beginRun, unmarkable, type RunInit } from './run';
import { drawSet, withRun } from './select';

/** false = the learner kept the unfinished set, or there was nothing to solve */
export async function startRun(init: RunInit): Promise<boolean> {
  if (!init.qids.length) {
    toast('여기에 맞는 문제가 없어요.');
    return false;
  }
  const { run } = useStore.getState();
  const n = run && !run.done ? answeredCount(run) : 0;
  if (run && n) {
    const lost = unmarkable(run);
    const ok = await confirmSheet({
      title: '풀던 세트가 있어요',
      body: `「${run.title}」 ${run.qids.length}문제 중 ${n}문제를 풀었어요. ${lost ? `그중 ${lost}문제는 문제팩이 없어서 기록하지 못해요. 나머지만` : '푼 만큼'} 기록하고 새 세트를 시작할까요?`,
      ok: '새로 시작',
      cancel: '아니요',
    });
    if (!ok) return false;
  }
  beginRun(init);
  void persistNow();
  navigate('/run');
  return true;
}

/** Draws a set by spec with the learner's own options (or `prefs` on top of them). */
export function startSpec(title: string, spec: SetSpec, from: string, prefs?: Partial<AptPrefs>): Promise<boolean> {
  const { q, marks, run, settings } = useStore.getState();
  const p = { ...settings.apt, ...prefs };
  const lib = useLibrary.getState();
  const today = dayKey();
  return startRun({ title, from, spec, prefs: p, qids: drawSet(spec, p, lib, { q: withRun(q, run, lib, today), marks }, today) });
}

/** A set with the solution after every question; no clock for those who hide it. */
export const explained = (timer: AptPrefs['timer']): Pick<AptPrefs, 'feedback' | 'timer'> => ({ feedback: 'now', timer: timer === 'off' ? 'off' : 'pace' });

/** 오답 복습 that is due today. */
export const startReview = (from: string): Promise<boolean> => startSpec('오답 복습', { status: 'due' }, from, explained(useStore.getState().settings.apt.timer));

/** A printed mock test: its own order and time, results at the end. */
export function startExam(exam: { id: string; title: string; minutes: number; qids: string[] }, from: string): Promise<boolean> {
  return startRun({ title: exam.title, from, examId: exam.id, qids: exam.qids, limit: exam.minutes * 60, prefs: { feedback: 'end', timer: 'exam', order: 'book' } });
}
