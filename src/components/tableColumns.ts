// Which cell of a table stands in which column (cells can span rows and columns), and how many columns at the left
// name the rows (pure).
import type { Cell, TableOf } from '../types/question';

const span = (c: Cell) => ({ cs: (typeof c === 'object' && c.cs) || 1, rs: (typeof c === 'object' && c.rs) || 1 });
const isHead = (c: Cell) => typeof c === 'object' && !!c.h;

/** Column number of every cell. */
function columnsOf(rows: readonly Cell[][]): number[][] {
  /** per column: rows that a cell from above still covers */
  const covered: number[] = [];
  return rows.map((row) => {
    let k = 0;
    const cols = row.map((c) => {
      while (covered[k] > 0) k++;
      const { cs, rs } = span(c);
      const at = k;
      for (; k < at + cs; k++) covered[k] = rs;
      return at;
    });
    for (let i = 0; i < covered.length; i++) covered[i] = Math.max(0, (covered[i] ?? 0) - 1);
    return cols;
  });
}

export interface Columns {
  head: number[][];
  rows: number[][];
  /** columns at the left that say what a row is about: "남성" under "성별" makes two */
  labels: number;
}

export function tableColumns({ head = [], rows: body }: Pick<TableOf<'table'>, 'head' | 'rows'>): Columns {
  const [top, rows] = [columnsOf(head), columnsOf(body)];
  let labels = 0;
  const marked = (k: number) => body.some((r, i) => r.some((_, j) => rows[i][j] === k)) && body.every((r, i) => r.every((c, j) => rows[i][j] !== k || isHead(c)));
  while (marked(labels)) labels++;
  // not marked as labels: rows in groups have them in the columns under the first cell(s) of the head
  if (!labels && body.some((r) => r.length && span(r[0]).rs > 1)) {
    const first = head[0] ?? [];
    if (first.length && span(first[0]).cs > 1) labels = span(first[0]).cs;
    else if (head.length > 1) while (first[labels] && span(first[labels]).cs === 1 && span(first[labels]).rs === head.length) labels++;
  }
  return { head: top, rows, labels: Math.max(1, labels) };
}
