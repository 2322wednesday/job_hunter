// Development only (scripts/app.mjs): lets a headless browser put records and packs in place. Not in the build.
import { persistNow, useStore } from './state/store';
import { useLibrary } from './pack/library';
import type { PersistedState } from './types/state';

declare global {
  interface Window {
    __jh?: { seed(patch: Partial<PersistedState>): Promise<void>; install(url: string): Promise<void>; state(): PersistedState; ready(): boolean };
  }
}

window.__jh = {
  ready: () => useStore.getState().hydrated && useLibrary.getState().status !== 'loading',
  async seed({ settings, ...patch }) {
    const s = useStore.getState();
    useStore.setState({ ...patch, settings: { ...s.settings, onboarded: true, ...settings } });
    await persistNow();
  },
  async install(url) {
    await useLibrary.getState().install(await (await fetch(url)).arrayBuffer());
  },
  state: () => useStore.getState().snapshot(),
};
