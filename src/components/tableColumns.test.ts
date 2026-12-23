import { describe, expect, it } from 'vitest';
import { tableColumns } from './tableColumns';

describe('tableColumns', () => {
  it('finds the column of a cell beside and below cells that span', () => {
    const t = tableColumns({
      head: [
        [{ t: '구분', cs: 2, rs: 2 }, { t: '2023년', cs: 2 }],
        ['남', '여'],
      ],
      rows: [
        [{ t: '본사', rs: 2, h: true }, { t: '사무', h: true }, '1', '2'],
        [{ t: '기술', h: true }, '3', '4'],
        [{ t: '합계', cs: 2, h: true }, '4', '6'],
      ],
    });
    expect(t.head).toEqual([[0, 2], [2, 3]]);
    expect(t.rows).toEqual([[0, 1, 2, 3], [1, 2, 3], [0, 2, 3]]);
    expect(t.labels).toBe(2);
  });

  it('takes the head when the labels of grouped rows are not marked', () => {
    const rows = [[{ t: '본사', rs: 2 }, '사무', '1'], ['기술', '3']];
    expect(tableColumns({ head: [[{ t: '구분', cs: 2 }, '2023년']], rows }).labels).toBe(2);
    expect(tableColumns({ head: [[{ t: '곳', rs: 2 }, { t: '일', rs: 2 }, { t: '수', cs: 2 }], ['남', '여']], rows: [[{ t: '본사', rs: 2 }, '사무', '1', '2'], ['기술', '3', '4']] }).labels).toBe(2);
  });

  it('one column in a plain table', () => {
    expect(tableColumns({ head: [['구분', 'A', 'B']], rows: [['1월', '3', '4']] }).labels).toBe(1);
    expect(tableColumns({ rows: [['', '']] }).labels).toBe(1);
    // two tables side by side under one head
    expect(tableColumns({ head: [[{ t: '갑', cs: 3 }, { t: '을', cs: 3 }]], rows: [['1', 'a', '2', '3', 'b', '4']] }).labels).toBe(1);
  });
});
