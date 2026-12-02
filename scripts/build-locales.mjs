import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import english from '../assets/locales/en.mjs';
import { normalizeMessage, pageRoutes, russianLocaleSwitch } from '../assets/locale.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const namedEntities = { amp:'&', quot:'"', apos:"'", lt:'<', gt:'>', nbsp:'\u00a0', shy:'\u00ad', ndash:'–', mdash:'—', copy:'©' };
export const decode = value => value.replace(/&(#x[\da-f]+|#\d+|\w+);/gi, (whole, entity) => {
  if (entity.startsWith('#')) return String.fromCodePoint(Number.parseInt(entity.slice(entity[1].toLowerCase() === 'x' ? 2 : 1), entity[1].toLowerCase() === 'x' ? 16 : 10));
  return namedEntities[entity] ?? whole;
});
const escape = value => value.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
const cyrillic = /[А-Яа-яЁё]/;
const englishShareImage = 'https://barberherman.ru/assets/social-share-en.jpg?v=20261202-1';

export function translateText(raw) {
  const decoded = decode(raw);
  const key = normalizeMessage(decoded);
  const translated = english[key];
  if (translated === undefined) {
    if (cyrillic.test(key)) throw new Error(`Missing English translation: ${JSON.stringify(key)}`);
    return raw;
  }
  const [, before, , after] = decoded.match(/^(\s*)([\s\S]*?)(\s*)$/);
  return `${before}${escape(translated)}${after}`;
}

function localReference(value) {
  if (/^(assets\/|styles\.css|script\.js)/.test(value)) return `/${value}`;
  if (/^(?:\.\/)?index\.html(?=[?#]|$)/.test(value)) return value.replace(/^(?:\.\/)?index\.html/, '/en/');
  if (/^(?:\.\/)?privacy\.html(?=[?#]|$)/.test(value)) return value.replace(/^(?:\.\/)?privacy\.html/, '/en/privacy.html');
  if (value === '/') return '/en/';
  return value;
}

export function buildEnglish(source, page) {
  // Tokenize controlled HTML templates, leaving scripts/styles and SVG markup
  // intact. Only text nodes and human-facing attributes are translated.
  let result = source.replace(/<!--[\s\S]*?-->|<script\b[^>]*>[\s\S]*?<\/script\s*>|<style\b[^>]*>[\s\S]*?<\/style\s*>|<[^>]+>|[^<]+/gi, token => {
    if (token.startsWith('<!--') || /^<style\b/i.test(token)) return token;
    if (/^<script\b/i.test(token)) {
      if (!/application\/ld\+json/i.test(token)) return token.replace(/\bsrc="([^"]+)"/, (_, value) => `src="${localReference(value)}"`);
      return token.replace(/>([\s\S]*?)<\/script/i, (_, data) => {
        const translated = JSON.parse(data, (key, value) => {
          if (typeof value !== 'string') return value;
          const entry = english[normalizeMessage(value)];
          if (entry !== undefined) return entry;
          if (cyrillic.test(value)) throw new Error(`Missing English structured-data translation: ${value}`);
          return value;
        });
        if (translated.url === 'https://barberherman.ru/') translated.url = 'https://barberherman.ru/en/';
        return `>\n${JSON.stringify(translated, null, 2)}\n</script`;
      });
    }
    if (!token.startsWith('<')) return translateText(token);
    return token.replace(/\b([\w-]+)="([^"]*)"/g, (whole, name, value) => {
      if (['aria-label','aria-description','aria-roledescription','aria-valuetext','title','alt'].includes(name)) return `${name}="${translateText(value)}"`;
      if (name === 'content' && cyrillic.test(decode(value))) return `${name}="${translateText(value)}"`;
      if (name === 'lang' && /^<html\b/.test(token)) return 'lang="en"';
      if (['src','href','poster','data-src','data-featured-src'].includes(name)) return `${name}="${localReference(value)}"`;
      if (['srcset','data-srcset'].includes(name)) return `${name}="${value.replace(/(^|,\s*)(assets\/)/g,'$1/$2')}"`;
      return whole;
    });
  });
  result = result.replace(/content="ru_RU"/, 'content="en_GB"');
  result = result.replace(/(<meta (?:property="og:image(?::secure_url)?"|name="twitter:image") content=")[^"]+/g, `$1${englishShareImage}`);
  const publicURL = `https://barberherman.ru${pageRoutes[page].en}`;
  result = result.replace(/(<link rel="canonical" href=")[^"]+/, `$1${publicURL}`)
    .replace(/(<meta property="og:url" content=")[^"]+/, `$1${publicURL}`);
  // Alternate URLs describe the same document, rather than rewriting the RU URL.
  result = result.replace(/(<link rel="alternate" hreflang="ru" href=")[^"]+/, `$1https://barberherman.ru${pageRoutes[page].ru}`)
    .replace(/(<link rel="alternate" hreflang="x-default" href=")[^"]+/, `$1https://barberherman.ru${pageRoutes[page].ru}`);
  result = result.replace(/(<a\b[^>]*\bdata-locale-switch\b[^>]*>)[\s\S]*?<\/a>/, (whole, start) => {
    const format = start.match(/\bdata-locale-switch="([^"]*)"/)?.[1];
    const { text, ariaLabel } = russianLocaleSwitch(format);
    start = start.replace(/href="[^"]*"/, `href="${pageRoutes[page].ru}"`)
      .replace(/hreflang="en"/, 'hreflang="ru"').replace(/lang="en"/, 'lang="ru"')
      .replace(/\saria-label="[^"]*"/, '');
    if (ariaLabel) start = start.replace(/>$/, ` aria-label="${escape(ariaLabel)}">`);
    return `${start}${escape(text)}</a>`;
  });
  return result;
}

export async function build({ check = false } = {}) {
  const files = [['index.html','home'],['privacy.html','privacy'],['404.html','notFound']];
  await mkdir(path.join(root,'en'), { recursive:true });
  for (const [file, page] of files) {
    const source = await readFile(path.join(root,file),'utf8');
    const output = buildEnglish(source,page);
    const destination = path.join(root,'en',file);
    if (check) {
      const saved = await readFile(destination,'utf8').catch(()=> '');
      if (saved !== output) throw new Error(`${path.relative(root,destination)} is stale. Run pnpm build:locales.`);
    } else await writeFile(destination,output);
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  await build({check:process.argv.includes('--check')});
  console.log(process.argv.includes('--check') ? 'English pages match the shared source and translations.' : 'Generated English home, privacy and 404 pages.');
}
