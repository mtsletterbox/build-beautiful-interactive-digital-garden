import { test, expect } from '@playwright/test';

const canvasData = page => page.evaluate(() => document.getElementById('garden').toDataURL());
const pause = page => page.getByRole('button', { name: 'Pause motion' }).click();
const resume = page => page.getByRole('button', { name: 'Resume motion' }).click();

test.beforeEach(async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('#garden')).toBeVisible();
});

test('onboarding hint shows until the user plants', async ({ page }) => {
  const hint = page.locator('#hint');
  await expect(hint).not.toHaveClass(/gone/);
  const box = await page.locator('#garden').boundingBox();
  await page.mouse.click(box.x + box.width * 0.3, box.y + box.height * 0.82);
  await expect(hint).toHaveClass(/gone/);
});

test('pointer click on soil redraws the scene, a sky click does not', async ({ page }) => {
  await pause(page);
  const box = await page.locator('#garden').boundingBox();
  const before = await canvasData(page);
  await page.mouse.click(box.x + box.width * 0.72, box.y + box.height * 0.82);
  await page.waitForTimeout(100);
  expect(await canvasData(page)).not.toBe(before);

  const planted = await canvasData(page);
  await page.mouse.click(box.x + box.width * 0.5, box.y + box.height * 0.2);
  await page.waitForTimeout(100);
  expect(await canvasData(page)).toBe(planted);
});

test('seed choice exposes its selected state', async ({ page }) => {
  const daisy = page.getByRole('button', { name: 'Daisy', exact: true });
  await daisy.click();
  await expect(daisy).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByRole('button', { name: 'Poppy', exact: true })).toHaveAttribute('aria-pressed', 'false');
});

test('weather switch updates the subtitle and pressed state', async ({ page }) => {
  await page.getByRole('button', { name: 'Rainy weather' }).click();
  await expect(page.locator('#subtitle')).toHaveText('soft rain, drinking deeply');
  await expect(page.getByRole('button', { name: 'Rainy weather' })).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByRole('button', { name: 'Sunny weather' })).toHaveAttribute('aria-pressed', 'false');
});

test('pause freezes the scene and resume restarts it', async ({ page }) => {
  await pause(page);
  const frozen = await canvasData(page);
  await page.waitForTimeout(300);
  expect(await canvasData(page)).toBe(frozen);

  await resume(page);
  const moving = await canvasData(page);
  await page.waitForTimeout(250);
  expect(await canvasData(page)).not.toBe(moving);
});

test('keyboard user can move the caret and plant', async ({ page }) => {
  await pause(page);
  await page.locator('#garden').focus();
  await page.keyboard.press('ArrowLeft');
  await page.waitForTimeout(80);
  const moved = await canvasData(page);
  await page.keyboard.press('Enter');
  await page.waitForTimeout(120);
  expect(await canvasData(page)).not.toBe(moved);
  await expect(page.locator('#hint')).toHaveClass(/gone/);
});

test('no horizontal overflow and no errors at phone, tablet and desktop widths', async ({ page }) => {
  const errors = [];
  page.on('console', m => m.type() === 'error' && errors.push(m.text()));
  page.on('pageerror', e => errors.push(e.message));
  await page.reload();
  for (const width of [390, 768, 1280]) {
    await page.setViewportSize({ width, height: 844 });
    await page.waitForTimeout(100);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow, `overflow at ${width}px`).toBeLessThanOrEqual(0);
    const outside = await page.evaluate(() => [...document.querySelectorAll('button, .seeds, .title, .hint')]
      .filter(el => { const r = el.getBoundingClientRect(); return r.width && (r.left < -0.5 || r.right > innerWidth + 0.5); })
      .length);
    expect(outside, `controls outside the viewport at ${width}px`).toBe(0);
  }
  expect(errors).toEqual([]);
});
