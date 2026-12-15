import { useLayoutEffect, useRef, useState } from 'react';
import { AnimatedNumber } from '../components/AnimatedNumber';
import {
  ArrowsClockwise,
  Rewind,
  SquaresFour,
  Rows,
  CaretRight,
  LockSimple,
  LockSimpleOpen,
  ClockCounterClockwise,
  SlidersHorizontal,
} from '@phosphor-icons/react';
import type { Player, Results as ResultMap, DrawRecord, MatchOutcome } from '../models/types';
import { fighterById } from '../data/lineup';
import { FighterArt } from '../components/Art';
import { sceneStyle, stageFor } from '../services/backdrop';
import { soundFor } from '../services/casting';
import { IllustratedCut } from '../components/IllustratedCut';
import { isPainted, cutCue } from '../services/cutIn';
import { StageArt } from '../components/StageArt';
import { playSound } from '../services/audio';
import type { Fighter } from '../models/types';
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

function FighterSpot({
  fighter,
  blue,
  interactive,
  sound,
  compact,
}: {
  fighter: Fighter;
  blue: boolean;
  interactive: boolean;
  sound: boolean;
  compact: boolean;
}) {
  const [take, setTake] = useState(0);
  const locked = useRef(0);
  if (!interactive)
    return (
      <div className="match-art">
        {isPainted(fighter.id) ? (
          <IllustratedCut id={fighter.id} format="portrait" mode="still" />
        ) : (
          <StageArt mode="still" fighter={fighter} blue={blue} small={compact} />
        )}
      </div>
    );
  return (
    <button
      className="match-art"
      aria-label={fighter.name + 'の登場をもう一度見る'}
      onClick={() => {
        const now = performance.now();
        if (now < locked.current) return;
        locked.current = now + (isPainted(fighter.id) ? 1180 : 810);
        setTake((t) => t + 1);
        playSound('reveal', sound, 1, soundFor(fighter.id), isPainted(fighter.id) ? cutCue : 0);
      }}
    >
      {isPainted(fighter.id) ? (
        <IllustratedCut
          key={take}
          id={fighter.id}
          format="portrait"
          mode={take ? 'play' : 'still'}
        />
      ) : (
        <StageArt
          key={take}
          fighter={fighter}
          blue={blue}
          mode={take ? 'arrival' : 'idle'}
          small={compact}
        />
      )}
    </button>
  );
}

