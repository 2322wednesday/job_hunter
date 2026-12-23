// #/run: the set being solved, or its result.
import { useEffect, useRef } from 'react';
import { goBack, type Route } from '../lib/router';
import { EmptyState } from '../components/ui';
import { Player } from '../apt/player/Player';
import { Result } from '../apt/player/Result';
import { useLibrary } from '../pack/library';
import { useStore } from '../state/store';
import '../styles/player.css';

export default function Run(_: { route: Route }) {
  const run = useStore((s) => s.run);
  const status = useLibrary((s) => s.status);
  const size = useLibrary((s) => s.questions.size);
  // "back" ran into a set that is closed already: the page before it was meant
  const passBy = useRef(!run?.qids.length);
  useEffect(() => {
    if (!passBy.current) return;
    passBy.current = false;
    goBack('/apt');
  }, []);
  if (!run || !run.qids.length)
    return (
      <EmptyState icon="apt" title="풀고 있는 세트가 없어요">
        <a className="btn" href="#/apt" style={{ marginTop: 12 }}>
          문제 고르기
        </a>
      </EmptyState>
    );
  if (status === 'loading' && !size) return <div className="empty">불러오는 중…</div>;
  if (status === 'error' && !size)
    return (
      <EmptyState icon="alert" title="문제를 불러오지 못했어요">
        <p>푼 문제는 그대로 있어요. 앱을 다시 열어 주세요.</p>
        <button type="button" className="btn" style={{ marginTop: 12 }} onClick={() => location.reload()}>
          다시 열기
        </button>
      </EmptyState>
    );
  return run.done ? <Result key={run.id} run={run} /> : <Player key={run.id} run={run} />;
}
