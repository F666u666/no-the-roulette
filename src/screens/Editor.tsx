import { useLayoutEffect, useRef, useState, type CSSProperties, type KeyboardEvent } from 'react';
import { rosterLayout } from '../services/rosterLayout';
import {
  Check,
  MagnifyingGlass,
  MagnifyingGlassPlus,
  SquaresFour,
  XCircle,
} from '@phosphor-icons/react';
import { sceneStyle, stageFor } from '../services/backdrop';
import { fighters, fighterById } from '../data/lineup';
import { fighterSearch } from '../services/fighterSearch';
import type { Player } from '../models/types';
import { FighterArt } from '../components/Art';
import { StageArt } from '../components/StageArt';
import { AnimatedNumber } from '../components/AnimatedNumber';

export function Editor({
  player,
  toggle,
  selectAll,
  done,
  busy,
}: {
  player: Player;
  toggle: (id: string) => void;
  selectAll: (selected: boolean) => void;
  done: () => void;
  busy: boolean;
}) {
  const [query, setQuery] = useState('');
  const [selectedOnly, setSelectedOnly] = useState(false);
  const visible = fighterSearch(query, selectedOnly ? player.candidates : undefined);
  const [focused, setFocused] = useState(player.candidates[0] || fighters[0].id);
  const featured = fighterById[focused];
  const has = player.candidates.includes(focused);
  const search = useRef<HTMLInputElement>(null);
  const grid = useRef<HTMLElement>(null);
  const [layout, setLayout] = useState(() => rosterLayout(0, 0, fighters.length));
  const [full, setFull] = useState<boolean | null>(null);
  const fit = full ?? layout.fit;
  useLayoutEffect(() => {
    const el = grid.current;
    if (!el) return;
    const update = () => setLayout(rosterLayout(el.clientWidth, el.clientHeight, fighters.length));
    update();
    if (typeof ResizeObserver === 'undefined') {
      window.addEventListener('resize', update);
      return () => window.removeEventListener('resize', update);
    }
    const observer = new ResizeObserver(update);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  useLayoutEffect(() => {
    const el = grid.current;
    const cursor = el?.querySelector<HTMLElement>('[data-cursor=true]');
    if (!el || !cursor) return;
    if (fit) el.scrollTop = 0;
    else if (
      cursor.offsetTop < el.scrollTop ||
      cursor.offsetTop + cursor.clientHeight > el.scrollTop + el.clientHeight
    ) {
      el.scrollTop = cursor.offsetTop - (el.clientHeight - cursor.offsetHeight) / 2;
    }
  }, [fit, layout.cols]);
  const moveCursor = (event: KeyboardEvent<HTMLElement>) => {
    if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(event.key) || !grid.current)
      return;
    const buttons = Array.from(grid.current.querySelectorAll<HTMLButtonElement>('.fighter-cell'));
    const from = buttons.indexOf(event.target as HTMLButtonElement);
    if (from === -1) return;
    const cols = fit
      ? layout.cols
      : getComputedStyle(grid.current).gridTemplateColumns.split(' ').length;
    const by =
      event.key === 'ArrowRight'
        ? 1
        : event.key === 'ArrowLeft'
          ? -1
          : event.key === 'ArrowUp'
            ? -cols
            : cols;
    event.preventDefault();
    buttons[from + by]?.focus();
  };
  const resetScroll = () => {
    if (grid.current) grid.current.scrollTop = 0;
  };
  const filter = (value: string) => {
    resetScroll();
    setQuery(value);
    const match = fighterSearch(value, selectedOnly ? player.candidates : undefined)[0];
    if (match) setFocused(match.id);
  };
  return (
    <div className="editor">
      <header className="editor-top">
        <div className="editor-player">
          <span>候補キャラを選ぶ</span>
          <strong>{player.name}</strong>
        </div>
        <div className="editor-count" aria-live="polite">
          選択中{' '}
          <b>
            <AnimatedNumber value={player.candidates.length} />
          </b>{' '}
          体
        </div>
        <button
          className="view-toggle"
          aria-label={fit ? '拡大表示' : '全体表示'}
          onClick={() => setFull(!fit)}
        >
          {fit ? (
            <MagnifyingGlassPlus size={19} weight="bold" />
          ) : (
            <SquaresFour size={19} weight="fill" />
          )}
          <span>{fit ? '拡大' : '全体'}</span>
        </button>
        <button className="editor-done" disabled={!player.candidates.length || busy} onClick={done}>
          完了 <Check size={18} weight="bold" />
        </button>
      </header>
      <aside className="editor-spotlight" aria-label="ファイタープレビュー">
        <div
          className="spot-art"
          data-scene={stageFor(featured.id)}
          style={sceneStyle(featured.id)}
          key={'hero' + focused}
        >
          <StageArt fighter={featured} mode="preview" />
        </div>
        <div className="spotlight-caption" key={focused}>
          <small>{featured.english}</small>
          <strong>{featured.name}</strong>
          <span data-selected={has}>
            {has ? (
              <>
                <Check weight="bold" /> 選択中
              </>
            ) : (
              '候補外'
            )}
          </span>
        </div>
      </aside>
      <div className="editor-bulk" role="group" aria-label="候補の一括選択">
        <button
          disabled={busy || player.candidates.length === fighters.length}
          onClick={() => {
            selectAll(true);
            resetScroll();
          }}
        >
          全選択
        </button>
        <button
          disabled={busy || !player.candidates.length}
          onClick={() => {
            selectAll(false);
            setSelectedOnly(false);
            resetScroll();
          }}
        >
          全解除
        </button>
      </div>
      <div className="editor-filterbar">
        <div className="fighter-search">
          <MagnifyingGlass size={18} />
          <input
            ref={search}
            aria-label="ファイターを検索"
            placeholder="名前で検索"
            value={query}
            onChange={(e) => filter(e.target.value)}
            enterKeyHint="search"
            autoCorrect="off"
            autoComplete="off"
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.nativeEvent.isComposing) e.currentTarget.blur();
            }}
          />
          {query && (
            <button
              type="button"
              aria-label="検索を消す"
              onClick={() => {
                filter('');
                search.current?.focus();
              }}
            >
              <XCircle size={18} weight="fill" />
            </button>
          )}
        </div>
        <div className="roster-tabs" role="group" aria-label="表示するファイター">
          <button
            aria-pressed={!selectedOnly}
            onClick={() => {
              setSelectedOnly(false);
              resetScroll();
            }}
          >
            すべて
          </button>
          <button
            aria-pressed={selectedOnly}
            onClick={() => {
              setSelectedOnly(true);
              resetScroll();
            }}
          >
            選択中
          </button>
        </div>
      </div>
      {!player.candidates.length && (
        <p className="editor-min" role="status">
          1体以上選んでください
        </p>
      )}
      <main
        className="fighter-grid"
        ref={grid}
        aria-label="候補ファイター"
        data-fit={fit}
        onKeyDown={moveCursor}
        style={{ '--cols': layout.cols, '--rows': layout.rows } as CSSProperties}
      >
        {!visible.length && (
          <p className="editor-empty" role="status">
            一致するファイターがいません
          </p>
        )}
        {visible.map((f) => {
          const selected = player.candidates.includes(f.id);
          return (
            <button
              key={f.id}
              className={'fighter-cell' + (selected ? ' selected' : '')}
              aria-label={f.name}
              data-cursor={f.id === focused}
              aria-pressed={selected}
              disabled={busy}
              onFocus={() => setFocused(f.id)}
              onClick={() => {
                setFocused(f.id);
                toggle(f.id);
              }}
            >
              <FighterArt fighter={f} portrait />
              {selected && (
                <span className="fighter-check">
                  <Check size={13} weight="bold" />
                </span>
              )}
              {!fit && (
                <span className="fighter-name" data-long={f.name.length > 8}>
                  {f.name}
                </span>
              )}
            </button>
          );
        })}
      </main>
    </div>
  );
}
