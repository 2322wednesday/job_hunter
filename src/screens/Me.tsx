// 나: Hamchiz, level, streak, twelve weeks, how each area goes, and the way to everything around it.
import { useMemo } from 'react';
import { Icon } from '../components/Icon';
import { ProgressBar } from '../components/ui';
import { useScrollBack } from '../apt/hub/visit';
import { FIRST_WORDS } from '../apt/hub/words';
import { formatScore, gameOf } from '../games/registry';
import { FREEZE_EVERY, levelFor, liveStreak, MAX_FREEZES, TIERS } from '../lib/gamify';
import { koDuration, useStudyDay } from '../lib/platform';
import { inReview } from '../lib/review';
import { link, type Route } from '../lib/router';
import { LinkRow } from '../me/controls';
import { Heatmap } from '../me/Heatmap';
import { abcSummary, areaRows, gamesSummary, heatWeeks, num, percent, type AreaRow } from '../me/stats';
import { useLibrary } from '../pack/library';
import { josa } from '../pet/pet';
import { MePetCard } from '../petui/MePetCard';
import { useStore } from '../state/store';

function Level() {
  const totalXp = useStore((s) => s.stats.totalXp);
  const l = levelFor(totalXp);
  return (
    <section className="me-level" aria-label="레벨">
      <div className="spread">
        <span className="pixel me-lv">Lv {l.level}</span>
        <span className="small muted num">모두 {num(totalXp)} XP</span>
      </div>
      <ProgressBar value={l.into} max={l.need} label={`레벨 ${l.level + 1}까지`} />
      <span className="small muted num">
        Lv {l.level + 1}까지 {num(l.need - l.into)} XP
      </span>
    </section>
  );
}

function Streak({ day }: { day: string }) {
  const stats = useStore((s) => s.stats);
  const goal = TIERS[useStore((s) => s.settings.goalTier)].xp;
  const { streak } = stats;
  const { current, freezes } = liveStreak(streak, day);
  const weeks = useMemo(() => heatWeeks(stats.days, stats.streak.frozenDays, day, goal), [stats, day, goal]);
  return (
    <section className="card">
      <h2 className="h3">연속 기록</h2>
      <dl className="me-tiles">
        <div>
          <dt>지금</dt>
          <dd>{current}일</dd>
        </div>
        <div>
          <dt>가장 길게</dt>
          <dd>{streak.longest}일</dd>
        </div>
        <div>
          <dt>보호권</dt>
          <dd>{freezes}개</dd>
        </div>
      </dl>
      <p className="small muted">
        쉬는 날에는 보호권이 저절로 쓰여 기록이 이어져요. 연속 {FREEZE_EVERY}일을 채울 때마다 그날 바로 하나 생기고 {MAX_FREEZES}개까지 모여요.
        {freezes > MAX_FREEZES && ' 선물로 받은 보호권은 더 가질 수 있어요.'}
      </p>
      <Heatmap weeks={weeks} />
    </section>
  );
}

/** the average time against the target */
const pace = (r: AreaRow): string => {
  const gap = Math.abs(r.over);
  const goal = koDuration(r.area.sec);
  return gap < 3 ? `목표 ${goal}${josa(goal, '와/과')} 비슷해요` : `목표보다 ${koDuration(gap)} ${r.over > 0 ? '길어요' : '짧아요'}`;
};

