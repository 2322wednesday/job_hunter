// Platform probes and hooks shared by the screens.
import { useEffect, useState } from 'react';
import type { DayKey } from '../types/state';
import { dayKey, nextRollover } from './dates';

/** Running as a Home Screen web app. */
export function isStandalone(): boolean {
  if (typeof window === 'undefined') return false;
  const nav = navigator as Navigator & { standalone?: boolean };
  return nav.standalone === true || (typeof window.matchMedia === 'function' && window.matchMedia('(display-mode: standalone)').matches);
}

/** iPhone / iPod / iPad (iPadOS reports a Mac user agent with touch). */
export function isIos(ua: string = typeof navigator === 'undefined' ? '' : navigator.userAgent): boolean {
  return /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && typeof navigator !== 'undefined' && navigator.maxTouchPoints > 1);
}

export const appVersion = (): string => (import.meta.env.VITE_APP_VERSION as string | undefined)?.trim() || '0.1.0';

/** The current study day; follows the 04:00 rollover and the app coming back to the front. */
export function useStudyDay(): DayKey {
  const [day, setDay] = useState(() => dayKey());
  useEffect(() => {
    const refresh = () => {
      if (document.visibilityState === 'visible') setDay(dayKey());
    };
    document.addEventListener('visibilitychange', refresh);
    const timer = window.setTimeout(refresh, Math.max(1000, nextRollover() - Date.now() + 1000));
    return () => {
      document.removeEventListener('visibilitychange', refresh);
      window.clearTimeout(timer);
    };
  }, [day]);
  return day;
}

export function formatBytes(n: number): string {
  if (!Number.isFinite(n) || n < 0) return '—';
  if (n < 1024 ** 2) return `${Math.max(1, Math.round(n / 1024))} KB`;
  if (n < 1024 ** 3) return `${(n / 1024 ** 2).toFixed(1)} MB`;
  return `${(n / 1024 ** 3).toFixed(1)} GB`;
}

/** 75 → "1:15" */
export const clock = (sec: number): string => {
  const s = Math.max(0, Math.round(sec));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};

/** 75 → "1분 15초" */
export const koDuration = (sec: number): string => {
  const s = Math.max(0, Math.round(sec));
  const m = Math.floor(s / 60);
  if (!m) return `${s}초`;
  return s % 60 ? `${m}분 ${s % 60}초` : `${m}분`;
};

export const prefersReducedMotion = (): boolean =>
  typeof window !== 'undefined' && typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
