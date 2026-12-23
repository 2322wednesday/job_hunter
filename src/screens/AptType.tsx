// One question type: own numbers, the next set, and all its questions.
import { useMemo } from 'react';
import { link, type Route } from '../lib/router';
import { koDuration, useStudyDay } from '../lib/platform';
import type { TypeInfo } from '../types/question';
import { EmptyState, TopBar } from '../components/ui';
import { useLibrary } from '../pack/library';
import { useStore } from '../state/store';
import { pool } from '../apt/select';
import { statOf } from '../apt/stats';
import { bySection } from '../apt/hub/notes';
import { Figures, MoreButton, PacksLink, PAGE, QuestionRow, useNoLibrary, Words } from '../apt/hub/parts';
import { ResumeCard } from '../apt/hub/ResumeCard';
import { StartBar, toggled, type Pick } from '../apt/hub/StartBar';
import { useScrollBack, useVisit } from '../apt/hub/visit';
import { packsOf, specOf, tileWords } from '../apt/hub/words';

interface View extends Pick {
  subs: string[];
  shown: number;
}
const FRESH: View = { subs: [], packs: [], status: 'all', shown: PAGE };

export default function AptType({ route }: { route: Route }) {
  const none = useNoLibrary();
  const id = route.params.typeId;
  const type = useLibrary((s) => s.areas.flatMap((a) => a.types).find((t) => t.id === id));
  useScrollBack(route.path, !none);
  return (
    <>
      <TopBar back="/apt" title={type?.name ?? '유형'} />
      {none ??
        (type ? (
          <TypePage type={type} path={route.path} />
        ) : (
          <EmptyState icon="book" title="이 유형의 문제가 없어요">
            <p>문제팩이 지워졌을 수 있어요. 기록은 그대로 있어요.</p>
            <PacksLink />
          </EmptyState>
        ))}
    </>
  );
}

function TypePage({ type, path }: { type: TypeInfo; path: string }) {
  const lib = useLibrary();
  const q = useStore((s) => s.q);
  const marks = useStore((s) => s.marks);
  const today = useStudyDay();
  const [view, setView] = useVisit<View>(path, FRESH);
  const { subs, packs: books, status, shown } = view;
  // a filter changes the list: it starts from the top again
  const change = (p: Partial<View>) => setView({ shown: PAGE, ...p });

  const area = lib.areas.find((a) => a.types.some((t) => t.id === type.id))!;
  const ids = lib.byType.get(type.id)!;
  const from = link('/apt', type.id);
  const types = useMemo(() => [type.id], [type.id]);
  const packs = useMemo(() => packsOf(types, lib), [types, lib]);
  const stat = useMemo(() => statOf(ids, q, today), [ids, q, today]);
  const bySub = useMemo(
    () => (type.subs ?? []).map((sub) => ({ sub, stat: statOf(ids.filter((id) => lib.questions.get(id)?.sub === sub), q, today) })).filter((x) => x.stat.total),
    [type, ids, lib, q, today],
  );
  const list = useMemo(() => pool(specOf(types, { subs, packs: books, status }), lib, { q, marks }, today), [types, subs, books, status, lib, q, marks, today]);
  const groups = useMemo(() => bySection(list.slice(0, shown), (id) => packs.find((p) => p.id === id)?.name ?? ''), [list, shown, packs]);
  const all = list.length === ids.length;

  return (
    <div className="ap-page barred">
      <div className="ap-intro">
        {type.desc && <p>{type.desc}</p>}
        <p className="small muted">
          {area.exam} {area.name} · 실제 시험은 한 문제에 {koDuration(area.sec)}
        </p>
      </div>
      <ResumeCard from={from} />
      <Figures stat={stat} area={area} />

      {bySub.length > 1 && (
        <section>
          <div className="ap-head">
            <h2 className="section-title">골라서 풀기</h2>
            {subs.length > 0 && (
              <button type="button" className="btn text small" onClick={() => change({ subs: [] })}>
                선택 지우기
              </button>
            )}
          </div>
          <div className="ap-subs" role="group" aria-label="세부 유형">
            {bySub.map(({ sub, stat: s }) => (
              <button key={sub} type="button" className={`ap-sub ${subs.includes(sub) ? 'on' : ''}`} aria-pressed={subs.includes(sub)} onClick={() => change({ subs: toggled(subs, sub, bySub.length) })}>
                <b>{sub}</b>
                <span className="num"><Words list={tileWords(s)} /></span>
              </button>
            ))}
          </div>
        </section>
      )}

      <section>
        <h2 className="section-title">{all ? `모든 문제 ${ids.length}개` : `고른 문제 ${list.length}개`}</h2>
        {groups.map((g, i) => (
          <div key={i} className="ap-group">
            <h3 className="small muted">{g.title}</h3>
            <div className="list">
              {g.items.map((x) => (
                <QuestionRow key={x.id} x={x} r={q[x.id]} marked={!!marks[x.id]} today={today} />
              ))}
            </div>
          </div>
        ))}
        {!list.length && <p className="ap-none muted">{status === 'wrong' ? '틀린 문제가 없어요.' : status === 'new' ? '모두 한 번씩 풀었어요.' : '고른 조건에 맞는 문제가 없어요.'}</p>}
        <MoreButton left={list.length - shown} onClick={() => setView({ shown: shown + PAGE })} />
      </section>
      <StartBar title={subs.length === 1 ? `${type.name} · ${subs[0]}` : type.name} types={types} from={from} view={view} onChange={change} packs={packs} />
    </div>
  );
}
