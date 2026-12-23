// Route → screen mapping. Screens are lazy-loaded so the first paint stays fast.
import { Component, lazy, Suspense, type ComponentType, type LazyExoticComponent, type ReactNode } from 'react';
import type { Module } from '../types/state';
import type { Route, RouteName } from '../lib/router';
import { EmptyState } from '../components/ui';

type Screen = LazyExoticComponent<ComponentType<{ route: Route }>>;

const SCREENS: Record<RouteName, Screen> = {
  today: lazy(() => import('./Today')),
  apt: lazy(() => import('./Apt')),
  aptArea: lazy(() => import('./AptArea')),
  aptType: lazy(() => import('./AptType')),
  question: lazy(() => import('./QuestionScreen')),
  run: lazy(() => import('./Run')),
  notes: lazy(() => import('./Notes')),
  games: lazy(() => import('./Games')),
  game: lazy(() => import('./Game')),
  gamePlay: lazy(() => import('./GamePlay')),
  abc: lazy(() => import('./Abc')),
  abcPlay: lazy(() => import('./AbcPlay')),
  me: lazy(() => import('./Me')),
  settings: lazy(() => import('./Settings')),
  packs: lazy(() => import('./Packs')),
  diagnostics: lazy(() => import('./Diagnostics')),
  onboarding: lazy(() => import('./Onboarding')),
  notFound: lazy(() => import('./NotFound')),
};

/** Routes rendered without the tab bar (focused flows). */
export const FULLSCREEN = new Set<RouteName>(['run', 'gamePlay', 'abcPlay', 'onboarding']);

const MODULE: Partial<Record<RouteName, Module>> = {
  apt: 'apt',
  aptArea: 'apt',
  aptType: 'apt',
  question: 'apt',
  run: 'apt',
  notes: 'apt',
  games: 'game',
  game: 'game',
  gamePlay: 'game',
  abc: 'abc',
  abcPlay: 'abc',
};
/** The module whose colour a screen wears (cheese = 인적성 and everything without a module). */
export const moduleOf = (name: RouteName): Module => MODULE[name] ?? 'apt';

/** A crash in one screen must not take the app down: the learner can go back and nothing is lost. */
class Boundary extends Component<{ children: ReactNode }, { error: Error | null }> {
  state = { error: null as Error | null };
  static getDerivedStateFromError(error: Error) {
    return { error };
  }
  render() {
    if (!this.state.error) return this.props.children;
    return (
      <div style={{ padding: 16 }}>
        <EmptyState icon="info" title="화면을 여는 중에 문제가 생겼어요">
          지금까지 푼 기록은 그대로 있어요. 앱을 다시 열어 주세요.
        </EmptyState>
        <pre className="tiny faint" style={{ whiteSpace: 'pre-wrap' }}>
          {String(this.state.error.message ?? this.state.error)}
        </pre>
        <button type="button" className="btn block" onClick={() => location.reload()}>
          다시 열기
        </button>
        <a className="btn text block" href="#/" onClick={() => this.setState({ error: null })}>
          오늘 화면으로
        </a>
      </div>
    );
  }
}

export function RouteView({ route }: { route: Route }) {
  const C = SCREENS[route.name];
  return (
    <Boundary key={route.path}>
      <Suspense fallback={<div className="empty">불러오는 중…</div>}>
        <C route={route} />
      </Suspense>
    </Boundary>
  );
}
