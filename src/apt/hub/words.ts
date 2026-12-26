// What the 인적성 screens say about numbers (pure).
import type { AptPrefs, AptRun, DayKey, ExamResult, QState, SetSpec } from '../../types/state';
import type { Library, LibQuestion } from '../../pack/library';
import { blockTexts } from '../../pack/format';
import { dayKey, diffDays } from '../../lib/dates';
import { koDuration } from '../../lib/platform';
import { inReview, isDue, STEPS } from '../../lib/review';
import { richPlain } from '../../lib/rich';
import { accuracy, ENOUGH, RESTED, type Suggestion, type TypeStat } from '../stats';

export const ORDER_WORDS: Record<AptPrefs['order'], string> = { smart: '추천 순서', random: '무작위', book: '책 순서' };
export const FEEDBACK_WORDS: Record<AptPrefs['feedback'], string> = { now: '바로 해설', end: '끝나고 해설' };
export const TIMER_WORDS: Record<AptPrefs['timer'], string> = { pace: '목표 시간', exam: '제한 시간', off: '안 보기' };
export const ORDER_HINT: Record<AptPrefs['order'], string> = {
  smart: '복습할 문제와 안 푼 문제가 먼저 나와요.',
  random: '푼 문제도 섞여 나와요.',
  book: '안 푼 문제부터 책에 나온 순서대로 나와요.',
};
export const TIMER_HINT: Record<AptPrefs['timer'], string> = {
  pace: '문제마다 실제 시험의 시간과 비교해 보여 줘요.',
  exam: '시간이 다 되면 세트가 끝나요.',
  off: '시계를 숨겨요. 걸린 시간은 기록에 남아요.',
};
export const NUMBERS_WORDS: Record<AptPrefs['numbers'], string> = { new: '숫자 바꿔서', book: '책 그대로' };
export const NUMBERS_HINT: Record<AptPrefs['numbers'], string> = {
  new: '전에 푼 계산·자료해석·수열 문제는 숫자와 정답이 바뀌어 나와요. 푸는 방법은 같아요.',
  book: '전에 푼 문제도 책에 있는 숫자 그대로 나와요.',
};
export const STATUS_WORDS = { all: '전체', new: '안 푼 문제', wrong: '틀린 문제' } as const;
export type Status = keyof typeof STATUS_WORDS;

export interface PackName {
  id: string;
  name: string;
}

/** The books that have questions of these types, in the order of the library. */
export function packsOf(types: readonly string[], lib: Pick<Library, 'packs' | 'questions' | 'byType'>): PackName[] {
  const ids = new Set(types.flatMap((t) => (lib.byType.get(t) ?? []).map((id) => lib.questions.get(id)!.pack)));
  return [...ids].map((id) => ({ id, name: lib.packs.find((p) => p.pack.id === id)?.pack.short ?? '맛보기' }));
}

/** How the next set is made, in words, beside the start button. `limit` = seconds of the whole set. */
export function optionWords(prefs: AptPrefs, status: Status, books: readonly string[], limit: number): string[] {
  return [
    ...(status === 'all' ? [] : [`${STATUS_WORDS[status]}만`]),
    ...(books.length > 1 ? [`책 ${books.length}권`] : books.length ? [`${books[0]}만`] : []),
    ORDER_WORDS[prefs.order],
    FEEDBACK_WORDS[prefs.feedback],
    prefs.timer === 'pace' ? '목표 시간' : prefs.timer === 'exam' ? (limit ? `제한 시간 ${koDuration(limit)}` : '제한 시간') : '시간 안 봄',
  ];
}

const WHY: Record<Suggestion['why'], string> = { weak: '요즘 자주 틀려요', new: '아직 안 풀어 본 유형이에요', rest: '오랜만이에요' };
/** Why a type is suggested. When every type was practised lately, the one that waited longest is no "long time no see". */
export const whyWords = (why: Suggestion['why'], s: Pick<TypeStat, 'at' | 'seen' | 'total'>, today: DayKey): string =>
  why !== 'rest' || diffDays(dayKey(s.at), today) >= RESTED ? WHY[why] : s.seen < s.total ? WHY_LEFT : WHY_AGAIN;
export const WHY_LEFT = '아직 풀 문제가 남아 있어요';
export const WHY_AGAIN = '다 풀었어요. 한 번 더 풀어 봐요';

export const percent = (x: number): string => `${Math.round(x * 100)}%`;

/** A few answers say little: then the plain counts instead of a percentage, and no "0 of 3". */
export function accuracyWords(s: TypeStat): string | null {
  const a = accuracy(s);
  if (a === null) return null;
  if (s.seen >= ENOUGH) return `정답률 ${percent(a)}`;
  return s.ok ? `${s.seen}문제 중 ${s.ok}문제를 한 번에 맞힘` : `${s.seen}문제 풀어 봤어요`;
}

