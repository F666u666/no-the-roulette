import { useState } from 'react';
import { portraitFor } from '../data/portraits';
import { FighterArt } from '../components/Art';
import { AnimatedNumber } from '../components/AnimatedNumber';
import { CaretRight, Trophy } from '@phosphor-icons/react';
import type { DrawRecord, Player } from '../models/types';
import { Back } from '../components/Primitives';
import { recordsForDay, tally, playerPoints, formatPoints } from '../services/drawHistory';

export function HistoryHome({
  players,
  records,
  day,
  back,
  open,
}: {
  players: Player[];
  records: DrawRecord[];
  day: string;
  back: () => void;
  open: (id: string) => void;
}) {
  const [ranking, rank] = useState(false);
  const rows = players.map((p, i) => ({
    p,
    i,
    today: tally(recordsForDay(records, p.id, day)),
    points: playerPoints(records, p.id),
  }));
  if (ranking) rows.sort((a, b) => b.points - a.points);
  return (
    <>
      <header className="log-head">
        <Back onClick={back} />
        <h1>
          <span lang="en">MATCH LOG</span> 対戦履歴
        </h1>
        <time dateTime={day}>{day.slice(5).replace('-', '/')} 18時〜</time>
        <div role="group" aria-label="メンバーの表示順">
          <button aria-pressed={!ranking} onClick={() => rank(false)}>
            登録順
          </button>
          <button aria-pressed={ranking} onClick={() => rank(true)}>
            <Trophy weight="fill" />
            累計pt順
          </button>
        </div>
      </header>
      <main
        className="score-list"
        id="main-content"
        key={String(ranking)}
        style={{ '--lines': Math.max(5, Math.ceil(rows.length / 2)) } as React.CSSProperties}
      >
        {rows.map(({ p, i, today, points }, index) => {
          const pick = portraitFor(p, i);
          const position = rows.findIndex((r) => r.points === points) + 1;
          return (
            <button
              className="player-score"
              key={p.id}
              onClick={() => open(p.id)}
              data-top={ranking && points > 0 && position === 1}
              style={{ '--row-index': index % 5 } as React.CSSProperties}
            >
              <div className="score-avatar">
                {pick && <FighterArt fighter={pick} portrait />}
                {ranking && <b>{position}位</b>}
              </div>
              <div className="log-owner">
                <strong>{p.name}</strong>
                <span>
                  今日 <AnimatedNumber value={today.draws} />回
                </span>
              </div>
              <span className="log-wl">
                <b>
                  <AnimatedNumber value={today.wins} />
                </b>
                勝{' '}
                <b>
                  <AnimatedNumber value={today.losses} />
                </b>
                敗
              </span>
              <div className="log-career" data-sign={Math.sign(points)}>
                <small>累計</small>
                <b>
                  <AnimatedNumber value={points} format={formatPoints} />
                </b>
              </div>
              <CaretRight />
            </button>
          );
        })}
        {!players.length && <p>設定からメンバーを追加してください</p>}
      </main>
    </>
  );
}