function Areas({ day }: { day: string }) {
  const q = useStore((s) => s.q);
  const areas = useLibrary((s) => s.areas);
  const byType = useLibrary((s) => s.byType);
  const status = useLibrary((s) => s.status);
  const questions = useLibrary((s) => s.questions);
  const gone = useMemo(() => Object.keys(q).filter((id) => !questions.has(id)).length, [q, questions]);
  const { rows, untouched } = useMemo(() => areaRows({ areas, byType }, q, day), [areas, byType, q, day]);
  if (status === 'loading') return null;
  return (
    <section>
      <h2 className="section-title">영역별 기록</h2>
      {rows.length === 0 ? (
        <p className="card flat muted">{Object.keys(q).length ? '지금까지 푼 문제의 문제팩이 이 휴대폰에 없어요. 문제팩을 넣으면 영역별 기록이 다시 보여요.' : '인적성 문제를 풀면 영역마다 정답률과 걸린 시간이 여기 보여요.'}</p>
      ) : (
        <div className="list">
          {rows.map((r) => (
            <div key={r.area.id} className="me-area">
              <a className="me-area-h" href={link('/apt/area', r.area.id)}>
                <span className="grow">
                  <span className="me-t">
                    {r.area.exam} {r.area.name}
                  </span>
                  <span className="me-d num">
                    {num(r.stat.seen)}문제 · 한 문제에 {koDuration(r.stat.sec ?? 0)}
                  </span>
                  <span className="me-d num">{pace(r)}</span>
                </span>
                <span className="me-rate num">
                  <span className="sr-only">정답률 </span>
                  {percent(r.rate)}
                </span>
                <Icon name="chev" />
              </a>
              {r.weak.length > 0 && (
                <div className="me-weak">
                  <span className="small muted">자주 틀린 유형</span>
                  {r.weak.map((t) => (
                    <a key={t.id} className="chip" href={link('/apt', t.id)}>
                      {t.name} <span className="num">{percent(t.rate)}</span>
                    </a>
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>
      )}
      {rows.some((r) => r.stat.again) && <p className="small muted me-under">{FIRST_WORDS}</p>}
      {rows.length > 0 && gone > 0 && <p className="small muted me-under">문제팩이 없는 {num(gone)}문제는 빠져 있어요.</p>}
      {rows.length > 0 && untouched.length > 0 && <p className="small muted me-under">아직 안 푼 영역: {untouched.map((a) => `${a.exam} ${a.name}`).join(', ')}</p>}
    </section>
  );
}

function Others({ day }: { day: string }) {
  const games = useStore((s) => s.games);
  const days = useStore((s) => s.stats.days);
  const abc = useStore((s) => s.abc);
  const g = useMemo(() => gamesSummary(games, days, day), [games, days, day]);
  const a = useMemo(() => abcSummary(abc), [abc]);
  const game = g.last && gameOf(g.last.id);
  return (
    <section>
      <h2 className="section-title">역검과 알파벳</h2>
      <div className="list">
        <LinkRow
          href="#/games"
          title="역검 게임"
          desc={g.last ? `모두 ${num(g.plays)}판 · 최근 7일 ${g.week}판${game ? ` · 마지막 ${game.name} ${formatScore(game, g.last.score)}` : ''}` : '아직 한 판도 안 했어요'}
        />
        <LinkRow
          href="#/abc"
          title="알파벳 순서"
          desc={a.n ? `${num(a.n)}번 · 정답률 ${percent(a.rate)}${a.weak.length ? ` · 약한 글자 ${a.weak.join(', ')}` : ''}` : '아직 연습하지 않았어요'}
        />
      </div>
    </section>
  );
}

function Links() {
  const wrong = useStore((s) => Object.values(s.q).filter(inReview).length);
  const packs = useLibrary((s) => s.packs.length);
  return (
    <nav className="list me-links" aria-label="더 보기">
      <LinkRow href="#/notes" title="오답 노트" value={wrong ? `${num(wrong)}문제` : undefined} />
      <LinkRow href="#/packs" title="문제팩" value={packs ? `${packs}개` : '맛보기만'} />
      <LinkRow href="#/settings" title="설정" />
    </nav>
  );
}

export default function Me({ route }: { route: Route }) {
  const day = useStudyDay();
  useScrollBack(route.path, useLibrary((s) => s.status !== 'loading'));
  return (
    <div className="stack me">
      <header className="spread">
        <h1 className="title">나</h1>
        <a className="icon-btn" href="#/settings" aria-label="설정">
          <Icon name="gear" />
        </a>
      </header>
      <MePetCard />
      <Level />
      <Streak day={day} />
      <Areas day={day} />
      <Others day={day} />
      <Links />
    </div>
  );
}
