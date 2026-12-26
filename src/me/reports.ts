// Reported questions as text, for whoever maintains the packs (pure). Ids say which question; no question text.
import type { QuestionReport } from '../types/state';
import type { Library } from '../pack/library';
import { dayKey } from '../lib/dates';

type Lib = Pick<Library, 'questions' | 'packs'>;

/** "수리 실전 1회 07번", or undefined when the pack is not installed */
export function placeOf(qid: string, lib: Lib): string | undefined {
  const q = lib.questions.get(qid);
  // the sample is no installed pack; its section says what it is
  const book = q && lib.packs.find((p) => p.pack.id === q.pack)?.pack.short;
  return q && `${book ? `${book} · ` : ''}${q.src.section} ${q.src.no}번`;
}

export function reportsText(reports: readonly QuestionReport[], lib: Lib): string {
  const rows = reports.map((r, i) => {
    const q = lib.questions.get(r.qid);
    const have = q && lib.packs.find((p) => p.pack.id === q.pack);
    const pack = have?.pack;
    // a pack that came after the report may have repaired it already
    const where = [r.qid, r.twin && `숫자 바꿈 ${r.twin}`, placeOf(r.qid, lib), q?.src.page && `${q.src.page}쪽`, pack && `v${pack.version}${have.installedAt > r.at ? ' (신고 뒤에 받음)' : ''}`].filter(Boolean).join(' · ');
    return `${i + 1}. ${where}\n${r.text.trim()} (${dayKey(r.at)})`;
  });
  return [`Job Hunter 문제 신고 ${reports.length}건`, ...rows].join('\n\n');
}
