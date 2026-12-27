// The running or finished download on #/packs.
import { Icon } from '../components/Icon';
import { ProgressBar } from '../components/ui';
import { formatBytes } from '../lib/platform';
import { josa } from '../pet/pet';
import { useStore } from '../state/store';
import { isTwins, mbOf } from './logic';
import { cancelJob, closeJob, fetchPacks, usePackUi, type Job, type JobItem } from './store';

function status(i: JobItem): string {
  switch (i.state) {
    case 'wait':
      return formatBytes(i.bytes);
    case 'load':
      return i.row ? `${mbOf(i.done, i.bytes)}${i.waiting ? ' · 연결을 기다리고 있어요' : ''}` : '읽는 중';
    case 'save':
      return '휴대폰에 넣는 중';
    case 'done':
      return `${i.row ? '받았어요' : '넣었어요'} · ${formatBytes(i.bytes)}`;
    case 'stopped':
      return i.row ? '받지 않았어요' : '넣지 않았어요';
    case 'error':
      return i.error ?? '';
  }
}

export function JobCard({ job }: { job: Job }) {
  // trying again cannot help while the repository refuses the token
  const problem = usePackUi((s) => s.meta.problem);
  const asked = useStore((s) => s.settings.apt.numbers === 'new');
  const done = job.items.filter((i) => i.state === 'done');
  const retry = job.items.flatMap((i) => (i.row && (i.state === 'error' || i.state === 'stopped') ? [i.row] : []));
  const remote = job.items.some((i) => i.row);
  const failed = job.items.some((i) => i.state === 'error');
  const changed = done.some((i) => isTwins(i.row ?? i));
  const packs = done.filter((i) => !isTwins(i.row ?? i)).length;
  const CHANGED = ['숫자 바꾼 문제', '속산 풀이'];
  const them = (what: string) => `${what}${josa(what, '을/를')}`;
  const all = them(job.items.every((i) => isTwins(i.row ?? i)) ? CHANGED.join('와 ') : '문제팩');
  const title = job.running
    ? `${all} ${remote ? '받고' : '넣고'} 있어요`
    : done.length
      ? `${them([packs ? `문제팩 ${packs}개` : '', ...(changed ? [CHANGED.join(packs ? ', ' : '와 ')] : [])].filter(Boolean).join(', '))} ${remote ? '받았어요' : '넣었어요'}`
      : failed
        ? `${all} ${remote ? '받지' : '넣지'} 못했어요`
        : `${remote ? '받기' : '넣기'}를 멈췄어요`;
  return (
    <section className="card pk-job" aria-label="문제팩 받기">
      <h2 className="h2" role="status">
        {title}
      </h2>
      <ul>
        {job.items.map((i) => (
          <li key={i.key}>
            <div className="pk-job-line">
              <span className="grow pk-clip">{i.title}</span>
              {i.state === 'done' && <Icon name="check" style={{ color: 'var(--ok-ink)' }} />}
              {i.state === 'error' && <Icon name="alert" style={{ color: 'var(--bad-ink)' }} />}
            </div>
            {(i.state === 'load' || i.state === 'save') && i.row && <ProgressBar thin label={i.title} value={i.done} max={i.bytes} />}
            <div className={`small num ${i.state === 'error' ? 'pk-bad' : 'muted'}`}>{status(i)}</div>
          </li>
        ))}
      </ul>
      {changed && (
        <p className="small muted">
          계산·자료해석·수열 문제의 풀이에 빠르게 푸는 방법이 먼저 나와요.
          {asked && ' 전에 푼 문제가 다시 나오면 숫자와 정답이 바뀌어 있고, 푸는 방법은 같아요.'}
        </p>
      )}
      {job.running ? (
        <>
          <p className="small muted">다른 화면을 봐도 계속 {remote ? '받아요' : '넣어요'}. 휴대폰을 잠그거나 앱을 나가면 멈출 수 있어요.</p>
          <button type="button" className="btn ghost block" disabled={job.stopping} onClick={cancelJob}>
            {job.stopping ? '멈추는 중…' : remote ? '그만 받기' : '그만 넣기'}
          </button>
        </>
      ) : (
        <div className="pk-actions">
          {retry.length > 0 && problem ? (
            <a className="btn block" href="#/packs?do=connect" onClick={closeJob}>
              {problem.kind === 'token' ? '새 토큰 만들기' : '연결 다시 하기'}
            </a>
          ) : retry.length > 0 ? (
            <button type="button" className="btn block" onClick={() => void fetchPacks(retry)}>
              {retry.length === 1 ? '다시 받기' : `${retry.length}개 다시 받기`}
            </button>
          ) : (
            done.length > 0 && (
              <a className="btn block" href="#/apt" onClick={closeJob}>
                문제 풀러 가기
              </a>
            )
          )}
          <button type="button" className="btn text block" onClick={closeJob}>
            닫기
          </button>
        </div>
      )}
    </section>
  );
}
