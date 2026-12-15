import { test, expect, type Page } from '@playwright/test';

const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });

async function expectFighters(page: Page) {
  const cards = page.locator('.match-grid .result-card');
  await expect(cards).toHaveCount(2);
  for (const card of await cards.all()) {
    const art = card.locator('.match-art');
    // A valid image and a fighter name were both present even when 2P had
    // zero height. Test the rendered area as well as the loaded asset.
    await expect(art).toBeInViewport();
    await expect
      .poll(() =>
        art.evaluate((el) => {
          const { width, height } = el.getBoundingClientRect();
          return (
            width > 40 &&
            height > 40 &&
            Array.from(el.querySelectorAll('img')).some((img) => {
              const rect = img.getBoundingClientRect();
              return img.naturalWidth > 0 && rect.width > 24 && rect.height > 24;
            })
          );
        }),
      )
      .toBe(true);
  }
}

test('both fighters remain visible in tall, narrow, landscape and rotated seats', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.goto('/');
  for (const name of ['いっさ', 'ジェン']) await button(page, name + ' 候補 83体').click();
  await button(page, '2人で抽選する').click();
  await expectFighters(page);
  const labels = page.locator('.result-label > strong');
  const [one, two] = await labels.allTextContents();
  expect(one).not.toBe(two);
  for (const [width, height] of [
    [1024, 768],
    [520, 320],
    [390, 844],
    [844, 390],
  ]) {
    await page.setViewportSize({ width, height });
    await expectFighters(page);
  }
  await button(page, 'ジェンだけ再抽選').click();
  await expectFighters(page);
  await expect(labels.nth(0)).toHaveText(one);
  await expect(labels.nth(1)).not.toHaveText(two);
  const after = await labels.allTextContents();
  await button(page, '直前の演出をリプレイ').click();
  await expectFighters(page);
  await expect(labels).toHaveText(after);
});

test('the last page adds a member without losing registrations or selection', async ({ page }) => {
  await page.setViewportSize({ width: 852, height: 393 });
  await page.goto('/');
  await button(page, 'ファイター図鑑を開く').click();
  await button(page, 'ベヨネッタ').click();
  await expect(page.locator('.guide-inner header button')).toHaveCount(1);
  await button(page, '図鑑を閉じる').click();
  await button(page, 'ジェン 候補 83体').click();
  const next = button(page, '次の参加者を表示');
  await next.click();
  await expect(button(page, 'はかせ 候補 83体')).toBeInViewport({ ratio: 0.95 });
  await next.click();
  const add = button(page, 'プレイヤーを追加');
  await expect(add).toBeInViewport({ ratio: 0.95 });
  await add.click();
  await page.getByLabel('プレイヤー名', { exact: true }).fill('追加テスト');
  await button(page, '追加').click();
  await page.locator('.fighter-cell[aria-label="カービィ"]').click();
  await page.locator('.editor-done').click();
  await expect(button(page, '追加テスト 候補 1体')).toBeInViewport({ ratio: 0.95 });
  await expect(page.locator('.member-card')).toHaveCount(11);
  await expect(button(page, 'ジェン 候補 83体')).toHaveAttribute('aria-pressed', 'true');
  await page.reload();
  await expect(page.locator('.member-card')).toHaveCount(11);
  await expect(button(page, '追加テスト 候補 1体')).toHaveCount(1);
});
