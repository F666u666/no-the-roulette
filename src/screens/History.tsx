import { PointsTrend } from '../components/PointsTrend';
import { AnimatedNumber } from '../components/AnimatedNumber';
import { Report } from '../components/Report';
import { useMemo, useState } from 'react';
import { CaretRight, ShareNetwork } from '@phosphor-icons/react';
import type { DrawRecord, Player } from '../models/types';
import { fighterById } from '../data/fighters';
import { formatPoints, playerPoints, recordPoints } from '../services/drawHistory';
import { summarize, periods, type Period } from '../services/stats';
import { FighterArt } from '../components/Art';
import { Back } from '../components/Primitives';

const clock = new Intl.DateTimeFormat('ja-JP', {
  timeZone: 'Asia/Tokyo',
  month: 'numeric',
  day: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
});
export function History({
  player,
  records,
  day,
  back,
  record,
  excludePrevious,
}: {
  player: Player;
  records: DrawRecord[];
  day: string;
  back: () => void;
  record: (id: string) => void;
  excludePrevious: boolean;
}) {
  const [chosenDay, setChosenDay] = useState('');
  const [period, choose] = useState<Period>('対戦日');
  const [view, setView] = useState('キャラ別');
  const [order, sortBy] = useState('出現数順');
  const [zero, setZero] = useState(false);
  const [share, setShare] = useState<ReturnType<typeof summarize> | null>(null);
  const [limit, setLimit] = useState(50);
  const end = chosenDay || day;
  const stats = useMemo(
    () => summarize(records, player, end, period),
    [records, player, end, period],
  );
  const { entries, rows, total, rate, streak, best, leaders } = stats;
  const raw = view === '抽選の内訳';
  const points = playerPoints(records, player.id);
  const next = player.candidates.filter((id) => !excludePrevious || id !== player.lastFighter);
  const sorted = rows
    .filter((r) => raw || zero || r.draws)
    .sort((a, b) => {
      if (raw) return b.raw - a.raw;
      if (order === 'pt順') return b.points - a.points || b.wins - a.wins;
      if (order === '勝率順' || order === '勝率の低い順') {
        if (!a.recorded || !b.recorded) return b.recorded - a.recorded;
        return (
          (order === '勝率順' ? 1 : -1) * (b.wins / b.recorded - a.wins / a.recorded) ||
          b.recorded - a.recorded
        );
      }
      return b.draws - a.draws;
    });
  return (
    <>
      <header className="topbar">
        <Back onClick={back} />
        <h1 className="nav-title">{player.name}の記録</h1>
        <button className="share-report" disabled={!total.recorded} onClick={() => setShare(stats)}>
          <ShareNetwork size={19} />
          シェア
        </button>
      </header>
      <main className="history-main session-log">
        <section className="session-summary" aria-label="期間の戦績">
          <div className="lifetime-points" data-sign={Math.sign(points)}>
            <span>
              累計ポイント<small>全対戦日</small>
            </span>
            <strong>
              <AnimatedNumber value={points} format={formatPoints} />
            </strong>
          </div>
          <div className="segments">
            {periods.map((p) => (
              <button
                key={p}
                aria-pressed={p === period}
                onClick={() => {
                  choose(p);
                  setLimit(50);
                }}
              >
                {p}
              </button>
            ))}
          </div>
          {period !== '累計' && (
            <div className="history-date">
              <label>
                {period === '対戦日' ? '対戦日' : '最終日'}
                <input
                  type="date"
                  aria-label="対戦日"
                  value={end}
                  max={day}
                  onChange={(e) => {
                    setChosenDay(e.target.value > day ? day : e.target.value);
                    setLimit(50);
                  }}
                />
              </label>
              <button
                className="text-button"
                disabled={end === day}
                onClick={() => setChosenDay('')}
              >
                今日に戻る
              </button>
            </div>
          )}
          <p className="history-note">{stats.title} 毎日18時に区切ります</p>
          <section className="scoreboard">
            <div>
              <span>勝率</span>
              <strong>
                {total.recorded ? (
                  <AnimatedNumber value={rate} format={(v) => v.toFixed(1) + '%'} />
                ) : (
                  '—'
                )}
              </strong>
            </div>
            <div>
              <span>対戦成績</span>
              <b>
                <AnimatedNumber value={total.wins} />勝 <AnimatedNumber value={total.losses} />敗
              </b>
            </div>
            <div>
              <span>獲得pt</span>
              <b>
                <AnimatedNumber value={total.points} format={formatPoints} />
              </b>
            </div>
          </section>
          <div className="history-outcome-bar" key={stats.title} aria-hidden="true">
            {!!total.recorded && (
              <div>
                <span style={{ flexGrow: total.wins }} />
                <span style={{ flexGrow: total.losses }} />
              </div>
            )}
          </div>
          <p className="history-note">
            出現 <AnimatedNumber value={total.draws} />回 /{' '}
            <AnimatedNumber value={total.recorded} />
            試合 / 最長 <AnimatedNumber value={best} />
            連勝
            {streak > 0 ? ' 現在 ' + streak + '連勝中' : ''}
          </p>
          {!!total.recorded && (
            <>
              <PointsTrend key={stats.title} stats={stats} />
              <div className="form-strip" aria-label="期間内の直近の勝敗">
                <span>直近{Math.min(30, total.recorded)}戦</span>
                {stats.matches.slice(-30).map((m) => (
                  <i
                    key={m.id}
                    aria-label={m.outcome === 'win' ? '勝' : '敗'}
                    data-win={m.outcome === 'win'}
                  />
                ))}
              </div>
              <div className="top-fighter">
                <FighterArt fighter={leaders[0].fighter} portrait />
                <div>
                  <small>獲得ptトップ</small>
                  <strong>{leaders[0].fighter.name}</strong>
                </div>
                <span>
                  <AnimatedNumber value={leaders[0].wins} />勝{' '}
                  <AnimatedNumber value={leaders[0].losses} />敗
                </span>
                <b>
                  <AnimatedNumber value={leaders[0].points} format={formatPoints} />
                </b>
              </div>
            </>
          )}
        </section>
        <section key={view} className="session-table" aria-label="成績の内訳">
          <div className="history-tabs" role="group" aria-label="記録の表示">
            {['キャラ別', '抽選の内訳', '履歴・訂正'].map((v) => (
              <button key={v} aria-pressed={view === v} onClick={() => setView(v)}>
                {v}
              </button>
            ))}
          </div>
          {view === '履歴・訂正' ? (
            <div className="history-list">
              <p className="history-note">記録をタップすると勝敗とボーナスを訂正できます</p>
              {entries
                .slice(-limit)
                .reverse()
                .map((r) => (
                  <button key={r.id} onClick={() => record(r.id)}>
                    <FighterArt fighter={fighterById[r.fighterId]} portrait />
                    <span>
                      <strong>{fighterById[r.fighterId].name}</strong>
                      <small>
                        {clock.format(r.at)} {r.kind === 'reroll' ? '再抽選' : '抽選'} / 候補
                        {r.candidates.length}体
                      </small>
                    </span>
                    <b>
                      {r.outcome === 'win' ? '勝ち' : r.outcome === 'loss' ? '負け' : '未記録'}
                      {r.outcome && <small>{formatPoints(recordPoints(r))}</small>}
                    </b>
                    <CaretRight size={15} />
                  </button>
                ))}
              {entries.length > limit && (
                <button onClick={() => setLimit((n) => n + 50)}>さらに表示</button>
              )}
            </div>
          ) : raw ? (
            <>
              <p className="history-note">
                引き直しも含む全{entries.length}回の実績です。候補変更前や同時抽選の結果も含みます。
              </p>
              <p className="odds">
                {next.length
                  ? '次の個別抽選は' +
                    next.length +
                    '体から各 ' +
                    (100 / next.length).toFixed(2) +
                    '%'
                  : '次の個別抽選は候補がありません'}
                {next.length < player.candidates.length && player.lastFighter
                  ? '（' + fighterById[player.lastFighter].name + 'を除外）'
                  : ''}
              </p>
              {sorted.map((r) => (
                <div className="frequency" key={r.fighter.id}>
                  <FighterArt fighter={r.fighter} portrait />
                  <div>
                    <strong>{r.fighter.name}</strong>
                    <small>
                      {r.gap === null ? '期間中なし' : r.gap === 0 ? '直近' : r.gap + '回前'}
                    </small>
                    <i style={{ width: (100 * r.raw) / (sorted[0].raw || 1) + '%' }} />
                  </div>
                  <b>
                    <AnimatedNumber value={r.raw} />回
                  </b>
                  <span>
                    {entries.length ? (
                      <AnimatedNumber
                        value={(r.raw * 100) / entries.length}
                        format={(v) => v.toFixed(1) + '%'}
                      />
                    ) : (
                      '—'
                    )}
                  </span>
                </div>
              ))}
            </>
          ) : (
            <>
              <p className="history-note">再抽選は勝敗を記録したときだけ出現回数に含めます</p>
              <div className="sort-row">
                <label className="history-zero">
                  <input
                    type="checkbox"
                    checked={zero}
                    onChange={(e) => setZero(e.target.checked)}
                  />
                  出ていない候補も表示
                </label>
                <select
                  aria-label="キャラの並び順"
                  value={order}
                  onChange={(e) => sortBy(e.target.value)}
                >
                  {['出現数順', 'pt順', '勝率順', '勝率の低い順'].map((option) => (
                    <option key={option}>{option}</option>
                  ))}
                </select>
              </div>
              <div className="fighter-totals-head">
                <span>キャラ</span>
                <span>{order === '勝率順' || order === '勝率の低い順' ? '勝率' : '出現'}</span>
                <span>勝ち</span>
                <span>負け</span>
                <span>pt</span>
              </div>
              {sorted.map((row) => (
                <div className="fighter-totals" key={row.fighter.id}>
                  <span>
                    <FighterArt fighter={row.fighter} portrait />
                    <strong>{row.fighter.name}</strong>
                  </span>
                  <b>
                    {order === '勝率順' || order === '勝率の低い順' ? (
                      row.recorded ? (
                        <AnimatedNumber
                          value={(100 * row.wins) / row.recorded}
                          format={(v) => Math.round(v) + '%'}
                        />
                      ) : (
                        '—'
                      )
                    ) : (
                      <AnimatedNumber value={row.draws} />
                    )}
                  </b>
                  <span>
                    <AnimatedNumber value={row.wins} />
                  </span>
                  <span>
                    <AnimatedNumber value={row.losses} />
                  </span>
                  <b>
                    <AnimatedNumber
                      value={row.points}
                      format={(v) => formatPoints(v).replace('pt', '')}
                    />
                  </b>
                </div>
              ))}
            </>
          )}
          {!entries.length && (
            <div className="empty-state">
              <h2>この期間の記録はありません</h2>
              <p>抽選するとここに記録されます</p>
            </div>
          )}
        </section>
      </main>
      {share && <Report stats={share} name={player.name} close={() => setShare(null)} />}
    </>
  );
}
