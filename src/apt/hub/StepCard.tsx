// One thing to do now: what it is, and the button that starts it.
import type { ReactNode } from 'react';
import { ProgressBar } from '../../components/ui';

export function StepCard({ title, children, action, progress }: { title: ReactNode; children: ReactNode; action: ReactNode; progress?: { value: number; max: number; label: string } }) {
  return (
    <section className="card ap-step">
      <div className="ap-step-row">
        <div className="grow">
          <h2 className="h3">{title}</h2>
          <p className="small muted">{children}</p>
        </div>
        {action}
      </div>
      {progress && <ProgressBar value={progress.value} max={progress.max} label={progress.label} thin />}
    </section>
  );
}
