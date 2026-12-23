// The unfinished set, with the way back into it. Used on 오늘 and 인적성, and on the page the set was started from.
import { useStore } from '../../state/store';
import { answeredCount } from '../run';
import { StepCard } from './StepCard';
import { runWords } from './words';

/** `from`: only a set that was started on this page */
export function ResumeCard({ from }: { from?: string }) {
  const run = useStore((s) => s.run);
  if (!run || run.done || !run.qids.length || (from && run.from !== from)) return null;
  const n = answeredCount(run);
  return (
    <StepCard
      title={run.title}
      progress={{ value: n, max: run.qids.length, label: '푼 문제' }}
      action={
        <a className="btn small" href="#/run">
          이어서 풀기
        </a>
      }
    >
      {runWords(run, n)}
    </StepCard>
  );
}
