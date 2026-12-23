// How to put the app on the home screen of an iPhone, and why: records and packs live where the app was opened.
import { useState, type ReactNode } from 'react';
import { Icon } from '../components/Icon';
import { toast } from '../components/ui';
import { isIos, isStandalone } from '../lib/platform';
import { copyNow } from '../me/copy';
import { iosBrowser, shareInPageMenu, shareIsHidden, shareIsOnTop } from './install';

/** iPhone or iPad, and not opened from the home screen */
export const needsInstall = (): boolean => isIos() && !isStandalone();

function Key({ children }: { children: ReactNode }) {
  return <b className="hm-key">{children}</b>;
}

/** The steps for the browser at hand. */
export function InstallSteps() {
  const [ua] = useState(() => navigator.userAgent);
  const browser = iosBrowser(ua);
  if (browser === 'inapp') {
    return (
      <div className="stack">
        <p>지금 창에서는 홈 화면에 추가할 수 없어요. 주소를 복사해 Safari에서 열어 주세요.</p>
        <button
          type="button"
          className="btn ghost small"
          onClick={() => void copyNow(location.origin + location.pathname).then((ok) => toast(ok ? '주소를 복사했어요' : '복사하지 못했어요. 메뉴에서 Safari로 열어 주세요.'))}
        >
          <Icon name="copy" /> 주소 복사
        </button>
      </div>
    );
  }
  const share = (
    <Key>
      <Icon name="share" size={17} /> 공유
    </Key>
  );
  return (
    <ol className="hm-steps">
      {browser === 'other' || shareIsOnTop(ua) ? (
        <li>주소창 옆의 {share} 버튼을 눌러요.</li>
      ) : shareInPageMenu(ua) ? (
        <li>
          주소창 왼쪽의 <Key>≡</Key> 버튼을 누르고 {share}를 골라요. 공유 버튼이 바로 보이면 그걸 눌러요.
        </li>
      ) : shareIsHidden(ua) ? (
        <li>
          화면 아래 <Key>⋯</Key> 버튼을 누르고 {share}를 골라요. 공유 버튼이 바로 보이면 그걸 눌러요.
        </li>
      ) : (
        <li>화면 아래 가운데의 {share} 버튼을 눌러요.</li>
      )}
      <li>
        <Key>홈 화면에 추가</Key>를 골라요. 안 보이면 목록을 끝까지 내리거나 <Key>더 보기</Key>를 눌러요.
      </li>
      <li>
        <Key>추가</Key>를 눌러요. <Key>웹 앱으로 열기</Key>가 보이면 켜 둬요.
      </li>
      <li>
        홈 화면에 생긴 <Key>Job Hunter</Key> 아이콘으로 열어요.
      </li>
    </ol>
  );
}

/** How to put the app on the home screen; nothing when it already is there, or not on iOS. */
export function InstallHint({ why }: { why?: string }) {
  const [show] = useState(needsInstall);
  const [open, setOpen] = useState(false);
  if (!show) return null;
  return (
    <section className="card hm-install" aria-label="홈 화면에 추가">
      <div className="h3">홈 화면에 추가해 주세요</div>
      <p className="small muted">{why ?? '기록과 문제팩은 앱을 연 곳에만 저장돼요. 홈 화면 앱으로 열면 화면도 넓고 오래 보관돼요.'}</p>
      {open && <InstallSteps />}
      <button type="button" className="btn ghost small" aria-expanded={open} onClick={() => setOpen(!open)}>
        {open ? '접기' : '추가하는 방법 보기'}
      </button>
    </section>
  );
}
