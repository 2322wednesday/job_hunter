// 오답 노트: wrong answers by the day they come back, bookmarks, own notes.
import { memo, useLayoutEffect, useMemo, useRef } from 'react';
import { link, type Route } from '../lib/router';
import { useStudyDay } from '../lib/platform';
import type { QState, SetSpec } from '../types/state';
import { Icon } from '../components/Icon';
import { Chips, EmptyState, Seg, TopBar } from '../components/ui';
import { useLibrary, type LibQuestion } from '../pack/library';
import { withNumbers } from '../pack/twins';
import { useStore } from '../state/store';
import { pool } from '../apt/select';
import { startRun } from '../apt/start';
import { REVIEW, useDraw, useOnce, useRecords, useReview, useWaiting } from '../apt/hub/hooks';
import { byDay, entriesOf, filtersOf, inFilter, memoSet, typesIn, type Entries, type Filter, type Tab } from '../apt/hub/notes';
import { MoreButton, PacksLink, PAGE, useNoLibrary } from '../apt/hub/parts';
import { ResumeCard } from '../apt/hub/ResumeCard';
import { useScrollBack, useVisit } from '../apt/hub/visit';
import { gist, hiddenWords, stepsLeft } from '../apt/hub/words';

const FROM = '#/notes';
const TAB_NAMES: Record<Tab, string> = { wrong: '오답', marked: '북마크', memo: '메모' };

interface View {
  tab: Tab;
  filter: Filter;
  shown: number;
}
const FRESH: View = { tab: 'wrong', filter: 'all', shown: PAGE };

export default function Notes({ route }: { route: Route }) {
  const none = useNoLibrary();
  useScrollBack(route.path, !none);
  return (
    <>
      <TopBar back="/apt" title="오답 노트" />
      {none ?? <NotesPage path={route.path} />}
    </>
  );
}

function NotesPage({ path }: { path: string }) {
  const lib = useLibrary();
  const q = useStore((s) => s.q);
  const marks = useStore((s) => s.marks);
  const notes = useStore((s) => s.notes);
  const [view, setView] = useVisit<View>(path, FRESH);
  const { tab, shown } = view;
  const tabs = useMemo(() => {
    const rec = { q, marks, notes };
    return { wrong: entriesOf('wrong', lib, rec), marked: entriesOf('marked', lib, rec), memo: entriesOf('memo', lib, rec) } satisfies Record<Tab, Entries>;
  }, [lib, q, marks, notes]);
  const { list: whole, missing } = tabs[tab];
  const filters = useMemo(() => filtersOf(whole, lib.areas), [whole, lib.areas]);
  const filter = filters.some((f) => f.value === view.filter) ? view.filter : 'all';
  const list = useMemo(() => whole.filter((x) => inFilter(x, filter)), [whole, filter]);

  // coming back, the chosen filter may lie beyond the edge
  const chips = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const on = chips.current?.querySelector<HTMLElement>('.chip.on');
    if (on?.parentElement) on.parentElement.scrollLeft = on.offsetLeft - on.parentElement.offsetLeft - 16;
  }, [tab]);

  return (
    <div className="ap-page barred">
      <Seg label="보기" value={tab} options={(['wrong', 'marked', 'memo'] as const).map((t) => ({ value: t, label: `${TAB_NAMES[t]} ${tabs[t].list.length}` }))} onChange={(t) => setView({ tab: t, filter: 'all', shown: PAGE })} />
      {filters.length > 0 && (
        <div ref={chips}>
          <Chips label="시험과 영역" value={filter} options={filters.map((f) => ({ value: f.value, label: `${f.label} ${f.n}` }))} onChange={(f) => setView({ filter: f, shown: PAGE })} />
        </div>
      )}
      <ResumeCard from={FROM} />
      {tab === 'wrong' ? <WrongList list={list} shown={shown} /> : <PlainList list={list} shown={shown} memo={tab === 'memo'} />}
      <MoreButton left={list.length - shown} onClick={() => setView({ shown: shown + PAGE })} />
      {!whole.length && (missing ? <Hidden tab={tab} n={missing} /> : <Nothing tab={tab} />)}
      {whole.length > 0 && missing > 0 && (
        <p className="small muted ap-none">
          문제팩이 없어서 보이지 않는 문제가 {missing}개 있어요. <a href="#/packs">문제팩 보기</a>
        </p>
      )}
      {list.length > 0 && <Bar tab={tab} filter={filter} list={list} />}
    </div>
  );
}

/** Records without their questions: nothing is lost, only the packs are missing. */
function Hidden({ tab, n }: { tab: Tab; n: number }) {
  return (
    <EmptyState icon="book" title={hiddenWords(TAB_NAMES[tab], n)}>
      <p>기록은 그대로 있어요.</p>
      <PacksLink />
    </EmptyState>
  );
}

function Nothing({ tab }: { tab: Tab }) {
  if (tab === 'wrong')
    return (
      <EmptyState icon="checkCircle" title="지금은 오답이 없어요">
        틀린 문제는 여기에 모이고 1일, 3일, 7일, 14일 간격으로 다시 나와요.
      </EmptyState>
    );
  if (tab === 'marked')
    return (
      <EmptyState icon="bookmark" title="북마크한 문제가 없어요">
        문제 화면에서 북마크를 누르면 여기에 모여요.
      </EmptyState>
    );
  return (
    <EmptyState icon="pen" title="메모한 문제가 없어요">
      해설 아래에 메모를 남기면 여기에서 다시 볼 수 있어요.
    </EmptyState>
  );
}

