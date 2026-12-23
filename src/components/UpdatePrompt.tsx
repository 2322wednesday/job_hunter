// Shows a small banner when a new version of the app is ready. Mounted once in App (the service worker
// registers on every screen), but the banner itself only appears on 오늘: never in the middle of a set, nor while
// packs come in (it opens the app anew).
import { useRegisterSW } from 'virtual:pwa-register/react';
import { usePackUi } from '../packui/store';
import { persistNow } from '../state/store';
import { toast } from './ui';

const EVERY = 30 * 60_000;

export function UpdatePrompt({ show }: { show: boolean }) {
  const {
    needRefresh: [needRefresh, setNeedRefresh],
    updateServiceWorker,
  } = useRegisterSW({
    onRegisteredSW(_url, reg) {
      if (!reg) return;
      // iOS brings a sleeping app back without loading the page, so nobody else looks for a new version
      let last = Date.now();
      const check = () => {
        if (document.hidden || !navigator.onLine || reg.installing || Date.now() - last < EVERY) return;
        last = Date.now();
        reg.update().catch(() => undefined);
      };
      document.addEventListener('visibilitychange', check);
      setInterval(check, EVERY);
    },
    onNeedRefresh() {
      // the library opens the app anew only when a worker was in charge from the start, which is not so on the page of
      // the first visit: 업데이트 would do nothing there but take the files of the old version away
      navigator.serviceWorker.addEventListener('controllerchange', () => location.reload(), { once: true });
    },
  });
  const loading = usePackUi((s) => !!s.job?.running);
  if (!needRefresh || !show || loading) return null;
  const update = async () => {
    // answers that are only in memory would be gone with the old page
    if (await persistNow()) await updateServiceWorker(true);
    else toast('아직 저장하지 못한 기록이 있어요. 휴대폰 저장 공간을 비운 뒤에 업데이트해 주세요.', 6000);
  };
  return (
    <div className="toast" role="alert" style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
      <span>새 버전이 준비됐어요</span>
      <button type="button" className="btn ok small" onClick={() => void update()}>
        업데이트
      </button>
      <button type="button" className="btn text small" style={{ color: 'inherit' }} onClick={() => setNeedRefresh(false)}>
        나중에
      </button>
    </div>
  );
}
