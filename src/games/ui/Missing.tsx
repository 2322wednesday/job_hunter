// When a game cannot be shown: what happened and a way on.
import type { GameId } from '../types';
import { EmptyState } from '../../components/ui';
import { link } from '../../lib/router';

export function NoGame() {
  return (
    <EmptyState icon="search" title="없는 게임이에요">
      <a className="btn small gm-missing" href="#/games">
        게임 목록으로
      </a>
    </EmptyState>
  );
}

/** Trying again without a reload does not help: browsers remember a module that failed. */
export function NoModule({ back }: { back?: GameId }) {
  return (
    <EmptyState icon="alert" title="게임을 불러오지 못했어요">
      <p>인터넷이 끊겼거나 앱이 새로 바뀌었을 수 있어요. 기록은 그대로 있어요.</p>
      <button type="button" className="btn small gm-missing" onClick={() => location.reload()}>
        다시 불러오기
      </button>
      <br />
      <a className="btn text small" href={back ? link('/games', back) : '#/games'}>
        {back ? '돌아가기' : '게임 목록으로'}
      </a>
    </EmptyState>
  );
}
