// #/q/:qid: one question outside a set. The answer stays hidden until it is asked for (?show=1 shows it at once).
import { useCallback, useLayoutEffect, useRef, useState } from 'react';
import { hashQuery, link, type Route } from '../lib/router';
import { EmptyState, TopBar } from '../components/ui';
import { CIRCLED, Choices, QuestionBody, Solution } from '../components/QuestionView';
import { koDuration, useStudyDay } from '../lib/platform';
import { dayKey, formatKoDate } from '../lib/dates';
import { backText } from '../apt/player/model';
import { MarkButton, NoteText, QuestionActions, QuestionSheets, Source, type QSheet } from '../apt/player/parts';
import { explained, startRun } from '../apt/start';
import type { QState } from '../types/state';
import { useLibrary } from '../pack/library';
import { useStore } from '../state/store';
import '../styles/player.css';

export default function QuestionScreen({ route }: { route: Route }) {
  const { qid } = route.params;
  const status = useLibrary((s) => s.status);
  const q = useLibrary((s) => s.questions.get(qid));
  const record = useStore((s) => s.q[qid]);
  const today = useStudyDay();
  const [shown, setShown] = useState(() => hashQuery().get('show') === '1');
  const [open, setOpen] = useState<QSheet | null>(null);
  const close = useCallback(() => setOpen(null), []);
  const busy = useRef(false);
  useLayoutEffect(() => {
    window.scrollTo(0, 0); // in braces: newer browsers return a promise
  }, []);

  if (!q)
    return (
      <>
        <TopBar back="/apt" title="문제" />
        {status === 'loading' ? (
          <div className="empty">불러오는 중…</div>
        ) : (
          <EmptyState icon="book" title="이 문제의 문제팩이 없어요">
            <p>문제팩을 다시 받으면 볼 수 있어요. 기록과 메모는 그대로 있어요.</p>
            <a className="btn" href="#/packs" style={{ marginTop: 12 }}>
              문제팩 보기
            </a>
          </EmptyState>
        )}
        <Record record={record} today={today} />
        <NoteText qid={qid} />
      </>
    );

  const solve = async () => {
    if (busy.current) return;
    busy.current = true;
    await startRun({ title: q.typeInfo.name, from: link('/q', qid), qids: [qid], prefs: explained(useStore.getState().settings.apt.timer) });
    busy.current = false;
  };

  return (
    <>
      <TopBar back="/apt" title={q.typeInfo.name} right={<MarkButton qid={qid} />} />
      <div className="pl-view">
        <div className="pl-head">
          <Source q={q} />
        </div>
        <div className="q">
          <QuestionBody q={q} />
          <Choices q={q} pick={shown ? (record?.pick ?? 0) : 0} reveal={shown} />
        </div>
        <div className="row pl-view-go">
          <button type="button" className="btn grow" onClick={() => void solve()}>
            {record ? '다시 풀기' : '풀어 보기'}
          </button>
          <button type="button" className="btn ghost grow" aria-expanded={shown} onClick={() => setShown(!shown)}>
            {shown ? '정답 가리기' : '정답과 해설'}
          </button>
        </div>
        {shown && (
          <section className="pl-after" aria-label="해설">
            <h2 className="h2">정답 {CIRCLED[q.answer - 1]}</h2>
            <div className="q">
              <Solution q={q} />
            </div>
          </section>
        )}
        <Record record={record} today={today} />
        <NoteText qid={qid} onEdit={() => setOpen('note')} />
        <QuestionActions q={q} revealed={shown} onOpen={setOpen} />
      </div>
      <QuestionSheets q={q} open={open} revealed={shown} onClose={close} />
    </>
  );
}

function Record({ record, today }: { record?: QState; today: string }) {
  if (!record) return null;
  const back = backText(record, today);
  return (
    <p className="pl-record small muted">
      {record.n}번 풀어 {record.ok}번 맞혔어요. 마지막은 {formatKoDate(dayKey(record.at))}, {koDuration(record.sec)} 걸렸어요.
      {back && ` ${back}.`}
    </p>
  );
}
