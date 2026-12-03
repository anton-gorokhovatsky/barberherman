import { expect, test } from '@playwright/test';

test('privacy and 404 share the background video and respect motion and data preferences', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(Navigator.prototype, 'connection', {
      configurable: true,
      get: () => ({ effectiveType: '3g', saveData: new URLSearchParams(location.search).has('test-save-data') }),
    });
  });
  const isMobile = page.viewportSize().width <= 900;
  const active = page.locator(isMobile ? '.stage-video--mobile' : '.stage-video--desktop');
  const inactive = page.locator(isMobile ? '.stage-video--desktop' : '.stage-video--mobile');
  const root = page.locator('html');

  for (const route of ['/privacy.html', '/en/404.html']) {
    await page.goto(`${route}?qa-video-load=ready`);
    await expect(root).toHaveAttribute('data-video-load', 'ready');
    await expect(active).toHaveAttribute('aria-hidden', 'true');
    await expect(inactive).not.toHaveAttribute('src', /.+/);
    await expect.poll(() => active.evaluate(video => video.muted && !video.paused && video.currentTime > 0)).toBe(true);
  }

  await page.locator('.motion-toggle').click();
  await expect(root).toHaveAttribute('data-reduce-motion', 'true');
  await expect(active).not.toHaveAttribute('src', /.+/);
  await page.goto('/privacy.html?qa-video-load=ready');
  await expect(root).toHaveAttribute('data-video-load', 'blocked');
  await expect(active).not.toHaveAttribute('src', /.+/);

  await page.locator('.motion-toggle').click();
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect(page.locator('.motion-toggle')).toHaveAttribute('aria-disabled', 'true');
  await expect(page.locator('.motion-toggle')).toHaveAccessibleDescription('Движение уменьшено в настройках системы');
  await expect(active).not.toHaveAttribute('src', /.+/);

  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('/en/404.html?qa-video-load=ready&hero-phase=middle&test-save-data');
  await expect(root).toHaveAttribute('data-save-data', 'true');
  await expect(root).toHaveAttribute('data-video-load', 'blocked');
  await expect(active).not.toHaveAttribute('src', /.+/);
  await expect(page.locator('.stage')).toHaveCSS('background-image', /hero(?:-mobile)?\.jpg/);
});

test('the document pause button leaves room beside its hover fill and has a visible label', async ({ page }) => {
  test.skip(page.viewportSize().width <= 900, 'The same-row hover is checked on a wide layout.');
  for (const [route, name, label] of [
    ['/privacy.html', 'Пауза фонового видео', 'Пауза'],
    ['/en/404.html', 'Pause background video', 'Pause'],
  ]) {
    await page.goto(`${route}?qa-video-load=manual`);
    const button = page.getByRole('button', { name, exact: true });
    const nav = page.locator('.privacy-document__links a').first();
    await expect(button).toHaveText(label);
    await expect(button).not.toHaveAttribute('title', /.+/);
    await button.hover();
    await expect(button).not.toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
    const buttonBox = await button.boundingBox();
    const navBox = await nav.boundingBox();
    expect(navBox.x - (buttonBox.x + buttonBox.width)).toBeGreaterThanOrEqual(8);

    await page.mouse.move(2, 2);
    await page.keyboard.press('Tab');
    await button.focus();
    await expect(button).toHaveCSS('outline-style', 'solid');
    await button.press('Space');
    await expect(button).toHaveAttribute('aria-pressed', 'true');
    await expect(button).toHaveText(label);
    await expect(button).not.toHaveAttribute('title', /.+/);
    await button.press('Space');
    await expect(button).toHaveAttribute('aria-pressed', 'false');
  }
});

test('desktop privacy scrolls the text while its header stays in view', async ({ page }) => {
  test.skip(page.viewportSize().width <= 900, 'The mobile document uses page scrolling.');
  await page.goto('/privacy.html?qa-motion=reduce');
  const body = page.locator('#content');
  const header = page.locator('.privacy-document__header');
  const before = await header.boundingBox();
  await page.locator('.skip-link').press('Enter');
  await expect(body).toBeFocused();
  await body.press('PageDown');
  await expect.poll(() => body.evaluate(element => element.scrollTop)).toBeGreaterThan(0);
  expect(await page.evaluate(() => window.scrollY)).toBe(0);
  expect((await header.boundingBox()).y).toBe(before.y);
  await body.press('End');
  const bottom = body.locator('p').last();
  await expect(bottom).toBeInViewport();
});

test('document navigation responds as text on hover and clears after a tap', async ({ page, browser, baseURL }) => {
  test.skip(page.viewportSize().width <= 900, 'This check includes its own touch context.');
  await page.goto('/en/privacy.html?qa-motion=reduce');
  for (const link of await page.locator('.privacy-document__links a').all()) {
    await expect(link).toHaveCSS('text-decoration-line', 'none');
    await link.hover();
    await expect(link).toHaveCSS('text-decoration-line', 'underline');
    await expect(link).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
  }
  const touch = await browser.newContext({ baseURL, hasTouch: true, viewport: { width: 320, height: 900 } });
  try {
    const mobile = await touch.newPage();
    await mobile.goto('/en/privacy.html?qa-motion=reduce&qa-text=200');
    const language = mobile.getByRole('link', { name: 'Русский', exact: true });
    await language.tap();
    await expect(mobile.locator('html')).toHaveAttribute('lang', 'ru');
    await mobile.goBack();
    await expect(language).toHaveCSS('text-decoration-line', 'none');
    await expect(language).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
  } finally {
    await touch.close();
  }
});
