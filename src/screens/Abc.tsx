import type { Route } from '../lib/router';
import { useStore } from '../state/store';
import { Learn } from '../abc/Learn';
import { Records } from '../abc/Records';
import { Setup } from '../abc/Setup';
import { progressLine } from '../abc/stats';

/** #/abc: practice on top (one tap for the daily minute), the table to learn from below. */
export default function Abc(_: { route: Route }) {
  const line = useStore((s) => progressLine(s.abc.letters));
  return (
    <div className="ab-page">
      <header>
        <h1 className="title">알파벳 순서</h1>
        <p className="muted small">{line}</p>
      </header>
      <Setup />
      <Learn />
      <Records />
    </div>
  );
}
