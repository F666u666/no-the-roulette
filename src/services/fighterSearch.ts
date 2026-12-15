import { fighters } from '../data/lineup';
import { aegis, slot } from '../data/slots';

const fold = (text: string) =>
  text
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[ぁ-ゖ]/g, (c) => String.fromCodePoint(c.charCodeAt(0) + 0x60))
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[\s・.\-＆&/]/g, '');
const index = fighters.map((f) => ({
  fighter: f,
  jp: fold(f.name),
  en: fold(f.english),
  alias:
    f.id === '33'
      ? [
          'ポケトレ',
          'ゼニガメ',
          'フシギソウ',
          'リザードン',
          'Squirtle',
          'Ivysaur',
          'Charizard',
        ].map(fold)
      : f.id === aegis
        ? ['ホムヒカ', 'ホムラとヒカリ', 'Aegis'].map(fold)
        : [],
}));

export function fighterSearch(query: string, selected?: string[]) {
  const q = fold(query);
  const keep = selected && new Set(selected.map(slot));
  return index
    .filter(
      ({ fighter, jp, en, alias }) =>
        (!keep || keep.has(fighter.id)) &&
        (jp.includes(q) || en.includes(q) || alias.some((s) => s.includes(q))),
    )
    .map(({ fighter }) => fighter);
}
