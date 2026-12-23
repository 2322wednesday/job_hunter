// What a finger on the field means (pure): a tap puts the chosen fence or takes one away, a short diagonal stroke draws.
import { SIZE, type Fence, type Fences } from './field';

export interface Change {
  cell: number;
  /** 0 = take the fence away */
  fence: Fence;
}
/** placing and taking away cost a click each, so turning a fence costs two */
export const cost = (fences: Fences, { cell, fence }: Change): number => (fences[cell] === fence ? 0 : fences[cell] && fence ? 2 : 1);

/** in cells, from the upper left corner of the field */
export interface Point {
  x: number;
  y: number;
}

/** how far a finger moves before it is a stroke */
const STROKE = 0.28;
/** how far a finger may slip off the cell it touched, and how far the two ends of a stroke may stand out of their cell */
const SLIP = 0.4;
const OVER = 0.45;

/** the cell a point lies in; undefined beside the field */
function cellAt({ x, y }: Point): number | undefined {
  const [col, row] = [Math.floor(x), Math.floor(y)];
  return col < 0 || col >= SIZE || row < 0 || row >= SIZE ? undefined : row * SIZE + col;
}
const near = ({ x, y }: Point, cell: number, margin: number): boolean => {
  const [col, row] = [cell % SIZE, Math.floor(cell / SIZE)];
  return x >= col - margin && x <= col + 1 + margin && y >= row - margin && y <= row + 1 + margin;
};

/**
 * What lifting the finger at `to` does after it came down at `from`; undefined = nothing. A stroke belongs to the cell
 * its middle lies in: a finger that draws a whole diagonal often lands a few pixels before the corner.
 */
export function wanted(from: Point, to: Point, fences: Fences, active: 1 | 2): Change | undefined {
  const [dx, dy] = [to.x - from.x, to.y - from.y];
  const [short, long] = [Math.abs(dx), Math.abs(dy)].sort((a, b) => a - b);
  if (Math.hypot(dx, dy) > STROKE && short > 0.4 * long) {
    const cell = cellAt({ x: (from.x + to.x) / 2, y: (from.y + to.y) / 2 });
    return cell !== undefined && near(from, cell, OVER) && near(to, cell, OVER) ? { cell, fence: dx * dy < 0 ? 1 : 2 } : undefined;
  }
  const cell = cellAt(from);
  return cell !== undefined && near(to, cell, SLIP) ? { cell, fence: fences[cell] ? 0 : active } : undefined;
}
