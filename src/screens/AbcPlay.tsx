import { useCallback, useState } from 'react';
import { goBack, hashQuery, type Route } from '../lib/router';
import { cleanConfig, loadConfig } from '../abc/prefs';
import { Play } from '../abc/Play';
import { Result } from '../abc/Result';
import type { AbcBooking } from '../abc/booking';
import type { Answer } from '../abc/session';

const leave = () => goBack('/abc');

/** #/abc/play: plays what was chosen on #/abc; "?dir=mix&by=type&range=all&len=60" changes it for one session. */
export default function AbcPlay(_: { route: Route }) {
  const [cfg] = useState(() => cleanConfig(Object.fromEntries(hashQuery()), loadConfig()));
  const [round, setRound] = useState(0);
  const [result, setResult] = useState<{ answers: Answer[]; booked: AbcBooking; full: boolean } | null>(null);
  const done = useCallback((answers: Answer[], booked: AbcBooking, full: boolean) => setResult({ answers, booked, full }), []);
  const again = () => {
    setResult(null);
    setRound((r) => r + 1);
  };
  return result ? <Result cfg={cfg} {...result} onAgain={again} onClose={leave} /> : <Play key={round} cfg={cfg} onDone={done} onLeave={leave} />;
}
