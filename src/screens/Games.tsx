// 역검: the nine games in the three groups of the test, and one of them suggested.
import { useEffect } from 'react';
import type { GameResult } from '../types/state';
import type { GameInfo } from '../games/types';
import { useScrollBack } from '../apt/hub/visit';
import { Icon } from '../components/Icon';
import { formatScore, GAMES, leastRecentGame } from '../games/registry';
import { recoverOpen } from '../games/ui/open';
import { GameSign } from '../games/ui/Sign';
import { ago, rested, shownResult } from '../games/ui/words';
import { useStudyDay } from '../lib/platform';
import { link, type Route } from '../lib/router';
import { useStore } from '../state/store';

const GROUPS = ['기억', '인지', '분석'] as const;

export default function Games({ route }: { route: Route }) {
  const games = useStore((s) => s.games);
  const day = useStudyDay();
  useEffect(recoverOpen, []);
  useScrollBack(route.path, true);
  const next = leastRecentGame(games);

  return (
    <div className="gm-page">
      <h1 className="title">역량검사 게임</h1>
      <a className="card tap gm-next" href={link('/games', next.id)}>
        <GameSign id={next.id} size={60} />
        <span className="grow">
          <span className="small gm-next-ask">이 게임 어때요?</span>
          <span className="h2">{next.name}</span>
          <span className="small muted">{rested(games[next.id]?.at(-1)?.at, day)}</span>
        </span>
        <span className="gm-next-go">
          <Icon name="chev" size={24} />
        </span>
      </a>
      {GROUPS.map((group) => (
        <section key={group}>
          <h2 className="section-title">{group}</h2>
          <div className="list">
            {GAMES.filter((g) => g.group === group).map((g) => (
              <Row key={g.id} info={g} last={shownResult(games[g.id])} day={day} />
            ))}
          </div>
        </section>
      ))}
      <div className="gm-note small muted">
        <p>진짜 역량검사는 PC로 봐요. 성향 파악, 게임, 영상 면접까지 80분쯤 걸려요.</p>
        <p>규칙은 공개된 안내를 따랐고, 그림과 문제는 이 앱에서 새로 만들었어요.</p>
      </div>
    </div>
  );
}

function Row({ info, last, day }: { info: GameInfo; last?: GameResult; day: string }) {
  return (
    <a className="li gm-row" href={link('/games', info.id)}>
      <GameSign id={info.id} />
      <span className="grow">
        <span className="h3">{info.name}</span>
        <span className="small muted">{info.line}</span>
        {last && (
          <span className="small gm-last">
            <b className="num">
              {last.mode === 'real' ? '실전' : '연습'} {formatScore(info, last.score)}
            </b>{' '}
            · {ago(last.at, day)}
          </span>
        )}
      </span>
      <Icon name="chev" size={20} />
    </a>
  );
}