/** What the figures count, as soon as the list below can say something else; and what the reviews have brought. */
export const FIRST_WORDS = '정답률과 시간은 처음 풀었을 때 기준이에요.';
export function fixedWords(s: TypeStat): string | null {
  if (!s.again) return null;
  const wrong = s.seen - s.ok;
  return FIRST_WORDS + (s.fixed ? ` 그때 틀린 ${wrong}문제${s.fixed < wrong ? ` 중 ${s.fixed}문제` : ''}는 다시 풀어 맞혔어요.` : '');
}

/** On a small tile: a few answers are only counted. */
export function tileWords(s: TypeStat): string[] {
  if (s.seen < ENOUGH) return [`${s.seen ? `${s.seen}/` : ''}${s.total}문제`];
  return [`${s.total}문제`, percent(accuracy(s)!)];
}

/** Average time against the real test. */
export function paceWords(sec: number, target: number): string {
  const d = Math.round(sec - target);
  if (Math.abs(d) < 5) return '목표 시간과 비슷해요';
  return `목표 시간보다 ${d > 0 ? `${koDuration(d)} 더 걸려요` : `${koDuration(-d)} 빨라요`}`;
}

/** When a question comes back. An overdue one is simply today's. */
export function backWords(due: DayKey, today: DayKey): string {
  const d = diffDays(today, due);
  return d <= 0 ? '오늘' : d === 1 ? '내일' : `${d}일 뒤`;
}

/** Right answers still needed until a question leaves 오답 복습. */
export const stepsLeft = (r: QState): number => STEPS.length - (r.box ?? 0);

export type RowState = 'new' | 'right' | 'wrong' | 'due';
export const rowState = (r: QState | undefined, today: DayKey): RowState => (!r ? 'new' : isDue(r, today) ? 'due' : r.last ? 'right' : 'wrong');

/** Under a question in the list of a type. Nothing for one that was not answered: its sub-type could give it away. */
export function rowWords(x: LibQuestion, r: QState | undefined, today: DayKey): string | null {
  if (!r) return null;
  const back = inReview(r) && r.due ? (isDue(r, today) ? '오늘 복습' : `${backWords(r.due, today)} 복습`) : null;
  return [r.last ? '맞음' : r.pick === 0 ? '모르겠어요' : '틀림', koDuration(r.sec), back, x.sub, x.twin && '숫자 바꿈'].filter(Boolean).join(' · ');
}

const LINE = 110;
/** First words of a question. Stems like "순서대로 배열한 것은?" are all alike: those go on with the text below. */
export function gist(x: Pick<LibQuestion, 'stem' | 'body' | 'shared'>): string {
  let s = richPlain(x.stem);
  if (s.length < 45) {
    const more = blockTexts(x.shared ?? x.body).map(richPlain).find((t) => t.length > 8);
    if (more) s += ` ${more}`;
  }
  return s.length > LINE ? `${s.slice(0, LINE).trimEnd()}…` : s;
}

/** Records whose questions are not on this phone. */
export const hiddenWords = (what: string, n: number): string => `문제팩을 넣으면 ${what} ${n}개가 보여요`;

/** Results of a printed mock test; null = never taken. */
export function examWords(rs: readonly ExamResult[] | undefined): string | null {
  const last = rs?.at(-1);
  if (!last) return null;
  const now = `최근 ${last.ok}/${last.n} · ${koDuration(last.sec)}`;
  return rs!.length > 1 ? `${now} · 최고 ${Math.max(...rs!.map((r) => r.ok))}/${last.n}` : now;
}

/** From a quarter of known questions on, the score of a mock test says less. */
export function knownWords(known: number, n: number): string | null {
  return known && known * 4 >= n ? `${n}문제 중 ${known}문제는 이미 풀어 봤어요. 점수가 실제 실력보다 높게 나올 수 있어요.` : null;
}

/** The unfinished set in one line. */
export function runWords(run: AptRun, answered: number): string {
  const n = run.qids.length;
  if (answered >= n) return run.prefs.feedback === 'end' ? `${n}문제에 모두 답했어요. 제출만 남았어요.` : `${n}문제를 다 풀었어요. 결과만 남았어요.`;
  // no-break spaces: the time stays on one line
  const left = run.prefs.timer === 'exam' ? ` · ${koDuration(run.limit - run.used)} 남음`.replace(/([분초]) /g, '$1\u00a0') : '';
  return `${answered ? `${n}문제 중 ${answered}문제 풀었어요` : `${n}문제 · 아직 안 풀었어요`}${left}`;
}

/** Title of a set and what it is drawn from. */
export function specOf(types: string[], v: { subs?: string[]; packs: string[]; status: Status }): SetSpec {
  return {
    types,
    ...(v.subs?.length && { subs: v.subs }),
    ...(v.packs.length && { packs: v.packs }),
    ...(v.status !== 'all' && { status: v.status }),
  };
}
