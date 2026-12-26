// #/q/:qid: one question outside a set. The answer stays hidden until it is asked for (?show=1 shows it at once).
// It has the numbers it was last solved with, or those of ?n= (0 = as printed; src/pack/twins.ts).
import { useCallback, useLayoutEffect, useRef, useState } from 'react';
import { hashQuery, link, type Route } from '../lib/router';
import { EmptyState, Seg, TopBar } from '../components/ui';
import { CIRCLED, Choices, QuestionBody, Solution } from '../components/QuestionView';
import { koDuration, useStudyDay } from '../lib/platform';
import { dayKey, formatKoDate } from '../lib/dates';
import { backText } from '../apt/player/model';
import { MarkButton, NoteText, QuestionActions, QuestionSheets, Source, useChanges, type QSheet } from '../apt/player/parts';
import { explained, startRun } from '../apt/start';
import type { QState } from '../types/state';
import { useLibrary } from '../pack/library';
import { withNumbers } from '../pack/twins';
import { useStore } from '../state/store';
import '../styles/player.css';

export default function QuestionScreen({ route }: { route: Route }) {
  const { qid } = route.params;
  const status = useLibrary((s) => s.status);
  const printed = useLibrary((s) => s.questions.get(qid));
  const twins = useLibrary((s) => s.twins);
  const record = useStore((s) => s.q[qid]);
  const wanted = hashQuery().get('n'); // gone from the address after another answer from here
  const changed = printed && withNumbers(printed, twins, wanted === null ? record?.twin : Number(wanted)); // undefined: not on this phone
  const [book, setBook] = useState(false);
  const q = book ? printed : (changed ?? printed);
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
        <Record qid={qid} record={record} today={today} />
        <NoteText qid={qid} />
      </>
    );

  const solve = async () => {
    if (busy.current) return;
    busy.current = true;
    // whoever is looking at the numbers of the book gets those
    const prefs = { ...explained(useStore.getState().settings.apt.timer), ...(book && { numbers: 'book' as const }) };
    await startRun({ title: q.typeInfo.name, from: link('/q', qid), qids: [qid], prefs });
    busy.current = false;
  };

  return (
    <>
      <TopBar back="/apt" title={q.typeInfo.name} right={<MarkButton qid={qid} />} />
      <div className="pl-view">
        <div className="pl-head">
          <Source q={q} />
        </div>
        {changed?.twin && (
          <Seg
            label="어떤 숫자로 볼까요?"
            value={book ? 'book' : 'new'}
            options={[
              { value: 'new', label: '숫자 바꾼 문제' },
              { value: 'book', label: '책에 있는 문제' },
            ]}
            onChange={(v) => setBook(v === 'book')}
          />
        )}
        {q.gone && <p className="pl-gone small muted">그 뒤에 새 숫자로 바뀐 문제예요. 전에 푼 모습 그대로 보여 드려요.</p>}
        {!changed && <p className="pl-gone small muted">그때의 숫자는 이 휴대폰에 없어서 책에 있는 문제를 보여 드려요.</p>}
        <div className="q" key={q.twin ?? 0}>
          <QuestionBody q={q} />
          <Choices q={q} pick={shown && record?.twin === q.twin ? (record?.pick ?? 0) : 0} reveal={shown} />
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
        <Record qid={qid} record={record} today={today} />
        <NoteText qid={qid} onEdit={() => setOpen('note')} />
        <QuestionActions q={q} revealed={shown} onOpen={setOpen} />
      </div>
      <QuestionSheets q={q} open={open} revealed={shown} onClose={close} />
    </>
  );
}

function Record({ qid, record, today }: { qid: string; record?: QState; today: string }) {
  const changes = useChanges(qid);
  if (!record) return null;
  const back = backText(record, today, changes);
  return (
    <p className="pl-record small muted">
      {record.n}번 풀어 {record.ok}번 맞혔어요. 마지막은 {formatKoDate(dayKey(record.at))}, {koDuration(record.sec)} 걸렸어요.
      {back && ` ${back}.`}
    </p>
  );
}