function WrongList({ list, shown }: { list: LibQuestion[]; shown: number }) {
  const q = useStore((s) => s.q);
  const today = useStudyDay();
  const days = useMemo(() => byDay(list, shown, q, today), [list, shown, q, today]);
  return days.map((d) => (
    <section key={d.title}>
      <h2 className="section-title">
        {d.title} {d.n}문제
      </h2>
      <div className="list">
        {d.items.map((x) => (
          <NoteRow key={x.id} x={x} r={q[x.id]} />
        ))}
      </div>
    </section>
  ));
}

function PlainList({ list, shown, memo }: { list: LibQuestion[]; shown: number; memo: boolean }) {
  const q = useStore((s) => s.q);
  const notes = useStore((s) => s.notes);
  if (!list.length) return null;
  return (
    <div className="list ap-plain">
      {list.slice(0, shown).map((x) => (
        <NoteRow key={x.id} x={x} r={q[x.id]} note={memo ? notes[x.id] : undefined} />
      ))}
    </div>
  );
}

const NoteRow = memo(function NoteRow({ x: printed, r, note }: { x: LibQuestion; r?: QState; note?: string }) {
  // with the numbers it was last solved with: the pick belongs to them
  const x = withNumbers(printed, useLibrary((s) => s.twins), r?.twin);
  return (
    <a className="li ap-note" href={link('/q', printed.id)}>
      <span className="grow">
        <span className="tiny muted ap-block">
          {printed.area.exam} {printed.area.name} · {printed.typeInfo.name}
          {x?.twin && ' · 숫자 바꿈'}
        </span>
        <span className="ap-stem">{gist(x ?? printed)}</span>
        {note !== undefined ? <span className="small ap-memo">{note}</span> : <Answer x={x} r={r} />}
      </span>
      <span className="chev">
        <Icon name="chev" />
      </span>
    </a>
  );
});

/** My answer and the right one; nothing about a question that was not answered yet. `x` = undefined: its numbers are
 *  not on this phone any more. */
function Answer({ x, r }: { x?: LibQuestion; r?: QState }) {
  if (!r) return <span className="small muted ap-block ap-meta">아직 안 풀었어요</span>;
  if (r.last)
    return (
      <span className="small ap-block ap-meta ap-right">
        맞음{r.box !== undefined && <span className="muted"> · {stepsLeft(r)}번 더 맞히면 끝나요</span>}
      </span>
    );
  if (!x) return <span className="small ap-block ap-meta ap-wrong">틀림</span>;
  return (
    <span className="small ap-block ap-meta num">
      <span className="ap-wrong">{r.pick ? `내 답 ${r.pick}번` : '모르겠어요'}</span>
      <span className="muted" aria-hidden="true">
        {' → '}
      </span>
      <span className="ap-right">정답 {x.answer}번</span>
    </span>
  );
}

function Bar({ tab, filter, list }: { tab: Tab; filter: Filter; list: LibQuestion[] }) {
  const lib = useLibrary();
  const rec = useRecords();
  const count = useStore((s) => s.settings.apt.count);
  const today = useStudyDay();
  const once = useOnce();
  const waiting = useWaiting(FROM);
  const types = useMemo(() => typesIn(filter, lib.areas), [filter, lib.areas]);
  const dueSpec = useMemo<SetSpec | null>(() => (tab === 'wrong' ? { ...REVIEW, types } : null), [tab, types]);
  const allSpec = useMemo<SetSpec | null>(() => (tab === 'memo' ? null : { status: tab, types }), [tab, types]);
  const due = useReview(dueSpec, FROM);
  const all = useDraw(tab === 'wrong' ? '오답 풀기' : '북마크 풀기', allSpec, FROM);
  const dueAll = useMemo(() => (dueSpec ? pool(dueSpec, lib, rec, today).length : 0), [dueSpec, lib, rec, today]);

  if (tab === 'memo') {
    const qids = memoSet(list, rec.q, count);
    return (
      <div className="ap-bar">
        <div className="ap-bar-in">
          <button type="button" className={`btn grow ${waiting ? 'ghost' : ''}`} onClick={() => void once(() => startRun({ title: '메모한 문제', from: FROM, qids }))}>
            메모한 {qids.length}문제 풀기
          </button>
        </div>
      </div>
    );
  }
  // everything in the list is due anyway: one button is enough
  const both = due.n > 0 && all.n > 0 && dueAll < list.length;
  if (!due.n && !all.n) return null;
  return (
    <div className="ap-bar">
      <div className={`ap-bar-in ${both ? 'two' : ''}`}>
        {(both || !due.n) && (
          <button type="button" className={`btn grow ${both || waiting ? 'ghost' : ''}`} onClick={() => void all.start()}>
            {tab === 'wrong' ? '오답' : '북마크'} {all.n}문제 풀기
          </button>
        )}
        {due.n > 0 && (
          <button type="button" className={`btn grow ${waiting ? 'ghost' : ''}`} onClick={() => void due.start()}>
            오늘 복습 {due.n}문제 풀기
          </button>
        )}
      </div>
    </div>
  );
}
