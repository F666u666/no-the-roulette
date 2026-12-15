import { useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { CaretLeft, CaretRight, Plus } from '@phosphor-icons/react';

type Props = {
  count: number;
  focusId?: string;
  add: () => void;
  children: ReactNode;
};

// Use native scrolling so a swipe cannot inadvertently toggle a player.
// Five slots include the add action when the last page is in view.
export function PlayerRail({ count, focusId, add, children }: Props) {
  const list = useRef<HTMLDivElement>(null);
  const [edge, setEdge] = useState<'start' | 'middle' | 'end'>('start');
  const overflow = count >= 5;
  function measure() {
    const row = list.current;
    if (!row) return;
    const left = row.scrollLeft;
    setEdge(left <= 1 ? 'start' : row.scrollWidth - row.clientWidth - left <= 1 ? 'end' : 'middle');
  }
  useLayoutEffect(() => {
    const row = list.current!;
    // Restore the relevant seat after an edit or a draw, without following
    // an old selection while the user is browsing other players.
    const reveal = () => {
      const item = Array.from(row.children).find(
        (el): el is HTMLElement =>
          el instanceof HTMLElement && !!focusId && el.dataset.playerId === focusId,
      );
      if (item) {
        const right = item.offsetLeft + item.offsetWidth;
        if (item.offsetLeft < row.scrollLeft) row.scrollLeft = item.offsetLeft;
        else if (right > row.scrollLeft + row.clientWidth) row.scrollLeft = right - row.clientWidth;
      }
      measure();
    };
    reveal();
    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(measure);
    observer.observe(row);
    return () => observer.disconnect();
  }, [focusId, count]);

  function page(direction: number) {
    const row = list.current!;
    row.scrollBy({
      left: direction * row.clientWidth,
      behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth',
    });
  }
  return (
    <div className="player-rail" data-overflow={overflow}>
      {overflow && (
        <button
          className="rail-arrow"
          aria-label="前の参加者を表示"
          disabled={edge === 'start'}
          onClick={() => page(-1)}
        >
          <CaretLeft weight="bold" />
        </button>
      )}
      <div
        className="lineup-list"
        role="group"
        aria-label="プレイヤー一覧"
        ref={list}
        onScroll={measure}
      >
        {children}
        <button className="add-seat" aria-label="プレイヤーを追加" onClick={add}>
          <Plus weight="bold" />
          追加
        </button>
      </div>
      {overflow && (
        <button
          className="rail-arrow"
          aria-label="次の参加者を表示"
          disabled={edge === 'end'}
          onClick={() => page(1)}
        >
          <CaretRight weight="bold" />
        </button>
      )}
    </div>
  );
}
