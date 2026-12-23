// Tiny synthesized sounds (no audio files).
import { useStore } from '../state/store';

let ctx: AudioContext | null = null;

function ac(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return null;
  ctx ??= new Ctor();
  if (ctx.state !== 'running') void ctx.resume().catch(() => undefined);
  return ctx;
}

/** Call from a tap once (start buttons): iOS only lets sound start from a gesture. */
export function unlockAudio() {
  const c = ac();
  if (!c) return;
  const s = c.createBufferSource();
  s.buffer = c.createBuffer(1, 1, 22050);
  s.connect(c.destination);
  s.start(0);
}

function tone(freq: number, start: number, dur: number, type: OscillatorType = 'sine', gain = 0.18) {
  const c = ac();
  if (!c) return;
  const t0 = c.currentTime + start;
  const o = c.createOscillator();
  const g = c.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t0);
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(gain, t0 + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  o.connect(g).connect(c.destination);
  o.start(t0);
  o.stop(t0 + dur + 0.02);
}

const on = () => useStore.getState().settings.sound;

export const sfx = {
  correct() {
    if (!on()) return;
    tone(880, 0, 0.12);
    tone(1318.5, 0.09, 0.22);
  },
  wrong() {
    if (!on()) return;
    tone(220, 0, 0.18, 'triangle', 0.2);
    tone(185, 0.12, 0.26, 'triangle', 0.2);
  },
  complete() {
    if (on()) [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => tone(f, i * 0.1, 0.3, 'sine', 0.16));
  },
  tap() {
    if (on()) tone(660, 0, 0.05, 'sine', 0.08);
  },
  /** a crunchy bite: the hamster eats */
  bite() {
    if (!on()) return;
    tone(320, 0, 0.05, 'square', 0.05);
    tone(260, 0.07, 0.05, 'square', 0.05);
  },
};
