import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ChartOf } from '../types/question';
import { Chart } from './Chart';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const points = (v: string[][]): ChartOf => ({ k: 'chart', kind: 'points', x: ['가', '나', '다'], series: v.map((x, i) => ({ name: ['키', '몸무게'][i], v: x })) });

describe('a drawn chart', () => {
  let host: HTMLDivElement;
  let root: Root;
  beforeEach(() => {
    vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(320);
    host = document.body.appendChild(document.createElement('div'));
    root = createRoot(host);
  });
  afterEach(() => {
    act(() => root.unmount());
    host.remove();
    vi.restoreAllMocks();
  });
  const show = (b: ChartOf) => act(() => root.render(<Chart b={b} />));

  it('keeps the values when it cannot be drawn, and draws the next one again', () => {
    const quiet = vi.spyOn(console, 'error').mockImplementation(() => {});
    show(points([['160', '170', '180']])); // the second row is missing
    expect(quiet).toHaveBeenCalled();
    expect(host.querySelector('svg')).toBeNull();
    expect(host.textContent).toContain('키 가 160 · 나 170 · 다 180');
    show(points([['160', '170', '180'], ['50', '60', '70']]));
    expect(host.querySelectorAll('.ch-dot')).toHaveLength(3);
  });

  it('draws points that all lie on one line or on one spot', () => {
    for (const v of [
      [['50', '50', '50'], ['1', '2', '3']],
      [['1', '2', '3'], ['0', '0', '0']],
      [['7', '7', '7'], ['7', '7', '7']],
    ]) {
      show(points(v));
      expect(host.querySelectorAll('.ch-dot')).toHaveLength(3);
      expect(host.innerHTML).not.toContain('NaN');
    }
  });
});
