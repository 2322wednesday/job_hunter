// Small libraries for unit tests. Invented questions only.
import type { Pack, Question } from '../types/question';
import { buildLibrary, useLibrary, type Library } from '../pack/library';

export interface FakeQuestion extends Partial<Question> {
  id: string;
}

/** Types "calc" and "data" (GSAT 수리, 90 s) and "read" (SKCT 언어이해, 45 s). Answer = 2 unless given. */
export function fakePack(questions: FakeQuestion[], id = 'tt'): Pack {
  return {
    format: 'jobhunter.pack.v1',
    id,
    version: 1,
    title: '시험용 문제집',
    short: '시험용',
    areas: [
      { id: 'su', exam: 'GSAT', name: '수리', sec: 90, format: '20문항 · 30분', types: [{ id: 'calc', name: '응용계산', subs: ['농도', '확률'] }, { id: 'data', name: '자료해석' }] },
      { id: 'lang', exam: 'SKCT', name: '언어이해', sec: 45, types: [{ id: 'read', name: '주제 파악' }] },
    ],
    groups: { g1: [{ k: 'p', t: '다음 표를 보고 물음에 답하시오.' }] },
    questions: questions.map((q) => ({
      type: 'calc',
      src: { section: '연습 1회', no: q.id.split('-').at(-1)! },
      stem: `${q.id} 문제입니다. 알맞은 것을 고르시오.`,
      choices: ['1', '2', '3', '4', '5'].map((t) => ({ t })),
      answer: 2,
      sol: [{ k: 'p' as const, t: '풀이입니다.' }],
      ...q,
    })),
    assets: {},
  };
}

export const fakeLib = (questions: FakeQuestion[]): Library => {
  const pack = fakePack(questions);
  return buildLibrary([pack], [{ pack, bytes: 0, at: 0 } as unknown as Library['packs'][number]]);
};

/** Puts a library in place for code that reads useLibrary. */
export function useFakeLib(questions: FakeQuestion[]): Library {
  const lib = fakeLib(questions);
  useLibrary.setState({ ...lib, status: 'ready' });
  return lib;
}

export const many = (n: number, extra: Partial<Question> = {}, prefix = 'tt-a'): FakeQuestion[] =>
  Array.from({ length: n }, (_, i) => ({ id: `${prefix}-${String(i + 1).padStart(2, '0')}`, ...extra }));
