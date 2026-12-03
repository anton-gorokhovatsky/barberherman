import english from './locales/en.mjs?v=20261203-document-surfaces';

export const pageRoutes = Object.freeze({
  home: { ru: '/', en: '/en/' },
  privacy: { ru: '/privacy.html', en: '/en/privacy.html' },
  notFound: { ru: '/404.html', en: '/en/404.html' },
});

export function normalizeMessage(value) {
  return String(value).replace(/\u00ad/g, '').replace(/\s+/g, ' ').trim();
}

export function translate(message, locale, values = {}) {
  const template = locale === 'en' ? (english[normalizeMessage(message)] ?? message) : message;
  return template.replace(/\{(\w+)\}/g, (match, key) => Object.hasOwn(values, key) ? String(values[key]) : match);
}

export function getLocale() {
  return typeof document !== 'undefined' && document.documentElement.lang === 'en' ? 'en' : 'ru';
}

export function t(message, values) {
  return translate(message, getLocale(), values);
}

export function localeDestination(pathname, locale, page = '') {
  const kind = page === '404' || /\/404\.html$/.test(pathname) ? 'notFound'
    : /\/privacy\.html$/.test(pathname) ? 'privacy' : 'home';
  return pageRoutes[kind][locale];
}

export function russianLocaleSwitch(format) {
  if (format === 'name') return { text: 'Русский', ariaLabel: null };
  return { text: 'RU', ariaLabel: 'Читать сайт на русском' };
}

export function syncLocaleLinks() {
  const current = new URL(location.href);
  for (const link of document.querySelectorAll('[data-locale-switch]')) {
    const target = new URL(localeDestination(current.pathname, link.hreflang, document.documentElement.dataset.page), current);
    target.search = current.search;
    target.hash = current.hash;
    link.href = `${target.pathname}${target.search}${target.hash}`;
  }
}

function localizeNotFound() {
  // GitHub Pages serves the root 404 document for missing paths in every locale.
  // Explicit /en/404.html is also pre-rendered; unknown /en/... paths use this
  // small enhancement while keeping the requested address and HTTP 404 status.
  if (document.documentElement.dataset.page !== '404' || !location.pathname.startsWith('/en/')) return;
  document.documentElement.lang = 'en';
  const walker = document.createTreeWalker(document.documentElement, NodeFilter.SHOW_TEXT);
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    if (node.parentElement.closest('script, style')) continue;
    const value = english[normalizeMessage(node.textContent)];
    if (value) {
      const [, before, , after] = node.textContent.match(/^(\s*)([\s\S]*?)(\s*)$/);
      node.textContent = `${before}${value}${after}`;
    }
  }
  for (const node of document.querySelectorAll('[aria-label], [title]')) {
    for (const name of ['aria-label', 'title']) {
      if (node.hasAttribute(name)) node.setAttribute(name, t(node.getAttribute(name)));
    }
  }
  for (const link of document.querySelectorAll('a[href="/"]')) link.href = '/en/';
  const languageLink = document.querySelector('[data-locale-switch]');
  if (languageLink) {
    const { text, ariaLabel } = russianLocaleSwitch(languageLink.dataset.localeSwitch);
    languageLink.lang = 'ru';
    languageLink.hreflang = 'ru';
    languageLink.textContent = text;
    if (ariaLabel) languageLink.setAttribute('aria-label', ariaLabel);
    else languageLink.removeAttribute('aria-label');
  }
}

if (typeof document !== 'undefined') {
  localizeNotFound();
  syncLocaleLinks();
  addEventListener('hashchange', syncLocaleLinks);
  addEventListener('popstate', syncLocaleLinks);
}
