// 오늘: what to do now. Header, Hamchiz, today's goal, the unfinished set, up to four short exercises.
import { useEffect, useMemo, useState } from 'react';
import { ResumeCard } from '../apt/hub/ResumeCard';
import { Icon } from '../components/Icon';
import { ProgressBar } from '../components/ui';
import { InstallHint } from '../home/InstallHint';
import { loadPicks, savePicks } from '../home/picks';
import { greeting, planOf } from '../home/plan';
import { PlanList } from '../home/PlanList';
import { useNow, useScrollTop } from '../home/useNow';
import { formatKoDate, kstHour } from '../lib/dates';
import { dayXp, liveStreak, TIERS } from '../lib/gamify';
import { useStudyDay } from '../lib/platform';
import { backupReminder } from '../me/backup';
import { useLibrary } from '../pack/library';
import { PackNotice } from '../packui/PackNotice';
import { TodayPet } from '../petui/TodayPet';
import { useStore } from '../state/store';

function Header({ day }: { day: string }) {
  const now = useNow();
  const { streak, days } = useStore((s) => s.stats);
  const { current, doneToday } = liveStreak(streak, days, day);
  return (
    <header className="hm-head">
      <div className="grow">
        <div className="small muted">{formatKoDate(day)}</div>
        <h1 className="title">{greeting(kstHour(now))}</h1>
      </div>
      {current > 0 && (
        <a href="#/me" className={`hm-streak ${doneToday ? 'on' : ''}`} aria-label={`연속 ${current}일${doneToday ? '' : ', 오늘은 아직이에요'}`}>
          <Icon name="flame" size={18} />
          <span className="num">{current}일</span>
        </a>
      )}
    </header>
  );
}

function Goal({ day }: { day: string }) {
  const goal = TIERS[useStore((s) => s.settings.goalTier)].xp;
  const xp = dayXp(useStore((s) => s.stats.days[day]));
  const met = xp >= goal;
  return (
    <section className="hm-goal" aria-label="오늘 목표">
      <div className="spread">
        <span className="h3">{met ? '오늘 목표를 채웠어요' : `목표까지 ${goal - xp} XP`}</span>
        <span className="small muted num">
          {xp} / {goal} XP
        </span>
      </div>
      <ProgressBar value={xp} max={goal} tone={met ? 'ok' : ''} label="오늘 목표" />
    </section>
  );
}

function Tasks({ day }: { day: string }) {
  const q = useStore((s) => s.q);
  const marks = useStore((s) => s.marks);
  const games = useStore((s) => s.games);
  const stats = useStore((s) => s.stats);
  const setSize = useStore((s) => s.settings.apt.count);
  const open = useStore((s) => !!s.run && !s.run.done && s.run.qids.length > 0);
  const lib = useLibrary();
  const [saved, setSaved] = useState(loadPicks);
  const plan = useMemo(() => planOf({ q, marks, games, stats }, lib, day, saved), [q, marks, games, stats, lib, day, saved]);

  const loading = lib.status === 'loading';
  const picks = JSON.stringify(plan.picks);
  useEffect(() => {
    if (loading || lib.status === 'error') return; // nothing to choose a type from
    const p = JSON.parse(picks) as typeof plan.picks;
    savePicks(p);
    setSaved((old) => (JSON.stringify(old) === picks ? old : p));
  }, [picks, loading, lib.status]);

  if (loading) return <div className="hm-wait" aria-hidden="true" />;
  const allDone = plan.tasks.every((t) => t.done);
  return (
    <section>
      <div className="spread hm-sec">
        <h2 className="section-title">오늘 할 것</h2>
        <span className="small muted num">
          {plan.tasks.filter((t) => t.done).length} / {plan.tasks.length}
        </span>
      </div>
      <PlanList plan={plan} day={day} setSize={setSize} lead={!open} />
      {allDone && <p className="small muted hm-after">오늘 할 것을 다 했어요. 다시 눌러 한 번 더 해도 좋아요.</p>}
      {lib.status === 'error' && (
        <div className="hm-after row">
          <span className="small muted grow">문제를 불러오지 못했어요.</span>
          <button type="button" className="btn ghost small" onClick={() => location.reload()}>
            앱 다시 열기
          </button>
        </div>
      )}
    </section>
  );
}

function BackupReminder({ day }: { day: string }) {
  const settings = useStore((s) => s.settings);
  const stats = useStore((s) => s.stats);
  const lastBackupAt = useStore((s) => s.lastBackupAt);
  const due = backupReminder({ settings, stats, lastBackupAt }, day);
  if (!due) return null;
  return (
    <a className="card hm-backup" href="#/settings?section=backup">
      <Icon name="download" />
      <span className="grow">
        <span className="h3">기록을 백업해 둘까요?</span>
        <span className="small muted hm-line">{due.days === null ? '기록은 이 휴대폰에만 있어요' : `마지막 백업이 ${due.days}일 전이에요`}</span>
      </span>
      <Icon name="chev" />
    </a>
  );
}

export default function Today() {
  const day = useStudyDay();
  useScrollTop();
  return (
    <div className="stack hm">
      {/* key: the greeting belongs to the new day too */}
      <Header key={day} day={day} />
      <TodayPet />
      <Goal day={day} />
      <ResumeCard />
      <Tasks day={day} />
      <PackNotice />
      <InstallHint />
      <BackupReminder day={day} />
    </div>
  );
}
