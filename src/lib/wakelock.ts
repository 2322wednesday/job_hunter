// Keeps the screen on while packs are downloading (iOS stops the network of a locked phone) and while a question is
// being read. The browser drops the lock whenever the app is hidden, so it is asked for again on the way back.
export function keepAwake(): () => void {
  let lock: WakeLockSentinel | null = null;
  let over = false;
  const ask = async () => {
    if (over || document.visibilityState !== 'visible' || (lock && !lock.released)) return;
    try {
      const got = await navigator.wakeLock?.request('screen');
      if (over) await got?.release();
      else lock = got ?? null;
    } catch {
      /* low power mode or not supported: the screen says to keep the app open anyway */
    }
  };
  document.addEventListener('visibilitychange', ask);
  void ask();
  return () => {
    over = true;
    document.removeEventListener('visibilitychange', ask);
    lock?.release().catch(() => undefined);
  };
}