type ResultView = { board: boolean; id?: string };
export function Results({
  view,
  changeView,
  players,
  results,
  round,
  busy,
  replay,
  sound = false,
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
  view: ResultView;
  changeView: (value: ResultView) => void;
  players: Player[];
  results: ResultMap;
  round: number;
  busy: boolean;
  replay?: () => void;
  sound?: boolean;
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
  const grid = useRef<HTMLElement>(null);
  const board = view.board;
  const focusedIndex = players.findIndex((p) => p.id === view.id);
  const boardRows = Math.ceil(count / 5);
  const boardCols = Math.ceil(count / boardRows);
  useLayoutEffect(() => {
    const el = grid.current;
    if (!el || !view.id) return;
    const seat = el.children[focusedIndex] as HTMLElement | undefined;
    if (!seat) return;
    el.scrollTop = seat.offsetTop - (el.clientHeight - seat.clientHeight) / 2;
    seat.focus({ preventScroll: true });
  }, [view, focusedIndex]);
  return (
    <>
      <header className="topbar" data-group={count >= 3}>
        <Back onClick={back} />
        <h1 className="nav-title">抽選結果</h1>
        {count >= 3 && (
          <button
            className="show-replay view-board"
            aria-label={board ? '個別の戦績と操作を表示' : '全員のファイターを一覧表示'}
            onClick={() => changeView({ board: !board, id: view.id })}
          >
            {board ? <Rows weight="bold" /> : <SquaresFour weight="fill" />}
            {board ? '個別' : '一覧'}
          </button>
        )}
        {replay && (
          <button
            className="show-replay"
            aria-label="直前の演出をリプレイ"
            disabled={busy}
            onClick={replay}
          >
            <Rewind weight="fill" />
            <span>リプレイ</span>
          </button>
        )}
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
        ref={grid}
        data-board={board}
        aria-label={board ? '全員のファイター一覧' : 'ファイター決定'}
        id="main-content"
        data-count={count}
        data-dense={dense}
        style={
          {
            '--rows': Math.ceil(count / 2),
            '--count': count,
            '--gridrows': Math.ceil(count / 3),
            '--board-cols': boardCols,
            '--board-rows': boardRows,
            '--board-span': boardCols * boardRows - count + 1,
          } as React.CSSProperties
        }
      >
        {players.map((p, i) => {
          const f = fighterById[results[p.id]];
          const entry = records.find((r) => r.id === recordIds[p.id]);
          if (!entry || !f) return null;
          const held = fixed.includes(p.id);
          if (board)
            return (
              <button
                key={p.id}
                className="result-card board-seat"
                data-outcome={entry.outcome ?? 'open'}
                data-held={held}
                disabled={busy}
                aria-label={p.name + '　' + f.name + 'の結果と勝敗を開く'}
                onClick={() => changeView({ board: false, id: p.id })}
              >
                <div className="board-face">
                  <FighterArt fighter={f} portrait={count > 5} />
                </div>
                <div className="board-copy">
                  <div>
                    <b>{i + 1}P</b>
                    {held && <LockSimple weight="fill" />}
                    {entry.outcome && <em>{entry.outcome === 'win' ? '勝' : '敗'}</em>}
                    <CaretRight weight="bold" />
                  </div>
                  <span>{p.name}</span>
                  <strong data-long={f.name.length > 8}>{f.name}</strong>
                </div>
              </button>
            );
          const today = recordsForDay(records, p.id, day);
          const stats = tally(recordsForDay(today, p.id, day, f.id));
          const recent = today.filter((r) => r.outcome).slice(-5);
          const previousDay = gameDay(entry.at) !== day;
          return (
            <article
              key={p.id}
              className="result-card"
              data-scene={stageFor(f.id)}
              style={sceneStyle(f.id)}
              data-paint={isPainted(f.id) ? f.id : undefined}
              tabIndex={-1}
              aria-label={p.name + '　' + f.name}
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
              </header>
              <div className="match-face" key={entry.id}>
                <FighterSpot
                  fighter={f}
                  blue={i % 2 === 1}
                  compact={count > 2}
                  sound={sound}
                  interactive={!!replay && !busy}
                />
                <div className="result-label" data-long={f.name.length > 8}>
                  <small lang="en" data-long={f.english.length > 14}>
                    {f.english}
                  </small>
                  <strong data-long={f.name.length > 8}>{f.name}</strong>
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
                  <div className="score-line" data-positive={recordPoints(entry) > 0}>
                    <span>
                      累計{' '}
                      <AnimatedNumber value={playerPoints(records, p.id)} format={formatPoints} />
                    </span>
                    {!!entry.outcome && (
                      <b
                        key={entry.outcome + recordPoints(entry)}
                        role="status"
                        aria-label={'今回 ' + formatPoints(recordPoints(entry))}
                      >
                        <span className="match-delta-label">今回 </span>
                        <AnimatedNumber value={recordPoints(entry)} format={formatPoints} />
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
                  {previousDay ? (
                    <span className="day-note">過去の記録</span>
                  ) : (
                    entry.kind === 'reroll' &&
                    !entry.outcome && (
                      <span className="day-note">勝敗をつけると今日の回数に加算</span>
                    )
                  )}
                </div>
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
        <button className="strike-button" disabled={busy || !active} onClick={again}>
          <span className="strike-face">
            <i />
            <ArrowsClockwise weight="bold" size={22} />
            <b>{!active ? '全員固定中' : fixed.length ? active + '人を再抽選' : 'もう一度抽選'}</b>
            <i />
          </span>
        </button>
      </footer>
    </>
  );
}
