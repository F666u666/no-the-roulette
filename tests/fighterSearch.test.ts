import { expect, it } from 'vitest';
import { fighterSearch } from '../src/services/fighterSearch';
it('searches the existing roster in Japanese, kana and English without altering the pool', () => {
  expect(fighterSearch('まりお').map((f) => f.id)).toContain('01');
  expect(fighterSearch('Ｊｏｋｅｒ').map((f) => f.name)).toEqual(['ジョーカー']);
  expect(fighterSearch('ﾘﾄﾙﾏｯｸ').map((f) => f.name)).toEqual(['リトル・マック']);
  const list = ['01', '03'];
  expect(fighterSearch('joker', list)).toEqual([]);
  expect(fighterSearch('', list).map((f) => f.id)).toEqual(list);
  expect(fighterSearch('')).toHaveLength(83);
  expect(list).toEqual(['01', '03']);
});
