// Pieces that the player and the question view share: where a question is from, the verdict, notes, reports, scans.
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import type { DayKey, QState } from '../../types/state';
import { CIRCLED } from '../../components/QuestionView';
import { PackId, PackImage, useAlone } from '../../components/Blocks';
import { Icon, type IconName } from '../../components/Icon';
import { Sheet, toast } from '../../components/ui';
import { koDuration } from '../../lib/platform';
import { useLibrary, type LibQuestion } from '../../pack/library';
import { persistNow, useStore } from '../../state/store';
import { willChange } from '../numbers';
import { against, backText } from './model';

/** Book, section and number, as printed. */
export function Source({ q }: { q: LibQuestion }) {
  const book = useLibrary((s) => s.packs.find((p) => p.pack.id === q.pack)?.pack.short);
  return (
    <span className="pl-src">
      {book && `${book} · `}
      {q.src.section} {q.src.no}번
    </span>
  );
}

/** Will this question come back with other numbers? */
export function useChanges(qid: string): boolean {
  const apt = useStore((s) => s.settings.apt);
  return useLibrary((s) => willChange(qid, apt, s));
}

/** The numbers are not those of the book. */
export const TwinChip = ({ onClick }: { onClick: () => void }) => (
  <button type="button" className="pl-twin" aria-haspopup="dialog" onClick={onClick}>
    <Icon name="refresh" size={14} />
    숫자 바꿈
  </button>
);

const toggleMark = (qid: string) => {
  useStore.getState().toggleMark(qid);
  void persistNow();
};

export function MarkRow({ qid }: { qid: string }) {
  const on = useStore((s) => !!s.marks[qid]);
  return (
    <button type="button" className="li pl-mark-row" aria-pressed={on} onClick={() => toggleMark(qid)}>
      <Icon name="bookmark" />
      <span className="grow">북마크</span>
      {on && <Icon name="check" title="표시함" />}
    </button>
  );
}

export function MarkButton({ qid }: { qid: string }) {
  const on = useStore((s) => !!s.marks[qid]);
  return (
    <button
      type="button"
      className={`icon-btn pl-mark ${on ? 'on' : ''}`}
      aria-label="북마크"
      aria-pressed={on}
      onClick={() => toggleMark(qid)}
    >
      <Icon name="bookmark" />
    </button>
  );
}

/** "정답이에요" / "아쉬워요", the time against the target, and when the question comes back. */
export function Verdict({ q, pick, sec, record, today, headRef }: { q: LibQuestion; pick: number; sec: number; record?: QState; today: DayKey; headRef?: React.Ref<HTMLHeadingElement> }) {
  const ok = pick === q.answer;
  const back = backText(record, today, useChanges(q.id));
  return (
    <div className={`pl-verdict ${ok ? 'ok' : 'bad'}`}>
      <h2 ref={headRef} tabIndex={-1} className="pl-verdict-h">
        <Icon name={ok ? 'checkCircle' : 'xCircle'} size={24} />
        <span>
          {ok ? '정답이에요' : pick === 0 ? `정답은 ${CIRCLED[q.answer - 1]}번이에요` : `아쉬워요. 정답은 ${CIRCLED[q.answer - 1]}번이에요`}
        </span>
      </h2>
      <p className="small">
        {koDuration(sec)} 걸렸어요.{pick > 0 && ` ${against(sec, q.area.sec)}.`}
      </p>
      {!ok && q.twin && <p className="small">숫자를 바꾼 문제라 정답이 책과 다를 수 있어요.</p>}
      {back && <p className="small">{back}.</p>}
    </div>
  );
}

// ---------------------------------------------------------------- sheets
/** Title of a sheet; takes the focus when it opens (no keyboard comes up) and gives it back afterwards. */
export function SheetHead({ children, right }: { children: ReactNode; right?: ReactNode }) {
  const ref = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    const before = document.activeElement as HTMLElement | null;
    ref.current?.focus({ preventScroll: true });
    return () => {
      if (before?.isConnected) before.focus({ preventScroll: true });
    };
  }, []);
  return (
    <div className="spread pl-sheet-head">
      <h2 ref={ref} tabIndex={-1} className="h2">
        {children}
      </h2>
      {right}
    </div>
  );
}

function NoteForm({ qid, onClose }: { qid: string; onClose: () => void }) {
  const first = useStore((s) => s.notes[qid] ?? '');
  const [text, setText] = useState(first);
  const now = useRef(text);
  now.current = text;
  useEffect(() => {
    // however the sheet goes away (tap beside it, phone locked, time up), the text is kept
    const save = () => {
      const s = useStore.getState();
      if ((s.notes[qid] ?? '') === now.current.trim()) return;
      s.setNote(qid, now.current);
      void persistNow();
    };
    const hidden = () => document.visibilityState === 'hidden' && save();
    document.addEventListener('visibilitychange', hidden);
    return () => {
      document.removeEventListener('visibilitychange', hidden);
      save();
    };
  }, [qid]);
  return (
    <div className="stack">
      <SheetHead
        right={
          <button type="button" className="btn small" onClick={onClose}>
            저장
          </button>
        }
      >
        메모
      </SheetHead>
      <textarea className="textarea" aria-label="메모" placeholder="헷갈린 점, 다음에 볼 공식" value={text} onChange={(e) => setText(e.target.value)} />
    </div>
  );
}

const REASONS = ['글자나 숫자가 달라요', '표나 그림이 이상해요'];
/** nothing to compare with the book */
const REASONS_TWIN = ['글자나 숫자가 이상해요', '표나 그림이 이상해요'];
const REASONS_SOL = ['정답이 이상해요', '해설이 이상해요'];
const REASON_QUICK = '속산 풀이가 이상해요';

