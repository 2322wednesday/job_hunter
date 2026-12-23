// #/games/:id/play?mode=…: loads the game and hands it to the shell.
import { useEffect } from 'react';
import { hashQuery, type Route } from '../lib/router';
import { GameShell } from '../games/Shell';
import { fillOptions, gameOf, savedOptions } from '../games/registry';
import type { GameInfo } from '../games/types';
import { NoGame, NoModule } from '../games/ui/Missing';
import { recoverOpen } from '../games/ui/open';
import { useGameModule } from '../games/ui/useGameModule';

export default function GamePlay({ route }: { route: Route }) {
  const info = gameOf(route.params.gameId);
  // another mode or other options in the address = another play
  return info ? <Loaded key={location.hash} info={info} /> : <NoGame />;
}

function Loaded({ info }: { info: GameInfo }) {
  const { module, failed } = useGameModule(info);
  useEffect(recoverOpen, []);
  if (failed) return <NoModule back={info.id} />;
  if (!module) return <div className="empty">불러오는 중…</div>;
  const query = hashQuery();
  const mode = query.get('mode') === 'real' ? 'real' : 'practice';
  const opts = fillOptions(module.options, { ...savedOptions(info.id, module), ...Object.fromEntries(query) });
  return <GameShell info={info} module={module} mode={mode} opts={opts} />;
}
