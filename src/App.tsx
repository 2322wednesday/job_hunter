import { useEffect, useLayoutEffect, useState } from 'react';
import { useStore } from './state/store';
import { useLibrary } from './pack/library';
import { navigate, useRoute } from './lib/router';
import { ConfirmHost, TabBar, ToastHost } from './components/ui';
import { UpdatePrompt } from './components/UpdatePrompt';
import { FULLSCREEN, moduleOf, RouteView } from './screens/registry';
import { recoverOpen } from './games/ui/open';

/** Shown for a moment at the start; offers a way out when the records cannot be read. */
function Splash() {
  const failed = useStore((s) => s.loadFailed);
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setSlow(true), 6000);
    return () => clearTimeout(t);
  }, []);
  return (
    <div className="empty" style={{ paddingTop: '36dvh' }}>
      <div className="title">Job Hunter</div>
      {(failed || slow) && (
        <>
          <p>저장된 기록을 읽지 못하고 있어요. 기록은 지워지지 않았으니 앱을 다시 열어 주세요.</p>
          <button type="button" className="btn small" onClick={() => location.reload()}>
            다시 열기
          </button>
          <a className="btn text" href="#/diagnostics">
            진단 보기
          </a>
        </>
      )}
    </div>
  );
}

export default function App() {
  const hydrated = useStore((s) => s.hydrated);
  const theme = useStore((s) => s.settings.theme);
  const textSize = useStore((s) => s.settings.textSize);
  const onboarded = useStore((s) => s.settings.onboarded);
  const route = useRoute();
  // First run (or after 초기화): every route except onboarding/diagnostics goes to the onboarding flow.
  const needsOnboarding = hydrated && !onboarded && route.name !== 'onboarding' && route.name !== 'diagnostics';

  useEffect(() => {
    void useStore.getState().hydrate();
    void useLibrary.getState().load();
  }, []);

  // a game that was cut off when iOS closed the app
  useEffect(() => {
    if (hydrated) recoverOpen();
  }, [hydrated]);

  useEffect(() => {
    if (needsOnboarding) navigate('/onboarding', { replace: true });
  }, [needsOnboarding]);

  useLayoutEffect(() => {
    const root = document.documentElement;
    if (theme === 'system') root.removeAttribute('data-theme');
    else root.dataset.theme = theme;
    root.dataset.text = textSize;
    // the status bar of a Home Screen app takes this colour
    for (const m of document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]')) {
      const dark = theme === 'dark' || (theme === 'system' && m.media.includes('dark'));
      m.content = dark ? '#17120D' : '#FFFBF3';
    }
  }, [theme, textSize]);

  // 진단 also has to open when the records cannot be read
  if (needsOnboarding || (!hydrated && route.name !== 'diagnostics')) return <Splash />;

  const full = FULLSCREEN.has(route.name);
  return (
    <>
      <main className={`app ${full ? 'fullscreen' : ''}`} data-m={moduleOf(route.name)}>
        <RouteView route={route} />
      </main>
      {!full && hydrated && <TabBar route={route} />}
      <ToastHost />
      <ConfirmHost />
      <UpdatePrompt show={route.name === 'today'} />
    </>
  );
}