/** reports that were typed but not sent: a tap beside the sheet or the end of the time closes it */
const drafts = new Map<string, { picked: string[]; text: string }>();

function ReportForm({ q: { id: qid, twin, quick }, revealed, onClose }: { q: LibQuestion; revealed: boolean; onClose: () => void }) {
  const key = `${qid}/${twin ?? 0}`;
  const [picked, setPicked] = useState<string[]>(() => drafts.get(key)?.picked ?? []);
  const [text, setText] = useState(() => drafts.get(key)?.text ?? '');
  useEffect(() => void drafts.set(key, { picked, text }), [key, picked, text]);
  const send = () => {
    const words = [picked.join(', '), text.trim()].filter(Boolean).join(': ');
    if (!words) return;
    useStore.getState().addReport({ qid, text: words, ...(twin && { twin }) });
    void persistNow();
    drafts.delete(key);
    onClose();
    toast('적어 뒀어요. 설정에서 모아 볼 수 있어요.');
  };
  return (
    <div className="stack">
      <SheetHead
        right={
          <button type="button" className="btn small" disabled={!picked.length && !text.trim()} onClick={send}>
            남기기
          </button>
        }
      >
        무엇이 잘못됐나요?
      </SheetHead>
      <div className="pl-reasons">
        {[...(twin ? REASONS_TWIN : REASONS), ...(revealed ? REASONS_SOL : []), ...(revealed && quick ? [REASON_QUICK] : [])].map((r) => {
          const on = picked.includes(r);
          return (
            <button key={r} type="button" className={`chip ${on ? 'on' : ''}`} aria-pressed={on} onClick={() => setPicked(on ? picked.filter((x) => x !== r) : [...picked, r])}>
              {r}
            </button>
          );
        })}
      </div>
      <textarea className="textarea" aria-label="자세한 내용" placeholder="자세히 적어 주면 고치기 쉬워요 (선택)" value={text} onChange={(e) => setText(e.target.value)} />
    </div>
  );
}

/** Page cut-outs of the original, full screen; a tap on one zooms in. */
function Scans({ q, revealed, onClose }: { q: LibQuestion; revealed: boolean; onClose: () => void }) {
  const layer = useRef<HTMLDivElement>(null);
  const [zoomed, setZoomed] = useState('');
  useAlone(layer);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && !document.querySelector('.zoomer') && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);
  const part = (title: string, ids: string[] | undefined) =>
    ids?.length ? (
      <section>
        <h3 className="section-title">{title}</h3>
        {ids.map((id) => (
          <PackImage key={id} id={id} alt={`${title} 원본`} zoom={{ open: zoomed === id, set: (open) => setZoomed(open ? id : '') }} />
        ))}
      </section>
    ) : null;
  return createPortal(
    <div ref={layer} className="pl-scans" role="dialog" aria-modal="true" aria-label="원본 보기">
      <div className="pl-scans-head">
        <SheetHead
          right={
            <button type="button" className="icon-btn" aria-label="닫기" onClick={onClose}>
              <Icon name="x" />
            </button>
          }
        >
          원본
        </SheetHead>
      </div>
      <p className="small muted">{q.twin ? '책에 있는 문제예요. 숫자와 정답이 지금 보는 문제와 달라요.' : '누르면 크게 볼 수 있어요.'}</p>
      <PackId.Provider value={q.pack}>
        {part('문제', q.scan)}
        {revealed && part('해설', q.solScan)}
      </PackId.Provider>
    </div>,
    document.body,
  );
}

export const hasScan = (q: LibQuestion, revealed: boolean): boolean => !!(q.scan?.length || (revealed && q.solScan?.length));

export type QSheet = 'note' | 'report' | 'scan';

export function QuestionSheets({ q, open, revealed, onClose }: { q: LibQuestion; open: string | null; revealed: boolean; onClose: () => void }) {
  return (
    <>
      <Sheet open={open === 'note'} onClose={onClose} label="메모">
        <NoteForm qid={q.id} onClose={onClose} />
      </Sheet>
      <Sheet open={open === 'report'} onClose={onClose} label="오류 신고">
        <ReportForm q={q} revealed={revealed} onClose={onClose} />
      </Sheet>
      {open === 'scan' && <Scans q={q} revealed={revealed} onClose={onClose} />}
    </>
  );
}

/** The learner's own note, under the solution. */
export function NoteText({ qid, onEdit }: { qid: string; onEdit?: () => void }) {
  const note = useStore((s) => s.notes[qid]);
  if (!note) return null;
  return (
    <button type="button" className="pl-note" disabled={!onEdit} onClick={onEdit}>
      <span className="pl-note-h">
        <Icon name="pen" size={16} /> 내 메모
      </span>
      <span>{note}</span>
    </button>
  );
}

/** 원본 보기 · 메모 · 북마크 · 오류 신고 */
export function QuestionActions({ q, revealed, onOpen }: { q: LibQuestion; revealed: boolean; onOpen: (s: QSheet) => void }) {
  const marked = useStore((s) => !!s.marks[q.id]);
  const item = (icon: IconName, label: string, onClick: () => void, pressed?: boolean) => (
    <button type="button" className={pressed ? 'on' : ''} aria-pressed={pressed} onClick={onClick}>
      <Icon name={icon} size={22} />
      {label}
    </button>
  );
  return (
    <div className="pl-acts">
      {hasScan(q, revealed) && item('search', '원본 보기', () => onOpen('scan'))}
      {item('pen', '메모', () => onOpen('note'))}
      {item(
        'bookmark',
        '북마크',
        () => toggleMark(q.id),
        marked,
      )}
      {item('flag', '오류 신고', () => onOpen('report'))}
    </div>
  );
}
