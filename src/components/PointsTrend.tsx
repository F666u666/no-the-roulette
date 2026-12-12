import { useState } from 'react';
import { formatPoints } from '../services/drawHistory';
import type { Stats } from '../services/stats';
import { fighterById } from '../data/fighters';
export function PointsTrend({ stats }: { stats: Stats }) {
  const { progression: points, matches, peak } = stats;
  const [cursor, seek] = useState<number | null>(null);
  const i = Math.min(cursor ?? matches.length, matches.length);
  const low = points.reduce((m, v) => Math.min(m, v), 0);
  const y = (n: number) => 100 - (90 * (n - low)) / (peak - low || 1);
  const x = (n: number) => 10 + (480 * n) / matches.length;
  const label = i ? i + '戦目 ' + fighterById[matches[i - 1].fighterId].name : '開始時';
  return (
    <figure className="points-trend">
      <figcaption>
        <span>{label}</span>
        <strong>{formatPoints(points[i])}</strong>
      </figcaption>
      <div className="points-trend-plot">
        <svg viewBox="0 0 500 110" preserveAspectRatio="none" aria-hidden="true">
          <path d={'M10 ' + y(0) + 'H490'} stroke="var(--line)" strokeDasharray="4 4" />
          <polyline
            fill="none"
            stroke="currentColor"
            strokeWidth="3"
            strokeLinejoin="round"
            vectorEffect="non-scaling-stroke"
            points={points.map((n, j) => x(j) + ',' + y(n)).join(' ')}
          />
          <path d={'M' + x(i) + ' 0V110'} stroke="currentColor" opacity=".3" />
          <circle r="6" cx={x(i)} cy={y(points[i])} fill="currentColor" />
        </svg>
        <input
          type="range"
          aria-label="試合ごとのポイント推移"
          aria-valuetext={label + ' ' + formatPoints(points[i])}
          min={0}
          max={matches.length}
          value={i}
          onChange={(e) => seek(Number(e.target.value))}
        />
      </div>
      <small>左右になぞって確認 / 最高 {formatPoints(peak)}</small>
    </figure>
  );
}
