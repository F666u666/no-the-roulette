// @vitest-environment jsdom
import 'fake-indexeddb/auto';
import { beforeEach, afterEach, test, expect, vi } from 'vitest';
import { act, StrictMode } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import App from '../src/App';
import { defaultData } from '../src/data/defaults';
import { loadData, saveData } from '../src/services/storage';
import { playSound } from '../src/services/audio';
import { fighterById } from '../src/data/lineup';
import { tally } from '../src/services/drawHistory';

vi.mock('../src/services/burst', () => ({ burstAt: vi.fn() }));
vi.mock('../src/services/audio', () => ({
  playSound: vi.fn(),
  hush: vi.fn(),
  handleAudioVisibility: vi.fn(),
  duckMusic: vi.fn(),
  musicOn: vi.fn().mockResolvedValue(undefined),
  musicOff: vi.fn(),
}));

let root: Root;
let time = 0,
  serial = 0;
let reduce = false;
const motionEvents = new EventTarget();
const frames = new Map<number, FrameRequestCallback>();
const all = (selector: string) => Array.from(document.querySelectorAll<HTMLElement>(selector));
function one(selector: string) {
  const nodes = all(selector);
  expect(nodes, selector).toHaveLength(1);
  return nodes[0];
}
const click = (selector: string) =>
  act(() => {
    one(selector).click();
  });
function advance(ms: number) {
  act(() => {
    for (let remaining = ms; remaining > 0; remaining -= 30) {
      time += Math.min(30, remaining);
      const next = [...frames.values()];
      frames.clear();
      for (const frame of next) frame(time);
    }
  });
}

