import { AnimatedNumber } from '../components/AnimatedNumber';
import {
  ArrowsClockwise,
  LockSimple,
  LockSimpleOpen,
  ClockCounterClockwise,
  SlidersHorizontal,
} from '@phosphor-icons/react';
import type { Player, Results as ResultMap, DrawRecord, MatchOutcome } from '../models/types';
import { fighterById } from '../data/fighters';
import { FighterArt } from '../components/Art';
import { Back } from '../components/Primitives';
import { OutcomeButtons } from '../components/MatchRecord';
import {
  gameDay,
  recordsForDay,
  tally,
  formatPoints,
  playerPoints,
  recordPoints,
} from '../services/drawHistory';

export function Results({
  players,
  results,
  round,
  busy,
  rerolling,
  reroll,
  again,
  back,
  excludePrevious,
  records,
  recordIds,
  day,
  changeOutcome,
  record,
  openHistory,
  fixed,
  pin,
}: {
  players: Player[];
  results: ResultMap;
  round: number;
  busy: boolean;
  rerolling: string | null;
  reroll: (id: string) => void;
  again: () => void;
  back: () => void;
  excludePrevious: boolean;
  records: DrawRecord[];
  recordIds: Record<string, string>;
  day: string;
  changeOutcome: (id: string, outcome: MatchOutcome) => void;
  record: (id: string) => void;
  openHistory: (id: string) => void;
  fixed: string[];
  pin: (id: string) => void;
}) {
  const count = players.length;
  const active = count - fixed.length;
  const dense = count > 4;
  return (
    <>
      <header className="topbar">
        <Back onClick={back} />
        <h1 className="nav-title">抽選結果</h1>
        <small>前回除外 {excludePrevious ? 'ON' : 'OFF'}</small>
        <div className="round">
          ROUND{' '}
          <b>
            <AnimatedNumber value={round} format={(x) => String(Math.round(x)).padStart(2, '0')} />
          </b>
        </div>
      </header>
      <main
        className="match-grid"
        id="main-content"
        data-count={count}
        data-dense={dense}
        style={{ '--rows': Math.min(5, Math.ceil(count / 2)) } as React.CSSProperties}
      >
        {players.map((p, i) => {
          const f = fighterById[results[p.id]];
          const entry = records.find((r) => r.id === recordIds[p.id]);
          if (!entry || !f) return null;
          const held = fixed.includes(p.id);
          const today = recordsForDay(records, p.id, day);
          const stats = tally(today.filter((r) => r.fighterId === f.id));
          const recent = today.filter((r) => r.outcome).slice(-5);
          const previousDay = gameDay(entry.at) !== day;
          return (
            <article
              key={p.id}
              className="result-card"
              data-held={held}
              data-outcome={entry.outcome ?? 'open'}
            >
              <header>
                <button
                  onClick={() => openHistory(p.id)}
                  disabled={busy}
                  aria-label={p.name + 'の履歴'}
                >
                  <b>{i + 1}P</b>
                  <strong>{p.name}</strong>
                  <ClockCounterClockwise />
                </button>
                {count > 1 && (
                  <button
                    aria-label={p.name + 'を固定'}
                    aria-pressed={held}
                    disabled={busy}
                    onClick={() => pin(p.id)}
                  >
                    {held ? <LockSimple weight="fill" /> : <LockSimpleOpen />}
                    <span>{held ? '固定中' : '固定'}</span>
                  </button>
                )}
              </header>
              <div className="match-face" key={entry.id} aria-busy={rerolling === p.id}>
                <div className="match-art">
                  <FighterArt fighter={f} />
                </div>
                <div className="result-label">
                  <small>{f.english}</small>
                  <strong>{f.name}</strong>
                  <div className="today-line">
                    今日{' '}
                    <b>
                      <AnimatedNumber value={stats.draws} />
                    </b>
                    回{' '}
                    <span>
                      <b>
                        <AnimatedNumber value={stats.wins} />
                      </b>
                      勝{' '}
                      <b>
                        <AnimatedNumber value={stats.losses} />
                      </b>
                      敗
                    </span>
                  </div>
                  <div className="score-line">
                    <span>
                      累計{' '}
                      <AnimatedNumber value={playerPoints(records, p.id)} format={formatPoints} />
                    </span>
                    {!!entry.outcome && (
                      <b key={entry.outcome + recordPoints(entry)} role="status">
                        {formatPoints(recordPoints(entry))}
                      </b>
                    )}
                  </div>
                  {recent.length > 0 && (
                    <div className="recent">
                      <span>直近</span>
                      {recent.map((r) => (
                        <i key={r.id} data-win={r.outcome === 'win'}>
                          {r.outcome === 'win' ? '勝' : '敗'}
                        </i>
                      ))}
                    </div>
                  )}
                  {previousDay && <span className="day-note">過去の記録</span>}
                </div>
                {count > 1 && (
                  <button
                    className="roll-one"
                    aria-label={p.name + 'だけ再抽選'}
                    disabled={held || busy}
                    onClick={() => reroll(p.id)}
                  >
                    <ArrowsClockwise />
                    <span>再抽選</span>
                  </button>
                )}
              </div>
              <footer>
                {held ? (
                  <button className="unpin" onClick={() => pin(p.id)} disabled={busy}>
                    <LockSimple />
                    固定を解除
                  </button>
                ) : (
                  <>
                    <OutcomeButtons record={entry} change={changeOutcome} disabled={busy} />
                    <button
                      onClick={() => record(entry.id)}
                      disabled={busy}
                      aria-label={p.name + 'の勝敗・ポイントの詳細'}
                    >
                      <SlidersHorizontal />
                      <span>詳細</span>
                    </button>
                  </>
                )}
              </footer>
            </article>
          );
        })}
      </main>
      <footer className="match-dock">
        <button className="text-button" onClick={back} disabled={busy}>
          メンバー変更
        </button>
        <button className="primary" disabled={busy || !active} onClick={again}>
          <ArrowsClockwise size={22} />
          {!active ? '全員固定中' : fixed.length ? active + '人を再抽選' : 'もう一度抽選'}
        </button>
      </footer>
    </>
  );
}
