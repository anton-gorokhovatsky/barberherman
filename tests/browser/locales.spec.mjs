import { readFile } from 'node:fs/promises';
import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

const query = 'qa-theme=light&qa-motion=reduce&qa-analytics=denied&qa-online=1&qa-weather-temperature=20&qa-weather-code=0';
const bookingURL = 'https://b11133.yclients.ru/company/30187/personal/menu?o=';

async function ready(page, path = `/en/?${query}`) {
  const response = await page.goto(path, { waitUntil: 'domcontentloaded' });
  if (response) expect(response.ok()).toBe(true); // A hash-only navigation has no response.
  if (await page.locator('script[src*="script.js"]').count()) {
    await expect(page.locator('html')).toHaveAttribute('data-menu-open', 'true');
    await expect(page.locator('html')).toHaveAttribute('data-presence-available', 'true');
  }
  await page.evaluate(() => document.fonts.ready);
}

async function untranslated(page) {
  return page.evaluate(() => {
    const findings = [];
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      if (!node.parentElement.closest('script, style') && /[А-Яа-яЁё]/.test(node.textContent)) findings.push(node.textContent.trim());
    }
    for (const element of document.querySelectorAll('[aria-label], [title], [alt], [aria-roledescription]')) {
      if (element.matches('[data-locale-switch]')) continue; // Names its Russian destination.
      for (const name of ['aria-label', 'title', 'alt', 'aria-roledescription']) {
        const value = element.getAttribute(name) || '';
        if (/[А-Яа-яЁё]/.test(value)) findings.push(`${name}: ${value}`);
      }
    }
    return findings;
  });
}

test('a language change preserves the current section, query and booking destinations', async ({ page }) => {
  await ready(page);
  await page.locator('[data-panel="profile"]').click();
  const language = page.locator('[data-locale-switch]');
  await expect(language).toHaveAttribute('href', `/?${query}#profile`);
  await language.click();
  await expect(page.locator('html')).toHaveAttribute('lang', 'ru');
  await expect(page.locator('#profile-panel')).toBeVisible();
  await expect(language).toHaveAttribute('href', `/en/?${query}#profile`);
  await language.click();
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  await expect(page.locator('#profile-panel')).toBeVisible();
  await expect(page.locator('#profile-panel .text-block__lead')).toContainText('Men’s stylist, barber and educator.');
  for (const link of await page.locator('[data-metrika-goal="booking_click"]').all()) {
    await expect(link).toHaveAttribute('href', bookingURL);
  }
  await page.goBack();
  await expect(page.locator('html')).toHaveAttribute('lang', 'ru');
  await expect(page.locator('#profile-panel')).toBeVisible();
});

test('every English panel and playlist survives direct entry and reload without Russian UI', async ({ page }) => {
  for (const [slug, panel] of Object.entries({ profile:'profile', expertise:'practice', media:'media', partners:'partners', archive:'gallery', music:'music' })) {
    await ready(page, `/en/?${query}#${slug}`);
    await expect(page.locator(`#${panel}-panel`)).toBeVisible();
    expect(await untranslated(page)).toEqual([]);
    await expect(page.locator('[data-locale-switch]')).toHaveAttribute('href', `/?${query}#${slug}`);
  }
  for (const playlist of ['vol-5', 'vol-4', 'vol-3', 'vol-2', 'august-2026']) {
    await ready(page, `/en/?${query}#music/${playlist}`);
    await expect(page.locator(`#music-${playlist} h2`)).toBeInViewport();
    await expect(page.locator('[data-locale-switch]')).toHaveAttribute('href', `/?${query}#music/${playlist}`);
    await page.reload();
    await expect(page.locator(`#music-${playlist} h2`)).toBeInViewport();
  }
});

