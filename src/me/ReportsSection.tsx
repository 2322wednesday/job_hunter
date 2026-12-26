// 신고한 문제: copy them all as text, or drop single ones.
import { useState } from 'react';
import { Icon } from '../components/Icon';
import { confirmSheet, toast } from '../components/ui';
import { link } from '../lib/router';
import { useLibrary } from '../pack/library';
import { persistNow, useStore } from '../state/store';
import { Block, Group } from './controls';
import { copyNow } from './copy';
import { placeOf, reportsText } from './reports';

const SHORT = 5;

export function ReportsSection() {
  const reports = useStore((s) => s.reports);
  const lib = useLibrary();
  const [all, setAll] = useState(false);
  if (!reports.length) {
    return (
      <Group title="신고한 문제">
        <Block desc="문제에서 잘못된 곳을 신고하면 여기 모여요. 한꺼번에 복사해서 문제팩을 만든 사람에게 보낼 수 있어요." />
      </Group>
    );
  }
  const newest = [...reports].reverse();
  const remove = async (qid: string, at: number) => {
    if (!(await confirmSheet({ title: '이 신고를 지울까요?', body: '문제와 푼 기록은 그대로 남아요.', ok: '지우기', tone: 'bad' }))) return;
    useStore.getState().removeReport(qid, at);
    void persistNow();
  };
  const removeAll = async () => {
    if (!(await confirmSheet({ title: `신고 ${reports.length}건을 모두 지울까요?`, body: '이미 보냈다면 지워도 돼요. 문제와 푼 기록은 그대로 남아요.', ok: '모두 지우기', tone: 'bad' }))) return;
    for (const r of reports) useStore.getState().removeReport(r.qid, r.at);
    void persistNow();
  };
  return (
    <Group title={`신고한 문제 ${reports.length}건`}>
      {newest.slice(0, all ? undefined : SHORT).map((r) => (
        <div key={`${r.qid}-${r.at}`} className="me-report">
          <a className="grow" href={`${link('/q', r.qid)}?n=${r.twin ?? 0}`}>
            <span className="me-t">{r.text}</span>
            <span className="me-d">
              {placeOf(r.qid, lib) ?? `${r.qid} · 문제팩 없음`}
              {r.twin && ' · 숫자 바꿈'}
            </span>
          </a>
          <button type="button" className="icon-btn" aria-label={`신고 지우기: ${r.text}`} onClick={() => void remove(r.qid, r.at)}>
            <Icon name="trash" />
          </button>
        </div>
      ))}
      {!all && reports.length > SHORT && (
        <button type="button" className="btn text block" onClick={() => setAll(true)}>
          {reports.length - SHORT}건 더 보기
        </button>
      )}
      <Block desc="문제 번호와 신고 내용만 복사돼요. 메시지나 메일에 붙여 넣어 문제팩을 만든 사람에게 보내 주세요.">
        <button
          type="button"
          className="btn ghost block"
          onClick={() => void copyNow(reportsText(reports, lib)).then((ok) => toast(ok ? `신고 ${reports.length}건을 복사했어요. 메시지에 붙여 넣어 보내 주세요.` : '복사하지 못했어요. 한 번 더 눌러 주세요.'))}
        >
          <Icon name="copy" /> 모두 복사하기
        </button>
        <button type="button" className="btn text" onClick={() => void removeAll()}>
          보낸 신고 모두 지우기
        </button>
      </Block>
    </Group>
  );
}