// Flush the real useStore queue and the app's IndexedDB transactions in order.
async function checkpoint() {
  let saved = defaultData();
  await act(async () => {
    for (let i = 0; i < 5; i++) saved = await loadData();
  });
  return saved;
}
beforeEach(async () => {
  const prefs = new Map<string, string>();
  vi.stubGlobal('localStorage', {
    getItem: (k: string) => prefs.get(k) ?? null,
    setItem: (k: string, v: string) => prefs.set(k, v),
  });
  vi.clearAllMocks();
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  vi.stubGlobal('scrollTo', vi.fn());
  reduce = false;
  vi.stubGlobal('matchMedia', () => ({
    get matches() {
      return reduce;
    },
    addEventListener: motionEvents.addEventListener.bind(motionEvents),
    removeEventListener: motionEvents.removeEventListener.bind(motionEvents),
  }));
  if (!HTMLDialogElement.prototype.showModal) {
    HTMLDialogElement.prototype.showModal = function () {
      this.open = true;
    };
    HTMLDialogElement.prototype.close = function () {
      this.open = false;
    };
  }
  time = 0;
  vi.spyOn(performance, 'now').mockImplementation(() => time);
  vi.stubGlobal('requestAnimationFrame', (fn: FrameRequestCallback) => {
    frames.set(++serial, fn);
    return serial;
  });
  vi.stubGlobal('cancelAnimationFrame', (n: number) => {
    frames.delete(n);
  });
  document.body.innerHTML = '<div id="root"></div>';
  await saveData(defaultData());
  root = createRoot(one('#root'));
  await act(async () => {
    root.render(
      <StrictMode>
        <App />
      </StrictMode>,
    );
  });
  await checkpoint();
});
afterEach(async () => {
  await act(async () => {
    root?.unmount();
  });
  frames.clear();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

test('two automatic reveals, rotation and a replay preserve the two original records and the correct seats', async () => {
  const roster = all('.member-card');
  expect(roster).toHaveLength(10);
  act(() => {
    roster[0].click();
    roster[1].click();
  });
  click('.draw-options .switch-row:last-child');
  expect(one('.start').getAttribute('aria-label')).toBe('2人で抽選する');
  const button = one('.start');
  act(() => {
    button.click();
    button.click();
  });
  const afterDraw = await checkpoint();
  expect(afterDraw.drawHistory.map((x) => x.playerName)).toEqual(['いっさ', 'ジェン']);
  expect(one('.roll-name').textContent).toBe('1Pいっさ');
  expect(all('.result-card')).toHaveLength(0);
  const ring = all('.scan-cell img').map((i) => i.dataset.fighterId);
  advance(450);
  expect(all('.tap-deck,.strike-meter,.perfect-sign')).toHaveLength(0);
  expect(one('.intro-cut')).toBeTruthy();
  act(() => {
    window.dispatchEvent(new Event('orientationchange'));
    window.dispatchEvent(new Event('resize'));
  });
  expect(one('.splash-caption strong').textContent).toBe(
    fighterById[afterDraw.drawHistory[0].fighterId].name,
  );
  advance(1610);
  expect(one('.roll-name').textContent).toBe('2Pジェン');
  advance(3000);
  expect(all('.result-card')).toHaveLength(2);
  expect(all('.result-label strong').map((e) => e.textContent)).toEqual(
    afterDraw.drawHistory.map((r) => fighterById[r.fighterId].name),
  );
  expect(all('.result-perfect')).toHaveLength(0);
  expect(vi.mocked(playSound).mock.calls.filter(([key]) => key === 'reveal')).toHaveLength(2);
  expect(vi.mocked(playSound).mock.calls.filter(([key]) => key === 'perfect')).toHaveLength(0);
  click('.show-replay');
  expect(one('.draw-stage').dataset.mode).toBe('replay');
  expect(all('.scan')).toHaveLength(1);
  expect(one('.roll-name').textContent).toBe('1Pいっさ');
  expect(all('.scan:first-child .scan-cell img').map((i) => i.dataset.fighterId)).toEqual(ring);
  advance(2060);
  expect(one('.roll-name').textContent).toBe('2Pジェン');
  advance(2020);
  expect(all('.result-card')).toHaveLength(2);
  expect((await checkpoint()).drawHistory).toEqual(afterDraw.drawHistory);
  expect(one('.round .sr-only').textContent).toBe('01');
});
test('individual reroll skips the held user, preserves seat 2 and counts once only on recording', async () => {
  const roster = all('.member-card');
  act(() => {
    roster[0].click();
    roster[1].click();
  });
  click('.start');
  advance(300);
  click('.draw-stage header button');
  click('[aria-label="いっさを固定"]');
  const saved = await checkpoint();
  click('.match-dock .strike-button');
  expect(one('.roll-name').textContent).toBe('2Pジェン');
  advance(3750);
  const next = await checkpoint();
  expect(next.players[0]).toEqual(saved.players[0]);
  expect(next.players[1].lastFighter).not.toBe(saved.players[1].lastFighter);
  expect(next.drawHistory).toHaveLength(3);
  expect(tally(next.drawHistory).draws).toBe(2);
  click('.outcome-win');
  click('.outcome-win');
  expect(tally((await checkpoint()).drawHistory)).toMatchObject({
    draws: 3,
    wins: 1,
    losses: 0,
    points: 1,
  });
  click('.outcome-loss');
  expect(tally((await checkpoint()).drawHistory)).toMatchObject({
    draws: 3,
    wins: 0,
    losses: 1,
    points: -1,
  });
  click('[aria-label="ジェンだけ再抽選"]');
  click('.draw-stage header button');
  expect(one('.round .sr-only').textContent).toBe('02');
  expect((await checkpoint()).drawHistory).toHaveLength(4);
});
test('the ten-person automatic draw can be skipped at any time without leaving spinners or extra results', async () => {
  click('.roster-head>button:first-of-type');
  click('.start');
  expect(all('.scan')).toHaveLength(10);
  advance(85);
  click('.draw-stage header button');
  expect(all('.result-card')).toHaveLength(10);
  expect(all('.board-seat')).toHaveLength(10);
  click('.board-seat:last-child');
  expect(all('.board-seat')).toHaveLength(0);
  expect(document.activeElement).toBe(one('.result-card:last-child'));
  expect(all('.result-card')).toHaveLength(10);
  click('.view-board');
  expect(all('.board-seat')).toHaveLength(10);
  advance(5000);
  const saved = await checkpoint();
  expect(new Set(saved.drawHistory.map((f) => f.fighterId)).size).toBe(10);
  expect(saved.drawHistory).toHaveLength(10);
  expect(vi.mocked(playSound).mock.calls.filter(([key]) => key === 'reveal')).toEqual([]);
});

test('the gallery shows all fighters without playback actions or changes to the session', async () => {
  const before = await checkpoint();
  click('.gallery-open');
  expect(all('.guide-strip button')).toHaveLength(83);
  click('.guide-strip [aria-label="ベヨネッタ"]');
  expect(one('.guide-figure strong').textContent).toBe('ベヨネッタ');
  expect(all('.guide-inner header button')).toEqual([one('.guide-close')]);
  expect(all('.demo-play,.appeal-key,.draw-stage')).toHaveLength(0);
  click('.guide-strip [aria-label="ソラ"]');
  expect(one('.guide-figure strong').textContent).toBe('ソラ');
  click('.guide-close');
  expect(await checkpoint()).toEqual(before);
});
test('changing reduced motion in play immediately settles once, then skips reels until enabled', async () => {
  click('.member-card:first-child');
  click('.draw-options .switch-row:last-child');
  click('.start');
  advance(200);
  act(() => {
    reduce = true;
    motionEvents.dispatchEvent(new Event('change'));
  });
  expect(all('.draw-stage,.show-replay')).toHaveLength(0);
  expect(all('.result-card')).toHaveLength(1);
  advance(3100);
  expect((await checkpoint()).drawHistory).toHaveLength(1);
  click('.match-dock .strike-button');
  expect((await checkpoint()).drawHistory).toHaveLength(2);
  expect(all('.draw-stage,.show-replay')).toHaveLength(0);
  expect(one('.round .count-up>[aria-hidden=true]').textContent).toBe('02');
  act(() => {
    reduce = false;
    motionEvents.dispatchEvent(new Event('change'));
  });
  expect(one('.show-replay')).toBeTruthy();
});
test('one tap automatically crosses the face glint and lands on results even with the previous timing option enabled', async () => {
  localStorage.setItem('roulette.ui.tap', 'on');
  act(() => root.unmount());
  root = createRoot(one('#root'));
  await act(async () => {
    root.render(<App />);
  });
  await checkpoint();
  click('.member-card:first-child');
  expect(all('.draw-options .switch-row')).toHaveLength(1);
  click('.start');
  advance(1250);
  expect(one('.solo-machine').dataset.locked).toBeUndefined();
  advance(420);
  expect(one('.solo-machine').dataset.locked).toBe('true');
  const stop = one('.solo-unit[data-offset="0"] img').dataset.fighterId;
  advance(250);
  expect(one('.billboard').dataset.fighter).toBe(stop);
  expect(one('.intro-cut .iris-glint')).toBeTruthy();
  expect(one('.draw-stage').textContent).not.toMatch(/金色|PERFECT|タップで決定/);
  expect(one('.draw-stage').style.getPropertyValue('--iris-time')).toBe('520ms');
  advance(1730);
  expect(one('.result-card')).toBeTruthy();
  expect((await checkpoint()).drawHistory).toHaveLength(1);
});

async function openSaved(data: ReturnType<typeof defaultData>) {
  act(() => root.unmount());
  await saveData(data);
  root = createRoot(one('#root'));
  await act(async () => {
    root.render(<App />);
  });
  await checkpoint();
}
test.each(['60', '63', '61'] as const)(
  'the illustrated %s still plays on a real draw and a replay does not record again',
  async (id) => {
    const data = defaultData();
    data.players[0].candidates = [id];
    data.selected = [data.players[0].id];
    await openSaved(data);
    click('.start');
    advance(615);
    expect(one('.billboard').dataset.paint).toBe(id);
    expect(one('.intro-cut .iris-glint')).toBeTruthy();
    expect(one('.paint-shot img').dataset.fighterId).toBe(id);
    expect(all('.skin-layer')).toHaveLength(0);
    advance(2080);
    const saved = await checkpoint();
    expect(saved.drawHistory).toHaveLength(1);
    click('.show-replay');
    advance(615);
    expect(one('.billboard').dataset.paint).toBe(id);
    advance(2080);
    expect(await checkpoint()).toEqual(saved);
  },
);

test('changing the settings focus and previewing an arrival cannot change a roster, match, or score', async () => {
  const saved = await checkpoint();
  click('.cabinet [aria-label="設定"]');
  click('.player-key:nth-child(2)');
  expect(one('.player-credit strong').textContent).toBe(saved.players[1].name);
  click('.options-roof nav button:nth-child(2)');
  const first = one('.player-lens img').dataset.fighterId;
  click('[aria-label="次の候補を表示"]');
  const second = one('.player-lens img').dataset.fighterId;
  expect(second).not.toBe(first);
  click('.speed-select button:first-child');
  expect(one('.option-confirm').hasAttribute('disabled')).toBe(true);
  click('.speed-select button:nth-child(2)');
  click('.option-confirm');
  expect(one('.draw-stage').dataset.mode).toEqual('demo');
  advance(500);
  expect(one('.intro-cut img').dataset.fighterId).toBe(second);
  expect(one('.billboard').dataset.fighter).toBe(second);
  advance(1530);
  expect(one('.player-lens img').dataset.fighterId).toBe(second);
  expect(document.activeElement).toBe(one('.option-confirm'));
  expect(await checkpoint()).toEqual(saved);
});

test('a real two-fighter edit, preview, draw and reroll stay inside the chosen pool', async () => {
  click('.member-card:first-child');
  click('.edit-pool');
  expect(all('.fighter-cell')).toHaveLength(83);
  click('.editor-bulk button:last-child');
  expect(one('.editor-done').hasAttribute('disabled')).toBe(true);
  click('.fighter-cell[aria-label="カービィ"]');
  click('.fighter-cell[aria-label="クラウド"]');
  await act(async () => {
    one('.editor-done').click();
    await new Promise((resolve) => setTimeout(resolve, 215));
  });
  const ids = ['06', '61'];
  expect(all('.cast-portrait img').map((n) => n.dataset.fighterId)).toEqual(ids);
  click('.cast-portrait[aria-label="クラウドをプレビュー"]');
  advance(600);
  click('.stage-side[data-current="true"]');
  expect(
    one('.stage-side[data-current="true"] .illustrated-cut .cut-still').dataset.fighterId,
  ).toBe('61');
  expect((await checkpoint()).drawHistory).toHaveLength(0);
  click('.start');
  expect(
    all('.scan-cell img')
      .map((n) => n.dataset.fighterId)
      .sort(),
  ).toEqual(ids);
  advance(580);
  const chosen = one('.billboard').dataset.fighter;
  expect(ids).toContain(chosen);
  expect(one('.intro-cut img').dataset.fighterId).toBe(chosen);
  advance(1900);
  click('.match-dock .strike-button');
  expect(one('.scan-cell img').dataset.fighterId).not.toEqual(chosen);
  advance(2400);
  const both = await checkpoint();
  expect(both.drawHistory.map((r) => r.fighterId).sort()).toEqual(ids);
  expect(tally(both.drawHistory).draws).toBe(1);
  click('.outcome-win');
  expect(tally((await checkpoint()).drawHistory)).toMatchObject({ draws: 2, wins: 1, points: 1 });
});

test('the direct settings edit returns to the same player; a menu visit never adds matches', async () => {
  click('.cabinet [aria-label="設定"]');
  click('.player-key:nth-child(4)');
  click('.option-confirm');
  click('.fighter-cell[aria-label="ソラ"]');
  await act(async () => {
    one('.editor-done').click();
    await new Promise((resolve) => setTimeout(resolve, 215));
  });
  expect(one('.player-key[aria-pressed=true]').textContent).toEqual(defaultData().players[3].name);
  expect(one('.player-credit .sr-only').textContent).toBe('82');
  click('.player-stage .option-actions button:first-child');
  expect(one('.detail-screen .player-credit strong').textContent).toEqual(
    defaultData().players[3].name,
  );
  click('.options-roof .icon-button');
  click('.options-roof .icon-button');
  click('.cabinet [aria-label="履歴"]');
  expect(all('.player-score')).toHaveLength(10);
  click('.log-head div button:last-child');
  expect(all('.score-avatar>b').every((i) => i.textContent === '1位')).toBe(true);
  expect((await checkpoint()).drawHistory).toHaveLength(0);
});

test('all appeal previews never draw, write scores or change user profiles', async () => {
  const saved = await checkpoint();
  act(() => root.unmount());
  history.replaceState(null, '', '/?appeal=60');
  root = createRoot(one('#root'));
  await act(async () => {
    root.render(<App />);
  });
  expect(one('.showcase header strong').textContent).toBe('リュウ');
  click('.pair-key');
  expect(all('.showcase-stage img')).toHaveLength(2);
  for (const n of [1, 2, 3, 4]) {
    click('.showcase nav button:nth-child(' + n + ')');
    click('.perform-key');
    advance(1750);
    expect(one('.animated-art img').dataset.fighterId).toBe(
      one('.reference-art img').dataset.fighterId,
    );
  }
  click('.showcase-back');
  expect(await checkpoint()).toEqual(saved);
});
test('a comparison deep link closes into the same saved session without drawing', async () => {
  const saved = await checkpoint();
  act(() => root.unmount());
  history.replaceState(null, '', '/?appeal=40');
  root = createRoot(one('#root'));
  await act(async () => {
    root.render(<App />);
  });
  expect(one('.showcase header strong').textContent).toBe('ピクミン&オリマー');
  expect(all('.reference-art')).toHaveLength(1);
  click('.showcase-back');
  expect(await checkpoint()).toEqual(saved);
  expect(location.search).toBe('');
  expect(all('.member-card')).toHaveLength(10);
});
test('returning from a quick edit keeps the same player and can toggle the grid independent of selections', async () => {
  const members = all('.member-card');
  act(() => {
    members[0].click();
    members[1].click();
  });
  const selected = one('.edit-pool').getAttribute('aria-label');
  expect(selected).toBe('ジェンの候補を編集');
  click('.edit-pool');
  const start = one('.fighter-grid').dataset.fit;
  click('.view-toggle');
  expect(one('.fighter-grid').dataset.fit).not.toBe(start);
  expect(all('.fighter-cell[aria-pressed=true]')).toHaveLength(83);
  click('.fighter-cell:first-child');
  await act(async () => {
    one('.editor-done').click();
    await new Promise((resolve) => setTimeout(resolve, 225));
  });
  expect(one('.edit-pool').getAttribute('aria-label')).toBe(selected);
  expect(all('.cast-portrait')).toHaveLength(82);
  const saved = await checkpoint();
  expect(saved.players[0].candidates).toHaveLength(83);
  expect(saved.players[1].candidates).toHaveLength(82);
});
test('the wide result sheet updates the last match only, including stacked bonuses and clearing', async () => {
  click('.member-card:first-child');
  click('.start');
  advance(3700);
  click('[aria-label$="の勝敗・ポイントの詳細"]');
  click('.scorebook .outcome-win');
  click('.scorebook .quick-bonus button:last-child');
  expect(one('.scorebook .count-up .sr-only').textContent).toBe('+6pt');
  click('.scorebook .match-bonuses>label:last-of-type input');
  expect(one('.scorebook .count-up .sr-only').textContent).toBe('−12pt');
  click('.scorebook .outcome-loss');
  expect(one('.scorebook .count-up .sr-only').textContent).toBe('−12pt');
  click('.scorebook .record-clear');
  click('.scorebook .primary');
  const log = (await checkpoint()).drawHistory;
  expect(log).toHaveLength(1);
  expect(tally(log)).toMatchObject({ draws: 1, wins: 0, losses: 0, points: 0 });
});

test('trainer is a single selectable ticket from the grid through score keeping', async () => {
  click('.member-card:first-child');
  click('.edit-pool');
  expect(all('.fighter-cell')).toHaveLength(83);
  expect(all('.fighter-cell[aria-label*="Mii"]')).toHaveLength(0);
  const trainer = '.fighter-cell[aria-label="ポケモントレーナー"]';
  expect(
    all(trainer + ' .trainer-party img')
      .map((i) => i.dataset.fighterId)
      .sort(),
  ).toEqual(['33', '34', '35']);
  click('.editor-bulk button:last-child');
  click(trainer);
  expect(one(trainer).getAttribute('aria-pressed')).toBe('true');
  await act(async () => {
    one('.editor-done').click();
    await new Promise((resolve) => setTimeout(resolve, 215));
  });
  expect((await checkpoint()).players[0].candidates).toEqual(['33']);
  expect(all('.cast-portrait')).toHaveLength(1);
  click('.start');
  expect(all('.scan-cell')).toHaveLength(1);
  advance(610);
  expect(one('.billboard').dataset.fighter).toBe('33');
  expect(all('.billboard .impact-art .trainer-party img')).toHaveLength(3);
  advance(1930);
  expect(one('.result-label strong').textContent).toBe('ポケモントレーナー');
  click('.outcome-win');
  const saved = await checkpoint();
  expect(saved.drawHistory).toHaveLength(1);
  expect(saved.drawHistory[0]).toMatchObject({
    fighterId: '33',
    candidates: ['33'],
    outcome: 'win',
  });
  expect(tally(saved.drawHistory)).toMatchObject({ draws: 1, wins: 1, points: 1 });
  click('.show-replay');
  advance(2520);
  expect((await checkpoint()).drawHistory).toEqual(saved.drawHistory);
});

test('simultaneous replays preserve the revealed pair and never re-draw or change the round', async () => {
  click('.member-card:first-child');
  click('.member-card:nth-child(2)');
  click('.start');
  advance(730);
  const chosen = all('.billboard').map((el) => el.dataset.fighter);
  expect(chosen).toHaveLength(2);
  advance(2020);
  const saved = await checkpoint();
  click('.show-replay');
  advance(735);
  expect(all('.billboard').map((el) => el.dataset.fighter)).toEqual(chosen);
  advance(2040);
  expect(one('.round .sr-only').textContent).toBe('01');
  expect(await checkpoint()).toEqual(saved);
});

test.each([10, 11, 40, 83])(
  'keeps all %i registered fighters on the selection and draw screens',
  async (size) => {
    const data = defaultData();
    data.players = [data.players[1], data.players[3]];
    const actual = ['07', '12', '13', '16', '19', '36', '38', '40', '48', '59', '63'];
    const ids = (size <= 11 ? actual : data.players[0].candidates).slice(0, size);
    data.players.forEach((p, index) => {
      p.candidates = [...ids];
      p.lastFighter = ids[index + 1];
    });
    data.selected = data.players.map((p) => p.id);
    await openSaved(data);
    const lobby = () => all('.cast-portrait > .fighter-art').map((el) => el.dataset.fighterId);
    expect(lobby()).toEqual(ids);
    expect(one('.pool-count').textContent).toBe('登録' + size + '体対象' + (size - 1) + '体');
    expect(one('.cast-portrait:disabled > .fighter-art').dataset.fighterId).toBe(ids[1]);
    click('[aria-label="次の参加者の候補"]');
    expect(lobby()).toEqual(ids);
    expect(one('.cast-portrait:disabled > .fighter-art').dataset.fighterId).toBe(ids[2]);
    click('.draw-options .switch-row:first-child');
    expect(all('.cast-portrait:disabled')).toHaveLength(0);
    expect(lobby()).toEqual(ids);
    click('.draw-options .switch-row:first-child');
    click('.start');
    const rows = all('.scan');
    expect(rows).toHaveLength(2);
    for (const [i, row] of rows.entries()) {
      const visible = Array.from(
        row.querySelectorAll<HTMLElement>('.scan-track > div > .fighter-art'),
      );
      expect(visible.map((el) => el.dataset.fighterId)).toEqual(ids);
      expect(row.querySelectorAll('.scan-cell')).toHaveLength(size - 1);
      expect(row.querySelector<HTMLElement>('.scan-held > .fighter-art')!.dataset.fighterId).toBe(
        ids[i + 1],
      );
      expect(row.querySelector('.scan-held')?.hasAttribute('data-step')).toBe(false);
    }
    advance(180);
    const winners = all('.scan-cell.focused > .fighter-art').map((el) => el.dataset.fighterId);
    const saved = await checkpoint();
    expect(winners).toEqual(saved.drawHistory.map((r) => r.fighterId));
    winners.forEach((winner, i) => expect(winner).not.toBe(ids[i + 1]));
    advance(2250);
    expect(all('.result-card .match-art')).toHaveLength(2);
    click('.show-replay');
    advance(180);
    expect(all('.scan-cell.focused > .fighter-art').map((el) => el.dataset.fighterId)).toEqual(
      winners,
    );
    expect(await checkpoint()).toEqual(saved);
  },
);

test('every saved name and one add action are available beyond ten members', async () => {
  const data = defaultData();
  const extra = { ...data.players[1], id: 'extra', name: '追加テスト' };
  data.players.push(extra);
  await openSaved(data);
  expect(all('.member-card strong').map((el) => el.textContent)).toEqual(
    data.players.map((p) => p.name),
  );
  expect(one('.lineup-list .add-seat:last-child')).toBeTruthy();
  click('.member-card[data-player-id="extra"]');
  expect(one('.edit-pool').getAttribute('aria-label')).toBe('追加テストの候補を編集');
  click('.add-seat');
  expect(one('#player-name')).toBeTruthy();
  click('.dialog-actions .secondary');
  expect((await checkpoint()).players).toEqual(data.players);
});

test('Pyra and Mythra occupy one tile, one scan and one result with both pictures', async () => {
  const data = defaultData();
  const p = data.players[0];
  p.candidates = ['80'];
  data.selected = [p.id];
  await openSaved(data);
  const pair = '.aegis-pair';
  expect(all('.cast-portrait')).toHaveLength(1);
  expect(all('.cast-portrait ' + pair + ' img').map((i) => i.dataset.fighterId)).toEqual([
    '79',
    '80',
  ]);
  click('.start');
  expect(all('.scan-cell')).toHaveLength(1);
  advance(520);
  expect(one('.billboard').dataset.fighter).toEqual('79');
  expect(all('.billboard .impact-art ' + pair + ' img')).toHaveLength(2);
  advance(2000);
  expect(one('.result-label > strong').textContent).toBe('ホムラ／ヒカリ');
  expect(all('.match-art ' + pair + ' img')).toHaveLength(2);
  const saved = await checkpoint();
  expect(saved.drawHistory).toHaveLength(1);
  expect(saved.drawHistory[0]).toMatchObject({ fighterId: '79', candidates: ['79'] });
});
