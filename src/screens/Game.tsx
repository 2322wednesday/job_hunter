// One game: how it works, 연습 with its options, 실전, own results, advice.
import { useEffect, useState } from 'react';
import type { GameResult } from '../types/state';
import type { GameInfo, GameModule, Options } from '../games/types';
import { TopBar } from '../components/ui';
import { startGame } from '../games/launch';
import { gameOf, savedOptions, saveOptions } from '../games/registry';
import { Choice } from '../games/ui/Choice';
import { NoGame, NoModule } from '../games/ui/Missing';
import { recoverOpen } from '../games/ui/open';
import { Records } from '../games/ui/Records';
import { GameSign } from '../games/ui/Sign';
import { useGameModule } from '../games/ui/useGameModule';
import { useScrollTop } from '../home/useNow';
import { useStudyDay } from '../lib/platform';
import type { Route } from '../lib/router';
import { useStore } from '../state/store';

const NONE: GameResult[] = [];

export default function Game({ route }: { route: Route }) {
  const info = gameOf(route.params.gameId);
  useScrollTop();
  return (
    <>
      <TopBar back="/games" title={info?.name ?? '게임'} />
      {info ? <GamePage info={info} /> : <NoGame />}
    </>
  );
}

function GamePage({ info }: { info: GameInfo }) {
  const results = useStore((s) => s.games[info.id]) ?? NONE;
  const day = useStudyDay();
  const { module, failed } = useGameModule(info);
  useEffect(recoverOpen, []);

  return (
    <div className="gm-page">
      <div className="gm-intro">
        <GameSign id={info.id} size={60} />
        <div className="grow">
          <p className="h3">{info.line}</p>
          <p className="small muted">
            {info.group} · 실전 한 판 약 {info.minutes}분
          </p>
        </div>
      </div>
      {failed ? <NoModule /> : module ? <Start info={info} module={module} fresh={!results.length} /> : <div className="empty">불러오는 중…</div>}
      {/* not before the part above has its height: a tap on a record must not land on something else */}
      {(module || failed) && <Records info={info} results={results} day={day} />}
      {module && module.tips.length > 0 && (
        <section>
          <h2 className="section-title">요령</h2>
          <ul className="gm-tips">
            {module.tips.map((tip) => (
              <li key={tip}>{tip}</li>
            ))}
          </ul>
        </section>
      )}
      {module?.source && <p className="tiny faint">{module.source}</p>}
    </div>
  );
}

function Start({ info, module, fresh }: { info: GameInfo; module: GameModule; fresh: boolean }) {
  const [opts, setOpts] = useState<Options>(() => savedOptions(info.id, module));
  // open for somebody new; afterwards it stays as the learner leaves it during this visit
  const [guide, setGuide] = useState(fresh);
  const { Guide } = module;
  const change = (key: string, value: string) => {
    const next = { ...opts, [key]: value };
    setOpts(next);
    saveOptions(info.id, next);
  };
  return (
    <>
      <details className="gm-guide card" open={guide} onToggle={(e) => setGuide(e.currentTarget.open)}>
        <summary>하는 방법</summary>
        <div className="gm-guide-in">
          <Guide />
        </div>
      </details>
      <section className="gm-start">
        <h2 className="section-title">연습</h2>
        {module.options.map((def) => (
          <Choice key={def.key} def={def} value={opts[def.key]} onChange={(v) => change(def.key, v)} />
        ))}
        <button type="button" className="btn block" onClick={() => startGame(info.id, 'practice', opts)}>
          연습하기
        </button>
        <button type="button" className="btn ghost block" onClick={() => startGame(info.id, 'real')}>
          실전처럼 · 약 {info.minutes}분
        </button>
        <p className="small muted">실전은 끝까지 해야 결과가 나오고 기록에 남아요.</p>
      </section>
    </>
  );
}
