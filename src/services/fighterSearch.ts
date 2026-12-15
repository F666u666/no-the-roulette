import { fighters } from '../data/fighters';

const fold = (text: string) =>
  text
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[ぁ-ゖ]/g, (c) => String.fromCodePoint(c.charCodeAt(0) + 0x60))
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[\s・.\-＆&/]/g, '');
const index = fighters.map((f) => ({ fighter: f, jp: fold(f.name), en: fold(f.english) }));

export function fighterSearch(query: string, selected?: string[]) {
  const q = fold(query);
  const keep = selected && new Set(selected);
  return index
    .filter(
      ({ fighter, jp, en }) =>
        (!keep || keep.has(fighter.id)) && (jp.includes(q) || en.includes(q)),
    )
    .map(({ fighter }) => fighter);
}
