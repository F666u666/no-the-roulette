import type { DrawRecord, Player } from '../models/types';
import { gameDay, recordPoints, tally } from './drawHistory';
import { ledger } from '../data/lineup';
import { slot, tickets } from '../data/slots';

export const periods = ['対戦日', '7日間', '30日間', '累計'] as const;
export type Period = (typeof periods)[number];

export function summarize(records: DrawRecord[], player: Player, end: string, period: Period) {
  const days = period === '7日間' ? 7 : period === '30日間' ? 30 : 1;
  const start = new Date(Date.parse(end + 'T00:00:00Z') - (days - 1) * 86400000)
    .toISOString()
    .slice(0, 10);
  const entries = records.filter((r) => {
    if (r.playerId !== player.id) return false;
    if (period === '累計') return true;
    const date = gameDay(r.at);
    return date >= start && date <= end;
  });
  const title = period === '累計' ? '全対戦日' : days === 1 ? end : start + ' 〜 ' + end;
  const total = tally(entries);
  const matches = entries.filter((r) => r.outcome);
  const progression = [0];
  let best = 0,
    streak = 0,
    peak = 0;
  for (const entry of matches) {
    streak = entry.outcome === 'win' ? streak + 1 : 0;
    best = Math.max(best, streak);
    const score = progression[progression.length - 1] + recordPoints(entry);
    peak = Math.max(peak, score);
    progression.push(score);
  }
  const buckets = new Map<string, DrawRecord[]>();
  const last = new Map<string, number>();
  entries.forEach((r, i) => {
    const key = slot(r.fighterId);
    if (!buckets.has(key)) buckets.set(key, []);
    buckets.get(key)!.push(r);
    last.set(key, i);
  });
  const pool = new Set(tickets(player.candidates));
  const rows = ledger
    .filter((f) => pool.has(f.id) || buckets.has(f.id))
    .map((f) => {
      const list = buckets.get(f.id) ?? [];
      return {
        fighter: f,
        ...tally(list),
        raw: list.length,
        gap: list.length ? entries.length - 1 - last.get(f.id)! : null,
      };
    });
  const leaders = rows
    .filter((f) => f.recorded > 0)
    .sort((a, b) => b.points - a.points || b.wins - a.wins || a.fighter.order - b.fighter.order);
  const rate = total.recorded ? (100 * total.wins) / total.recorded : 0;
  return { entries, matches, progression, total, best, streak, peak, rate, title, rows, leaders };
}
export type Stats = ReturnType<typeof summarize>;
