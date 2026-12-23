import { describe, expect, it } from 'vitest';
import { link, parseHash } from './router';

describe('router', () => {
  it('reads every kind of address', () => {
    expect(parseHash('').name).toBe('today');
    expect(parseHash('#/apt/area/gsat-su')).toMatchObject({ name: 'aptArea', params: { areaId: 'gsat-su' } });
    expect(parseHash('#/apt/gsat-calc')).toMatchObject({ name: 'aptType', params: { typeId: 'gsat-calc' } });
    expect(parseHash('#/games/nback/play?mode=real')).toMatchObject({ name: 'gamePlay', params: { gameId: 'nback' } });
    expect(parseHash('#/nope/nope').name).toBe('notFound');
    expect(parseHash(link('/q', 'a-1/2')).params.qid).toBe('a-1/2');
  });
});
