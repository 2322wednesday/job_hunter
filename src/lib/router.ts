// Minimal hash router (GitHub Pages friendly): "#/apt/gsat-calc", "#/games/nback/play?mode=real", …
import { useSyncExternalStore } from 'react';

export type RouteName =
  | 'today'
  | 'apt'
  | 'aptType'
  | 'aptArea'
  | 'question'
  | 'run'
  | 'notes'
  | 'games'
  | 'game'
  | 'gamePlay'
  | 'abc'
  | 'abcPlay'
  | 'me'
  | 'settings'
  | 'packs'
  | 'diagnostics'
  | 'onboarding'
  | 'notFound';

export interface Route {
  name: RouteName;
  params: Record<string, string>;
  path: string;
}

const TABLE: [RegExp, RouteName, string[]][] = [
  [/^\/$/, 'today', []],
  [/^\/apt$/, 'apt', []],
  [/^\/apt\/area\/([^/]+)$/, 'aptArea', ['areaId']],
  [/^\/apt\/([^/]+)$/, 'aptType', ['typeId']],
  [/^\/q\/([^/]+)$/, 'question', ['qid']],
  [/^\/run$/, 'run', []],
  [/^\/notes$/, 'notes', []],
  [/^\/games$/, 'games', []],
  [/^\/games\/([^/]+)$/, 'game', ['gameId']],
  [/^\/games\/([^/]+)\/play$/, 'gamePlay', ['gameId']],
  [/^\/abc$/, 'abc', []],
  [/^\/abc\/play$/, 'abcPlay', []],
  [/^\/me$/, 'me', []],
  [/^\/settings$/, 'settings', []],
  [/^\/packs$/, 'packs', []],
  [/^\/diagnostics$/, 'diagnostics', []],
  [/^\/onboarding$/, 'onboarding', []],
];

export function parseHash(hash: string): Route {
  const path = (hash.replace(/^#/, '') || '/').split('?')[0];
  for (const [re, name, keys] of TABLE) {
    const m = re.exec(path);
    if (m) return { name, params: Object.fromEntries(keys.map((k, i) => [k, decodeURIComponent(m[i + 1])])), path };
  }
  return { name: 'notFound', params: {}, path };
}

/** Query parameters after "?" in the hash. */
export const hashQuery = (): URLSearchParams => new URLSearchParams(location.hash.split('?')[1] ?? '');

function subscribe(cb: () => void) {
  window.addEventListener('hashchange', cb);
  return () => window.removeEventListener('hashchange', cb);
}

let cachedHash = '';
let cachedRoute: Route = parseHash('');
function getSnapshot(): Route {
  if (location.hash !== cachedHash) {
    cachedHash = location.hash;
    cachedRoute = parseHash(cachedHash);
  }
  return cachedRoute;
}

export const useRoute = (): Route => useSyncExternalStore(subscribe, getSnapshot, getSnapshot);

/** link('/q', id) → "#/q/<encoded id>" */
export function link(first: string, ...rest: string[]): string {
  return '#' + [first, ...rest.map(encodeURIComponent)].join('/');
}

// In-app history, so "back" never leaves the app (a home-screen app has no browser back button).
const stack: string[] = typeof location !== 'undefined' ? [location.hash || '#/'] : [];

export function navigate(to: string, opts: { replace?: boolean } = {}) {
  const hash = to.startsWith('#') ? to : '#' + to;
  if (opts.replace) {
    history.replaceState(history.state, '', hash);
    if (stack.length) stack[stack.length - 1] = hash;
    window.dispatchEvent(new HashChangeEvent('hashchange'));
  } else {
    location.hash = hash;
  }
}

if (typeof window !== 'undefined') {
  window.addEventListener('hashchange', () => {
    const h = location.hash || '#/';
    if (stack.length > 1 && stack[stack.length - 2] === h) stack.pop();
    else if (stack[stack.length - 1] !== h) stack.push(h);
  });
}

/** Back inside the app when there is in-app history, otherwise to a fallback route. */
export function goBack(fallback = '/') {
  if (stack.length > 1) history.back();
  else navigate(fallback, { replace: true });
}
