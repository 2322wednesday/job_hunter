// Wires the RunClock to the page: it stands still while the app is hidden and writes its time to the set.
import { useEffect, useState } from 'react';
import { persistNow, useStore } from '../../state/store';
import { addTime } from '../run';
import { RunClock } from './clock';

const visible = () => document.visibilityState === 'visible';

export function useRunClock(runId: string): RunClock {
  const [clock] = useState(
    () =>
      new RunClock((qid, sec) => {
        if (useStore.getState().run?.id === runId) addTime(qid, sec);
      }),
  );
  useEffect(() => {
    const stop = () => {
      const { run, patchRun } = useStore.getState();
      // a test that is put aside gives time to think: its result says so
      if (clock.running && run?.id === runId && !run.done && !run.paused && run.prefs.timer === 'exam' && run.used + clock.live > 1) patchRun({ paused: true });
      clock.setFront(false);
      void persistNow();
    };
    const sync = () => (visible() ? clock.setFront(true) : stop());
    clock.setFront(visible());
    const timer = setInterval(() => clock.tick(), 250);
    document.addEventListener('visibilitychange', sync);
    window.addEventListener('pageshow', sync);
    window.addEventListener('pagehide', stop);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', sync);
      window.removeEventListener('pageshow', sync);
      window.removeEventListener('pagehide', stop);
      stop();
    };
  }, [clock, runId]);
  return clock;
}
