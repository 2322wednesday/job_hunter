// One area of an exam: how each type goes against the real test's time, mixed sets, printed mock tests.
import { useMemo } from 'react';
import { link, type Route } from '../lib/router';
import { clock, koDuration, useStudyDay } from '../lib/platform';
import type { AreaInfo, ExamInfo } from '../types/question';
import { Icon } from '../components/Icon';
import { confirmSheet, EmptyState, TopBar } from '../components/ui';
import { useLibrary } from '../pack/library';
import { useStore } from '../state/store';
import { startExam } from '../apt/start';
import { accuracy, statOf } from '../apt/stats';
import { useOnce, useTypeStats } from '../apt/hub/hooks';
import { Figures, PacksLink, useNoLibrary } from '../apt/hub/parts';
import { ResumeCard } from '../apt/hub/ResumeCard';
import { StartBar, type Pick } from '../apt/hub/StartBar';
import { useScrollBack, useVisit } from '../apt/hub/visit';
import { examWords, knownWords, packsOf, percent } from '../apt/hub/words';

const FRESH: Pick = { packs: [], status: 'all' };

export default function AptArea({ route }: { route: Route }) {
  const none = useNoLibrary();
  const id = route.params.areaId;
  const area = useLibrary((s) => s.areas.find((a) => a.id === id));
  useScrollBack(route.path, !none);
  return (
    <>
      <TopBar back="/apt" title={area ? `${area.exam} ${area.name}` : '영역'} />
      {none ??
        (area ? (
          <AreaPage area={area} path={route.path} />
        ) : (
          <EmptyState icon="book" title="이 영역의 문제가 없어요">
            <p>문제팩이 지워졌을 수 있어요. 기록은 그대로 있어요.</p>
            <PacksLink />
          </EmptyState>
        ))}
    </>
  );
}

function AreaPage({ area, path }: { area: AreaInfo; path: string }) {
  const lib = useLibrary();
  const q = useStore((s) => s.q);
  const today = useStudyDay();
  const [view, setView] = useVisit<Pick>(path, FRESH);
  const stats = useTypeStats();
  const from = link('/apt/area', area.id);
  const types = useMemo(() => area.types.map((t) => t.id), [area]);
  const packs = useMemo(() => packsOf(types, lib), [types, lib]);
  const stat = useMemo(() => statOf(types.flatMap((t) => lib.byType.get(t) ?? []), q, today), [types, lib, q, today]);
  const exams = useMemo(() => lib.packs.flatMap((p) => p.pack.exams ?? []).filter((e) => e.area === area.id), [lib, area]);

  return (
    <div className="ap-page barred">
      <div className="ap-intro">
        <p>실제 시험은 {area.format ? `${area.format}, ` : ''}한 문제에 {koDuration(area.sec)}예요.</p>
      </div>
      <ResumeCard from={from} />
      <Figures stat={stat} area={area} />

      <section>
        <h2 className="section-title">유형별 기록</h2>
        <div className="list ap-table" role="table" aria-label="유형별 기록">
          <div className="ap-tr ap-th tiny muted" role="row">
            <span role="columnheader">유형</span>
            <span role="columnheader">정답률</span>
            <span role="columnheader">
              평균 시간
              <br />
              목표 {clock(area.sec)}
            </span>
          </div>
          {area.types.map((t) => {
            const s = stats.get(t.id)!;
            const a = accuracy(s);
            const over = s.sec === null ? 0 : s.sec - area.sec;
            return (
              <a key={t.id} className="ap-tr" role="row" href={link('/apt', t.id)}>
                <span role="cell">
                  <span className="h3 ap-block">{t.name}</span>
                  <span className="tiny muted num ap-block">
                    {s.seen}/{s.total}문제
                  </span>
                </span>
                <span role="cell" className="num">
                  {a === null ? '–' : percent(a)}
                </span>
                <span role="cell" className="num">
                  {s.sec === null ? '–' : clock(s.sec)}
                  {over >= 5 && <span className="tiny ap-over ap-block">{koDuration(over)} 초과</span>}
                </span>
              </a>
            );
          })}
        </div>
      </section>

      {exams.length > 0 && (
        <section>
          <h2 className="section-title">실전처럼 풀기</h2>
          <p className="small muted ap-under">책에 실린 모의고사를 실제 시험 시간으로 풀어요.</p>
          <div className="list">
            {exams.map((e) => (
              <ExamRow key={e.id} exam={e} from={from} />
            ))}
          </div>
        </section>
      )}
      <StartBar title={`${area.name} 섞어 풀기`} types={types} from={from} view={view} onChange={setView} packs={packs} mixed />
    </div>
  );
}

function ExamRow({ exam, from }: { exam: ExamInfo; from: string }) {
  const results = useStore((s) => s.exams[exam.id]);
  const once = useOnce();
  const words = examWords(results);
  const start = async () => {
    const { questions } = useLibrary.getState();
    const { q } = useStore.getState();
    const qids = exam.qids.filter((id) => questions.has(id));
    const known = knownWords(qids.filter((id) => q[id]).length, qids.length);
    const ok = await confirmSheet({
      title: exam.title,
      body: (
        <div className="stack">
          <p>
            {exam.minutes}분 동안 {qids.length}문제를 풀어요. 시작하면 바로 시간이 흐르고, 시간이 다 되면 제출돼요.
          </p>
          <p>점수와 해설은 제출한 뒤에 나와요.</p>
          {known && <p>{known}</p>}
        </div>
      ),
      ok: '실전처럼 풀기',
      cancel: '나중에',
    });
    if (ok) await startExam({ ...exam, qids }, from);
  };
  return (
    <button type="button" className="li" onClick={() => void once(start)}>
      <span className="grow">
        <span className="h3 ap-block">{exam.title}</span>
        <span className="small muted num ap-block">
          {exam.qids.length}문제 · {exam.minutes}분
        </span>
        {words && <span className="small num ap-block">{words}</span>}
      </span>
      <Icon name="chev" style={{ color: 'var(--ink-3)', flex: 'none' }} />
    </button>
  );
}
