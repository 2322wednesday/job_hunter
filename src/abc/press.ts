// Answers count when the finger goes down: with two thumbs the second tap may start before the first one ends, and
// then no click arrives. The click that follows a handled touch is swallowed; a click of its own (keyboard,
// VoiceOver) still works.
import type { MouseEvent, PointerEvent } from 'react';

let handled = false;

export const press = (fn: () => void) => ({
  onPointerDown(e: PointerEvent) {
    if (e.button !== 0) return;
    handled = true;
    fn();
  },
  onPointerCancel() {
    handled = false;
  },
  onClick(e: MouseEvent) {
    const skip = handled && e.detail !== 0;
    handled = false;
    if (!skip) fn();
  },
});
