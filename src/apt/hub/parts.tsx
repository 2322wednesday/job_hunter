// Rows and figures shared by 인적성, the area page, the type page and 오답 노트.
import { memo, type ReactNode } from 'react';
import type { AreaInfo, TypeInfo } from '../../types/question';
import type { DayKey, QState } from '../../types/state';
import { Icon, type IconName } from '../../components/Icon';
import { EmptyState, ProgressBar } from '../../components/ui';
import { koDuration } from '../../lib/platform';
import { link } from '../../lib/router';
import { useLibrary, type LibQuestion } from '../../pack/library';
import { withNumbers } from '../../pack/twins';
import type { TypeStat } from '../stats';
import { accuracyWords, fixedWords, gist, paceWords, rowState, rowWords, type RowState } from './words';

/** What to show instead of a screen while there are no questions; null = go on. */
export function useNoLibrary(): ReactNode {
  const status = useLibrary((s) => s.status);
  const empty = useLibrary((s) => !s.questions.size);
  if (status === 'loading') return <div className="empty">불러오는 중…</div>;
  if (status === 'error')
    return (
      <EmptyState icon="alert" title="문제를 읽지 못했어요">
        <p>푼 기록은 그대로 있어요.</p>
        <button type="button" className="btn small ap-empty-btn" onClick={() => void useLibrary.getState().load()}>
          다시 읽기
        </button>
      </EmptyState>
    );
  if (empty)
    return (
      <EmptyState icon="book" title="아직 문제가 없어요">
        <p>문제팩을 넣으면 유형별로 풀 수 있어요.</p>
        <PacksLink />
      </EmptyState>
    );
  return null;
}

export const PacksLink = () => (
  <a className="btn small ap-empty-btn" href="#/packs">
    문제팩 넣기
  </a>
);

/** "A · B · C", broken only between the parts */
export const Words = ({ list }: { list: readonly string[] }) =>
  list.map((w, i) => (
    <span key={w} className="ap-word">
      {w}
      {i < list.length - 1 && ' · '}
    </span>
  ));

export function TypeRow({ type, stat }: { type: TypeInfo; stat: TypeStat }) {
  const line = accuracyWords(stat) ?? type.desc;
  return (
    <a className="li ap-type" href={link('/apt', type.id)}>
      <span className="grow">
        <span className="h3 ap-block">{type.name}</span>
        {line && <span className="small muted ap-block">{line}</span>}
      </span>
      <span className="ap-count">
        <span className="small num muted">
          <span className="sr-only">푼 문제 </span>
          {stat.seen}/{stat.total}
        </span>
        <span aria-hidden="true">
          <ProgressBar value={stat.seen} max={stat.total} thin />
        </span>
      </span>
      <Icon name="chev" style={CHEV} />
    </a>
  );
}
const CHEV = { color: 'var(--ink-3)', flex: 'none' } as const;

/** Own numbers of a type or an area. */
export function Figures({ stat, area }: { stat: TypeStat; area: AreaInfo }) {
  if (!stat.seen || stat.sec === null) return <p className="ap-lead muted">{stat.total}문제가 있어요. 아직 풀지 않았어요.</p>;
  const note = fixedWords(stat);
  return (
    <div>
      <dl className="ap-figures">
        <div>
          <dt>푼 문제</dt>
          <dd className="num">
            {stat.seen}
            <small>/{stat.total}</small>
          </dd>
        </div>
        <div>
          <dt>정답률</dt>
          <dd className="num">
            {Math.round((stat.ok / stat.seen) * 100)}
            <small>%</small>
          </dd>
        </div>
        <div>
          <dt>평균 시간</dt>
          <dd className="num">{koDuration(stat.sec)}</dd>
        </div>
      </dl>
      <p className="small muted ap-pace">{paceWords(stat.sec, area.sec)}</p>
      {note && <p className="small muted ap-pace">{note}</p>}
    </div>
  );
}

const STATE: Record<RowState, { icon: IconName | null; label: string }> = {
  new: { icon: null, label: '안 푼 문제' },
  right: { icon: 'check', label: '맞음' },
  wrong: { icon: 'x', label: '틀림' },
  due: { icon: 'repeat', label: '오늘 복습' },
};

/** One question in the list of a type. */
export const QuestionRow = memo(function QuestionRow({ x: printed, r, marked, today }: { x: LibQuestion; r?: QState; marked: boolean; today: DayKey }) {
  // as the question page shows it: with the numbers it was last solved with
  const x = withNumbers(printed, useLibrary((s) => s.twins), r?.twin) ?? printed;
  const state = rowState(r, today);
  const words = rowWords(x, r, today);
  const { icon, label } = STATE[state];
  return (
    <a className="li ap-q" href={link('/q', x.id)}>
      <span className="ap-no num">{x.src.no}</span>
      <span className="grow">
        <span className="ap-stem">{gist(x)}</span>
        {words && <span className="tiny muted ap-block ap-meta">{words}</span>}
      </span>
      {marked && (
        <span className="ap-mark">
          <Icon name="bookmark" size={18} title="북마크" />
        </span>
      )}
      <span className={`ap-state ${state}`}>{icon ? <Icon name={icon} size={18} title={label} /> : <span className="sr-only">{label}</span>}</span>
    </a>
  );
});

export function MoreButton({ left, onClick }: { left: number; onClick: () => void }) {
  if (left <= 0) return null;
  return (
    <button type="button" className="btn ghost block ap-more" onClick={onClick}>
      {left > PAGE ? `${PAGE}문제 더 보기 (남은 ${left}문제)` : `${left}문제 더 보기`}
    </button>
  );
}
/** rows of a long list that are shown at a time */
export const PAGE = 30;
