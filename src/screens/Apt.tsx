// 인적성: what to solve now, then the types of the chosen exam.
import { useMemo } from 'react';
import type { Route } from '../lib/router';
import { link } from '../lib/router';
import { useStudyDay } from '../lib/platform';
import type { AreaInfo } from '../types/question';
import { Icon } from '../components/Icon';
import { Seg } from '../components/ui';
import { PackNotice } from '../packui/PackNotice';
import { useLibrary } from '../pack/library';
import { useStore } from '../state/store';
import { pool } from '../apt/select';
import { suggestTypes, type Suggestion, type TypeStat } from '../apt/stats';
import { REVIEW, useDraw, useExam, useRecords, useReview, useTypeStats } from '../apt/hub/hooks';
import { entriesOf } from '../apt/hub/notes';
import { TypeRow, useNoLibrary } from '../apt/hub/parts';
import { ResumeCard } from '../apt/hub/ResumeCard';
import { StepCard } from '../apt/hub/StepCard';
import { useScrollBack } from '../apt/hub/visit';
import { hiddenWords, whyWords } from '../apt/hub/words';

const FROM = '#/apt';

export default function Apt({ route }: { route: Route }) {
  const none = useNoLibrary();
  useScrollBack(route.path, !none);
  return (
    <div className="ap-page">
      <h1 className="title">인적성</h1>
      {none ? (
        <>
          <ResumeCard />
          {none}
        </>
      ) : (
        <Hub />
      )}
    </div>
  );
}

function Hub() {
  const areas = useLibrary((s) => s.areas);
  const exams = useMemo(() => [...new Set(areas.map((a) => a.exam))], [areas]);
  const [exam, setExam] = useExam(exams);
  const stats = useTypeStats();
  return (
    <>
      <div className="stack">
        <Now exam={exam} />
        <PackNotice />
        <NotesRow />
      </div>
      <div className="ap-exam">{exams.length > 1 ? <Seg label="시험" value={exam} options={exams.map((e) => ({ value: e, label: e }))} onChange={setExam} /> : <h2 className="h2">{exam}</h2>}</div>
      {areas
        .filter((a) => a.exam === exam)
        .map((a) => (
          <Area key={a.id} area={a} stats={stats} />
        ))}
    </>
  );
}

/** The next step: an unfinished set, 오답 that are due, or a type worth practising. */
function Now({ exam }: { exam: string }) {
  const resuming = useStore((s) => !!s.run && !s.run.done && s.run.qids.length > 0);
  const lib = useLibrary();
  const rec = useRecords();
  const today = useStudyDay();
  const due = useMemo(() => pool(REVIEW, lib, rec, today).length, [lib, rec, today]);
  const next = useMemo(() => (resuming || due ? undefined : suggestTypes(lib, rec.q, today, [exam])[0]), [resuming, due, lib, rec, today, exam]);
  return (
    <>
      <ResumeCard />
      {due > 0 && <Review due={due} quiet={resuming} />}
      {next && <Next key={next.type.id} s={next} />}
    </>
  );
}

function Review({ due, quiet }: { due: number; quiet: boolean }) {
  const draw = useReview(REVIEW, FROM);
  return (
    <StepCard
      title="오답 복습"
      action={
        <button type="button" className={`btn small ${quiet ? 'ghost' : ''}`} onClick={() => void draw.start()}>
          {draw.n}문제 풀기
        </button>
      }
    >
      오늘 다시 볼 문제가 {due}개예요
    </StepCard>
  );
}

function Next({ s }: { s: Suggestion }) {
  const spec = useMemo(() => ({ types: [s.type.id] }), [s.type.id]);
  const draw = useDraw(s.type.name, spec, FROM);
  const today = useStudyDay();
  return (
    <StepCard
      title={s.type.name}
      action={
        <button type="button" className="btn small" onClick={() => void draw.start()}>
          {draw.n}문제 풀기
        </button>
      }
    >
      {whyWords(s.why, s.stat, today)}
    </StepCard>
  );
}

function NotesRow() {
  const lib = useLibrary();
  const q = useStore((s) => s.q);
  const marks = useStore((s) => s.marks);
  const notes = useStore((s) => s.notes);
  const words = useMemo(() => {
    const [wrong, marked, memo] = (['wrong', 'marked', 'memo'] as const).map((tab) => entriesOf(tab, lib, { q, marks, notes }));
    if (!wrong.list.length && wrong.missing) return hiddenWords('오답', wrong.missing);
    if (!wrong.list.length && !marked.list.length && !memo.list.length) {
      if (marked.missing) return hiddenWords('북마크', marked.missing);
      if (memo.missing) return hiddenWords('메모', memo.missing);
    }
    return `오답 ${wrong.list.length} · 북마크 ${marked.list.length} · 메모 ${memo.list.length}`;
  }, [lib, q, marks, notes]);
  return (
    <div className="list">
      <a className="li" href="#/notes">
        <Icon name="book" style={{ color: 'var(--m-ink)', flex: 'none' }} />
        <span className="grow">
          <span className="h3 ap-block">오답 노트</span>
          <span className="small muted num ap-block">{words}</span>
        </span>
        <span className="chev">
          <Icon name="chev" />
        </span>
      </a>
    </div>
  );
}

function Area({ area, stats }: { area: AreaInfo; stats: Map<string, TypeStat> }) {
  const mocks = useLibrary((s) => s.packs.reduce((n, p) => n + (p.pack.exams?.filter((e) => e.area === area.id).length ?? 0), 0));
  const spec = useMemo(() => ({ types: area.types.map((t) => t.id) }), [area]);
  const mix = useDraw(`${area.name} 섞어 풀기`, spec, FROM);
  return (
    <section className="ap-area">
      <a className="ap-area-head" href={link('/apt/area', area.id)}>
        <h2 className="h2">{area.name}</h2>
        <span className="small muted grow">{area.format}</span>
        <span className="small ap-go">{mocks ? `모의고사 ${mocks}회` : '자세히'}</span>
        <Icon name="chev" style={{ color: 'var(--ink-3)', flex: 'none' }} />
      </a>
      <div className="list">
        {area.types.map((t) => (
          <TypeRow key={t.id} type={t} stat={stats.get(t.id)!} />
        ))}
        {area.types.length > 1 && (
          <button type="button" className="li ap-mix" onClick={() => void mix.start()}>
            <span className="grow h3">{area.name} 섞어 풀기</span>
            <span className="small num">{mix.n}문제</span>
            <Icon name="play" />
          </button>
        )}
      </div>
    </section>
  );
}
