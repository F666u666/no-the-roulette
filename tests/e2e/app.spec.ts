import { test, expect } from '@playwright/test';
test('members, unique draws, individual and full rerolls, persistence', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/');
  await expect(page.locator('.member-card')).toHaveCount(10);
  await expect(page.getByRole('button', { name: '抽選する', exact: true })).toBeDisabled();
  for (const name of ['いっさ', 'ジェン', 'NO6'])
    await page.getByRole('button', { name: new RegExp(name + '.*84') }).click();
  await expect(page.locator('.member-card[aria-pressed=true]')).toHaveCount(3);
  await page.getByRole('button', { name: '3人で抽選する', exact: true }).click();
  await expect(page.locator('.board-seat')).toHaveCount(3);
  await page.getByRole('button', { name: '個別の戦績と操作を表示' }).click();
  await expect(page.locator('.result-label')).toHaveCount(3);
  const first = await page.locator('.result-label strong').allTextContents();
  expect(new Set(first).size).toBe(3);
  await page.getByRole('button', { name: 'いっさだけ再抽選', exact: true }).click();
  await expect(page.locator('.result-label strong').first()).not.toHaveText(first[0]);
  expect((await page.locator('.result-label strong').allTextContents()).slice(1)).toEqual(
    first.slice(1),
  );
  const before = await page.locator('.result-label strong').allTextContents();
  await page.getByRole('button', { name: 'もう一度抽選' }).click();
  await expect(page.getByRole('button', { name: 'もう一度抽選' })).toBeEnabled();
  const after = await page.locator('.result-label strong').allTextContents();
  expect(new Set(after).size).toBe(3);
  after.forEach((f, i) => expect(f).not.toBe(before[i]));
  await page.getByRole('button', { name: 'メンバー変更' }).click();
  await page.reload();
  await expect(page.locator('.member-card[aria-pressed="true"]')).toHaveCount(3);
  expect(errors).toEqual([]);
});
test('add, empty draft recovery, landscape edit, rename, delete confirmation', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: '設定', exact: true }).click();
  await page.getByRole('button', { name: 'プレイヤー追加' }).click();
  await page.getByLabel('プレイヤー名').fill('テストメンバー');
  await page.getByRole('button', { name: '追加', exact: true }).click();
  await expect(page.getByRole('button', { name: '完了', exact: true })).toBeDisabled();
  await page.reload();
  await expect(page.locator('.editor')).toBeVisible();
  await page.setViewportSize({ width: 844, height: 390 });
  await expect(page.locator('.editor-done')).toBeInViewport();
  await page.getByRole('button', { name: 'マリオ', exact: true }).click();
  await page.getByRole('button', { name: 'ソラ', exact: true }).click();
  await page.getByRole('button', { name: '完了', exact: true }).click();
  await expect(page.locator('.player-credit strong')).toHaveText('テストメンバー');
  const color = await page.locator('.detail-screen').getAttribute('style');
  await page.getByRole('button', { name: '名前を変更' }).click();
  await page.getByLabel('プレイヤー名').fill('変更した名前');
  await page.getByRole('button', { name: '保存', exact: true }).click();
  await expect(page.locator('.player-credit strong')).toHaveText('変更した名前');
  expect(await page.locator('.detail-screen').getAttribute('style')).toBe(color);
  await page.getByRole('button', { name: 'プレイヤーを削除' }).click();
  await page.getByRole('button', { name: 'キャンセル' }).click();
  await expect(page.locator('.detail-screen')).toBeVisible();
  await page.getByRole('button', { name: 'プレイヤーを削除' }).click();
  await page.getByRole('button', { name: '削除', exact: true }).click();
  await expect(page.locator('.player-key')).toHaveCount(10);
});
test('installed cache reloads offline, including unused art and SE', async ({ page, context }) => {
  await page.goto('/');
  await page.getByRole('button', { name: '設定', exact: true }).click();
  await page.getByRole('button', { name: 'データ', exact: true }).click();
  await expect(page.getByText('オフライン準備完了')).toBeVisible({ timeout: 15000 });
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => true));
  await context.setOffline(true);
  await page.reload();
  await expect(page.locator('.member-card')).toHaveCount(10);
  await page.locator('.member-card').first().click();
  await page.locator('.start').click();
  await expect(page.locator('.result-card')).toHaveCount(1);
  expect(
    await page.evaluate(async () => {
      const paths = [
        '/fighters/sora.webp',
        '/fighters/portraits/sora.webp',
        '/assets/sounds/reroll.wav',
        '/assets/sounds/rise.wav',
        '/assets/arena/tunnel.webp',
        '/assets/arena/orbit.mp3',
      ];
      return Promise.all(paths.map(async (path) => (await fetch(path)).ok));
    }),
  ).toEqual([true, true, true]);
  await page.getByRole('button', { name: 'メンバー変更' }).click();
  await page.getByRole('button', { name: '設定', exact: true }).click();
  await page.locator('.player-key').first().click();
  await page.getByRole('button', { name: '候補を編集' }).click();
  await expect(page.locator('.fighter-cell')).toHaveCount(84);
  await expect
    .poll(() =>
      page
        .locator('img')
        .evaluateAll((imgs) =>
          imgs.every(
            (img) =>
              (img as HTMLImageElement).complete && (img as HTMLImageElement).naturalWidth > 0,
          ),
        ),
    )
    .toBe(true);
});
test('small and large iPhone layouts keep controls reachable with no horizontal overflow', async ({
  page,
}) => {
  for (const width of [320, 375, 430]) {
    await page.setViewportSize({ width, height: width === 320 ? 568 : 932 });
    await page.goto('/');
    await expect(page.locator('.member-card')).toHaveCount(10);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
      true,
    );
    await expect(page.locator('.start')).toBeInViewport();
    if ((await page.locator('.member-card').last().getAttribute('aria-pressed')) !== 'true')
      await page.locator('.member-card').last().click();
    await expect(page.locator('.member-card').last()).toHaveAttribute('aria-pressed', 'true');
    await page.getByRole('button', { name: '設定', exact: true }).click();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
      true,
    );
  }
});
test('fighter search and selected-only view preserve the candidate pool', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: '設定', exact: true }).click();
  await page.locator('.player-key').first().click();
  await page.getByRole('button', { name: '候補を編集' }).click();
  const query = page.getByRole('textbox', { name: 'ファイターを検索' });
  await query.fill('joker');
  await expect(page.locator('.fighter-cell')).toHaveCount(1);
  await expect(page.getByRole('button', { name: 'ジョーカー', exact: true })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await page.getByRole('button', { name: 'ジョーカー', exact: true }).click();
  await page.getByRole('button', { name: '選択中', exact: true }).click();
  await expect(page.locator('.fighter-cell')).toHaveCount(0);
  await expect(page.getByText('一致するファイターがいません')).toBeVisible();
  await query.fill('');
  await expect(page.locator('.fighter-cell')).toHaveCount(88);
  await page.getByRole('button', { name: 'すべて', exact: true }).click();
  await expect(page.locator('.fighter-cell')).toHaveCount(84);
  await page.getByRole('button', { name: '完了', exact: true }).click();
  await expect(page.locator('.player-credit .sr-only')).toHaveText('88');
});
test('hold one player, record a reroll, inspect and export results', async ({ page }) => {
  await page.goto('/');
  await page.locator('.member-card').first().click();
  await page.locator('.member-card').nth(1).click();
  await page.getByRole('button', { name: '2人で抽選する' }).click();
  await page.getByRole('button', { name: 'いっさを固定' }).click();
  const held = await page.locator('.result-label strong').first().textContent();
  await page.getByRole('button', { name: '1人を再抽選' }).click();
  await page.getByRole('button', { name: '勝ち', exact: true }).click();
  await expect(page.locator('.result-label strong').first()).toHaveText(held!);
  await page.getByRole('button', { name: 'ジェンの履歴' }).click();
  await page.getByRole('button', { name: '7日間' }).click();
  await page.getByRole('button', { name: '抽選の内訳' }).click();
  await expect(page.locator('.frequency')).toHaveCount(84);
  await page.getByRole('button', { name: 'シェア' }).click();
  await expect(page.getByRole('img', { name: 'ジェンの戦績画像' })).toBeVisible();
});
