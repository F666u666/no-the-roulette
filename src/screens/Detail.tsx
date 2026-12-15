import {
  PencilSimple,
  Trash,
  ShareNetwork,
  ClockCounterClockwise,
  CaretRight,
} from '@phosphor-icons/react';
import type { Player } from '../models/types';
import { portraitFor } from '../data/portraits';
import { PlayerStage } from '../components/PlayerStage';
import { Back } from '../components/Primitives';
import { accent } from '../utils/style';

export function Detail({
  player,
  index = 0,
  back,
  rename,
  edit,
  remove,
  share,
  history,
}: {
  player: Player;
  index?: number;
  back: () => void;
  rename: () => void;
  edit: () => void;
  remove: () => void;
  share: () => void;
  history: () => void;
}) {
  const fighter = portraitFor(player, index);
  return (
    <div className="options detail-screen" data-blue={index % 2 === 1} style={accent(player.color)}>
      <header className="options-roof">
        <Back onClick={back} />
        <h1 lang="en">PLAYER</h1>
        <span>プレイヤー設定</span>
      </header>
      <main className="options-body">
        <div className="console-menu">
          <div className="command-list">
            <button onClick={rename}>
              <PencilSimple />
              名前を変更
              <CaretRight />
            </button>
            <button onClick={history}>
              <ClockCounterClockwise />
              抽選履歴・勝敗を見る
              <CaretRight />
            </button>
            <button onClick={share} disabled={!player.candidates.length}>
              <ShareNetwork />
              この人のデータを共有
              <CaretRight />
            </button>
            <button onClick={remove} className="remove-entry">
              <Trash />
              プレイヤーを削除
              <CaretRight />
            </button>
          </div>
        </div>
        <PlayerStage player={player} fighter={fighter}>
          <button className="option-confirm" onClick={edit}>
            <PencilSimple weight="bold" />
            候補キャラを編集
          </button>
        </PlayerStage>
      </main>
    </div>
  );
}
