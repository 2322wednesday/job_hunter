// 진단: is everything on this phone where it belongs? One look, and a text to hand to whoever helps.
import { useEffect, useState } from 'react';
import { Icon } from '../components/Icon';
import { toast, TopBar } from '../components/ui';
import { useScrollTop } from '../home/useNow';
import type { Route } from '../lib/router';
import { sfx, unlockAudio } from '../lib/sfx';
import { copyNow } from '../me/copy';
import { audioRow, collect, diagText, testPicture, type DiagRow, type DiagSection } from '../me/diagnostics';
import { useLibrary } from '../pack/library';
import { useStore } from '../state/store';

function Rows({ rows }: { rows: DiagRow[] }) {
  return (
    <dl className="me-diag">
      {rows.map((r) => (
        <div key={r.label}>
          <dt>{r.label}</dt>
          <dd className={r.ok === false ? 'me-bad' : ''}>
            {r.ok === false && <Icon name="alert" size={16} />}
            {r.value}
          </dd>
        </div>
      ))}
    </dl>
  );
}

interface Found {
  at: number;
  sections: DiagSection[];
  picture: { row: DiagRow; url?: string };
}

export default function Diagnostics(_: { route: Route }) {
  useScrollTop();
  const status = useLibrary((s) => s.status);
  const packs = useLibrary((s) => s.packs);
  const [round, setRound] = useState(0);
  const [found, setFound] = useState<Found | null>(null);
  const [sound, setSound] = useState<DiagRow | null>(null);
  const [broken, setBroken] = useState(false);
  const settled = useStore((s) => s.hydrated || s.loadFailed) && status !== 'loading';
  /** storage that never answers is what this page has to show */
  const [late, setLate] = useState(false);
  useEffect(() => {
    const id = setTimeout(() => setLate(true), 5000);
    return () => clearTimeout(id);
  }, []);
  const ready = settled || late;

  useEffect(() => {
    if (!ready) return;
    let alive = true;
    let url: string | undefined;
    void Promise.all([collect(), testPicture()]).then(([sections, { row, blob }]) => {
      if (!alive) return;
      url = blob && URL.createObjectURL(blob);
      setBroken(false);
      setFound({ at: Date.now(), sections, picture: { row, url } });
    });
    return () => {
      alive = false;
      if (url) URL.revokeObjectURL(url);
    };
  }, [ready, status, packs, round]);

  const tests: DiagRow[] = found
    ? [broken ? { ...found.picture.row, value: '그림을 읽었지만 화면에 보이지 않아요', ok: false } : found.picture.row, sound ?? { label: '소리', value: '아직 확인하지 않았어요' }]
    : [];
  const all = found ? [{ title: '직접 확인', rows: tests }, ...found.sections] : [];
  const bad = all.flatMap((s) => s.rows).filter((r) => r.ok === false).length;

  const listen = () => {
    unlockAudio();
    sfx.correct();
    void audioRow().then(setSound);
  };

  return (
    <div className="stack">
      <TopBar title="진단" back="/settings" />
      {!found ? (
        <p className="empty" role="status">
          확인하는 중이에요
        </p>
      ) : (
        <>
          <p role="status">
            <b>{bad ? `${bad}가지를 살펴봐 주세요.` : '모두 잘 있어요.'}</b> 도움이 필요하면 결과를 복사해 보내 주세요. 푼 문제, 메모, 토큰은 들어가지 않아요.
          </p>
          <button
            type="button"
            className="btn block"
            onClick={() => void copyNow(diagText(all, found.at)).then((ok) => toast(ok ? '진단 결과를 복사했어요' : '복사하지 못했어요. 한 번 더 눌러 주세요.'))}
          >
            <Icon name="copy" /> 결과 복사하기
          </button>
          <section>
            <h2 className="section-title">직접 확인</h2>
            <div className="card me-diag-card">
              {found.picture.url && <img className="me-diag-img" src={found.picture.url} alt="문제팩에서 꺼낸 그림 한 장" onError={() => setBroken(true)} />}
              <Rows rows={tests} />
              <button type="button" className="btn ghost small" onClick={listen}>
                <Icon name="play" size={18} /> 소리 내 보기
              </button>
            </div>
          </section>
          {found.sections.map((s) => (
            <section key={s.title}>
              <h2 className="section-title">{s.title}</h2>
              <div className="card me-diag-card">
                <Rows rows={s.rows} />
              </div>
            </section>
          ))}
          <button type="button" className="btn text block" onClick={() => setRound(round + 1)}>
            <Icon name="refresh" /> 다시 확인
          </button>
        </>
      )}
    </div>
  );
}