test('live counts, weather, gallery and interactive settings use English messages', async ({ page }) => {
  await ready(page);
  await expect(page.locator('.multitool__presence')).toContainText('1 visitor');
  await expect(page.locator('.multitool__weather')).toHaveAttribute('aria-label', 'Moscow: 20 degrees Celsius, clear. Source: Open-Meteo');
  await page.locator('.theme-toggle').click();
  await expect(page.locator('.theme-toggle')).toHaveAttribute('aria-label', 'Switch to light theme');
  await expect(page.locator('[role="status"]')).toContainText('Dark theme enabled');
  await page.locator('[data-privacy-settings]').click();
  await expect(page.locator('#privacy-consent-title')).toHaveText('Site analytics');
  await page.locator('[data-analytics-choice="denied"]').click();
  await expect(page.locator('[data-privacy-settings]')).toHaveAttribute('aria-label', 'Analytics settings: currently disabled');
  expect(await page.locator('script[src*="mc.yandex.ru"]').count()).toBe(0);
  await ready(page, `/en/?${query.replace('qa-online=1', 'qa-online=2')}#archive`);
  await expect(page.locator('.multitool__presence')).toContainText('2 visitors');
  await page.locator('.gallery-stage__step--next').click();
  await expect(page.locator('[data-gallery-count-a11y]')).toHaveText('Image 2 of 2');
  await ready(page, `/en/?${query}#media`);
  await page.locator('#media-panel [data-logo-view="list"]').click();
  await expect(page.locator('#module-status')).toContainText('Logos displayed as a list');
  expect(await untranslated(page)).toEqual([]);
});

test('enlarged English text keeps the language control, keyboard path and reading panels usable', async ({ page, browserName }) => {
  await page.emulateMedia({ reducedMotion:'reduce', contrast:'more' });
  await ready(page, `/en/?${query}&qa-text=200`);
  const skip = page.locator('.skip-link');
  if (browserName === 'webkit') await skip.focus();
  else await page.keyboard.press('Tab');
  await expect(skip).toBeFocused();
  await skip.press('Enter');
  await expect(page.locator('#content')).toBeFocused();
  const language = page.locator('[data-locale-switch]');
  await language.focus();
  await expect(language).toBeFocused();
  await expect(language).toHaveCSS('outline-style','solid');
  const credit = page.getByRole('link', { name: 'Design & development', exact: true });
  const creditFits = await credit.evaluate(link => {
    const walker = document.createTreeWalker(link, NodeFilter.SHOW_TEXT);
    let node = walker.nextNode();
    while (node && !node.data.includes('development')) node = walker.nextNode();
    if (!node) return false;

    const start = node.data.indexOf('development');
    const range = document.createRange();
    range.setStart(node, start);
    range.setEnd(node, start + 'development'.length);
    const word = range.getBoundingClientRect();
    const arrow = link.querySelector('svg').getBoundingClientRect();
    const arrowMiddle = arrow.top + arrow.height / 2;
    return range.getClientRects().length === 1 && arrowMiddle >= word.top && arrowMiddle <= word.bottom
      && arrow.left >= word.right && arrow.right <= link.getBoundingClientRect().right + 1;
  });
  expect(creditFits, 'The external arrow fits beside the last word').toBe(true);
  const controls = await page.locator('.multitool__service > *').evaluateAll(nodes => nodes.filter(el => el.getClientRects().length).map(el => {
    const { left, right, width, height, top } = el.getBoundingClientRect();
    return { left, right, width, height, top };
  }));
  for (const control of controls) {
    expect(control.width).toBeGreaterThanOrEqual(44);
    expect(control.height).toBeGreaterThanOrEqual(44);
    expect(control.left).toBeGreaterThanOrEqual(0);
    expect(control.right).toBeLessThanOrEqual(page.viewportSize().width);
    expect(Math.abs(control.top - controls[0].top)).toBeLessThanOrEqual(1);
  }
  for (const section of ['profile','practice','music']) {
    await page.locator(`[data-panel="${section}"]`).click();
    await expect(page.locator(`#${section}-panel`)).toBeVisible();
    if (section === 'profile') {
      expect(await page.locator('#profile-panel .facts dt').last().innerText()).toBe('Russia\nEurope\nUSA');
      const fragments = await page.locator('#profile-title').evaluate(heading => {
        const words = [...heading.childNodes].filter(node => node.nodeType === Node.TEXT_NODE);
        return words.map(node => {
          const lines = new Map();
          const range = document.createRange();
          for (const [offset, letter] of [...node.data].entries()) {
            if (letter === '\u00ad') continue;
            range.setStart(node, offset);
            range.setEnd(node, offset + 1);
            const top = Math.round([...range.getClientRects()].at(-1).top);
            lines.set(top, (lines.get(top) || '') + letter);
          }
          return [...lines.values()];
        });
      });
      expect(fragments.map(word => word.join(''))).toEqual(['Herman', 'Vinokurov']);
      for (const word of fragments) {
        if (page.viewportSize().width > 900) expect(word).toHaveLength(1);
        for (const fragment of word) expect(fragment.length).toBeGreaterThanOrEqual(3);
      }
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth)).toBe(false);
    await page.locator(`[data-close-panel="${section}"]`).click();
  }
  await expect(page.locator('html')).toHaveAttribute('data-reduce-motion','true');
  await expect(page.locator('.motion-toggle')).toHaveAttribute('aria-label','Reduced motion is enabled in your system settings');
  const result = await new AxeBuilder({page}).withTags(['wcag2a','wcag2aa','wcag21aa','wcag22aa']).analyze();
  expect(result.violations.filter(({impact})=>['serious','critical'].includes(impact))).toEqual([]);
});

