// Where the learner has the app open, as far as putting it on the home screen is concerned (pure).
export type IosBrowser = 'safari' | 'other' | 'inapp';

/** 'inapp' = the browser inside KakaoTalk, Naver …: it cannot add anything to the home screen. Most of them do not say
 *  who they are, but only Safari itself sends "Version/". */
export function iosBrowser(ua: string): IosBrowser {
  if (/KAKAOTALK|NAVER|Instagram|FBAN|FBAV|Line\/|DaumApps|Twitter/i.test(ua)) return 'inapp';
  if (/CriOS|EdgiOS|FxiOS|OPiOS|Whale|DuckDuckGo/i.test(ua)) return 'other';
  return /Version\//.test(ua) ? 'safari' : 'inapp';
}

/** An iPad (which calls itself a Mac) has 공유 at the top, in every browser. */
export const shareIsOnTop = (ua: string): boolean => /iPad|Macintosh/.test(ua);

/** The iOS number in the user agent is frozen since iOS 26; "Version/" is not. */
const safari = (ua: string): number => Number(/Version\/(\d+)/.exec(ua)?.[1] ?? 0);
/** Safari hides 공유 since iOS 26: behind ⋯ there, since iOS 27 in the page menu ≡ at the left of the address. */
export const shareIsHidden = (ua: string): boolean => safari(ua) >= 26;
export const shareInPageMenu = (ua: string): boolean => safari(ua) >= 27;
