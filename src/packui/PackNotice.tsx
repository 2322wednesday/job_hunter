// One line on 오늘 and 인적성: a download that is running, a connection that needs the learner, waiting packs, or
// that only the sample is there. Nothing otherwise.
import { useEffect } from 'react';
import { Icon, type IconName } from '../components/Icon';
import { useStudyDay } from '../lib/platform';
import { useLibrary } from '../pack/library';
import { noticeOf, updatesOf, type NoticeKind } from './logic';
import { hideNotice, quietCheck, usePackUi } from './store';

const ICON: Record<NoticeKind, IconName> = { job: 'download', problem: 'alert', expiry: 'clock', update: 'download', sample: 'book' };

export function PackNotice() {
  const today = useStudyDay();
  const { ready, repo, meta, job } = usePackUi();
  const packs = useLibrary((s) => s.packs);
  const twinFile = useLibrary((s) => s.twinFile);
  // before the packs are read, every pack in the repository would look like a new one
  const known = useLibrary((s) => s.status === 'ready');
  const sample = useLibrary((s) => s.sample);

  useEffect(() => {
    const look = () => void quietCheck();
    look();
    // iOS brings a sleeping app back without loading the page; quietCheck itself keeps to once a day
    document.addEventListener('visibilitychange', look);
    window.addEventListener('online', look);
    return () => {
      document.removeEventListener('visibilitychange', look);
      window.removeEventListener('online', look);
    };
  }, [today]);

  if (!ready) return null;
  const n = noticeOf({
    sample: known && sample,
    connected: !!repo,
    meta,
    updates: known ? updatesOf(meta.index, packs, meta.removed, twinFile) : [],
    job: job?.running ? { done: job.items.filter((i) => i.state === 'done').length, n: job.items.length } : undefined,
    today,
    now: Date.now(),
  });
  if (!n) return null;
  return (
    <div className={`pk-notice ${n.kind === 'problem' ? 'bad' : ''}`}>
      <a href="#/packs">
        <Icon name={ICON[n.kind]} />
        <span>{n.text}</span>
        {!n.hide && <Icon name="chev" />}
      </a>
      {n.hide && (
        <button type="button" className="icon-btn" aria-label="일주일 동안 숨기기" onClick={() => hideNotice(n.kind)}>
          <Icon name="x" />
        </button>
      )}
    </div>
  );
}