test('both locales keep secondary pages and their language links inside a 320 px viewport at 200% text', async ({ page }) => {
  await page.setViewportSize({width:320,height:900});
  for (const prefix of ['', '/en']) for (const file of ['privacy.html','404.html']) {
    await ready(page, `${prefix}/${file}?qa-theme=dark`);
    await page.evaluate(() => {document.documentElement.style.fontSize='200%';});
    await expect.poll(() => page.locator('[data-locale-switch]').evaluate(el=>parseFloat(getComputedStyle(el).fontSize))).toBeGreaterThanOrEqual(24);
    const geometry = await page.locator('.privacy-document').evaluate(card => {
      const bounds = card.getBoundingClientRect();
      const outside = [];
      for (const el of card.querySelectorAll('h1,h2,p,a')) {
        const range = document.createRange(); range.selectNodeContents(el);
        for (const rect of range.getClientRects()) if(rect.left<bounds.left-1 || rect.right>bounds.right+1) outside.push(el.textContent.trim());
      }
      return { outside:[...new Set(outside)], scroll:document.documentElement.scrollWidth, viewport:innerWidth };
    });
    expect(geometry.outside, `${prefix}/${file}`).toEqual([]);
    expect(geometry.scroll).toBe(geometry.viewport);
    const link=page.locator('[data-locale-switch]');
    const languageName = prefix ? 'Русский' : 'English';
    await expect(link).toHaveText(languageName);
    await expect(link).toHaveAccessibleName(languageName);
    await link.scrollIntoViewIfNeeded();
    const target = await link.boundingBox();
    expect(target.width).toBeGreaterThanOrEqual(44);
    expect(target.height).toBeGreaterThanOrEqual(44);
    if (file === 'privacy.html') {
      const back = await page.locator('.privacy-document__back').boundingBox();
      expect(Math.abs(back.y - target.y)).toBeLessThanOrEqual(1);
    } else {
      await expect(page.locator('.privacy-document__header').getByRole('link')).toHaveCount(1);
      const home = page.locator(`a[href="${prefix ? '/en/' : '/'}"]`);
      await expect(home).toHaveCount(1);
      const homeTarget = await home.boundingBox();
      expect(homeTarget.width).toBeGreaterThanOrEqual(44);
      expect(homeTarget.height).toBeGreaterThanOrEqual(44);
    }
    await link.click();
    await expect(page.locator('html')).toHaveAttribute('lang',prefix?'ru':'en');
    await expect(page.locator('h1')).toHaveText(file==='privacy.html'?(prefix?/^Конфиден\u00adциаль\u00adность$/: 'Privacy'):(prefix?'Страница не найдена':'Page not found'));
    if(file==='privacy.html') await expect(page.locator('.privacy-document__settings')).toHaveAttribute('href',prefix?'index.html#privacy-settings':'/en/#privacy-settings');
  }
});

test('a missing English address uses the translated 404 and returns to the English home page', async ({ page }) => {
  const html = await readFile(new URL('../../404.html',import.meta.url),'utf8');
  await page.route('**/en/missing-page', route=>route.fulfill({status:404,contentType:'text/html',body:html}));
  const response = await page.goto('/en/missing-page');
  expect(response.status()).toBe(404);
  await expect(page.locator('html')).toHaveAttribute('lang','en');
  await expect(page.locator('h1')).toHaveText('Page not found');
  await expect(page).toHaveTitle('Page not found — HERMAN & CO');
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content','noindex,follow');
  const header = page.locator('.privacy-document__header');
  await expect(header.getByRole('link')).toHaveCount(1);
  await expect(header.getByRole('link',{name:'Русский',exact:true})).toHaveAttribute('href','/404.html');
  await expect(page.locator('a[href="/en/"]')).toHaveCount(1);
  await page.getByRole('link',{name:'Return to home page',exact:true}).click();
  await expect(page).toHaveURL(/\/en\/$/);
  await expect(page.locator('html')).toHaveAttribute('lang','en');
});
