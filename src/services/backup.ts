import type { AppData } from '../models/types';
import { migrate } from './storage';

export function backupText(data: AppData) {
  return JSON.stringify({
    app: 'no-the-roulette',
    format: 1,
    created: new Date().toISOString(),
    data,
  });
}

export function parseBackup(text: string): AppData {
  const value = JSON.parse(text);
  if (
    value?.app !== 'no-the-roulette' ||
    value.format !== 1 ||
    !Array.isArray(value.data?.drawHistory)
  )
    throw Error('format');
  const data = migrate(value.data);
  const players = new Set(data.players.map((p) => p.id));
  if (
    data.players.some(
      (p) =>
        !p.id ||
        Object.hasOwn(Object.prototype, p.id) ||
        p.name.length > 24 ||
        (!p.candidates.length && data.editingPlayer !== p.id) ||
        new Set(p.candidates).size !== p.candidates.length,
    ) ||
    data.drawHistory.some((r) => !players.has(r.playerId)) ||
    data.selected.length !== value.data.selected.length
  )
    throw Error('invalid');
  return data;
}
export function download(url: string, name: string) {
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  document.body.append(link);
  link.click();
  link.remove();
}
