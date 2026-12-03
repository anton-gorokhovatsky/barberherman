import assert from 'node:assert/strict';
import { readFile, access } from 'node:fs/promises';
import { test } from 'node:test';
import english from '../assets/locales/en.mjs';
import { translate, normalizeMessage, localeDestination } from '../assets/locale.mjs';
import { build, buildEnglish } from '../scripts/build-locales.mjs';

const read = file => readFile(new URL(`../${file}`, import.meta.url), 'utf8');

test('English HTML is reproducible and stale or untranslated content cannot ship', async () => {
  await build({check:true});
  const source = await read('index.html');
  assert.throws(() => buildEnglish(source.replace('К основному содержанию','Новая непереведённая подпись'), 'home'), /Missing English translation/);
});

test('English pages have translated content, stable destinations and reciprocal language links', async () => {
  for (const [file, canonical] of [['index.html','/en/'],['privacy.html','/en/privacy.html'],['404.html',null]]) {
    const html = await read(`en/${file}`);
    assert.match(html, /<html\s[^>]*lang="en"/);
    // The RU link names its destination in Russian, intentionally marked lang=ru.
    const content = html.replace(/<a\b[^>]*data-locale-switch[^>]*>[\s\S]*?<\/a>/g,'')
      .replace(/\sdata-metrika-label="[^"]*"/g,'');
    const untranslated = content.split('\n').filter(line => /[А-Яа-яЁё]/.test(line));
    assert.deepEqual(untranslated, [], `${file} contains untranslated visitor-facing text`);
    assert.match(html, /data-locale-switch[^>]*hreflang="ru"[^>]*lang="ru"/);
    assert.match(html, /class="skip-link" href="#content">Skip to main content/);
    if(canonical) {
      assert(html.includes(`<link rel="canonical" href="https://barberherman.ru${canonical}">`));
      for (const language of ['ru','en','x-default']) assert(html.includes(`hreflang="${language}"`));
    } else assert.match(html, /name="robots" content="noindex,follow"/);
    for (const ref of html.matchAll(/(?:src|href|poster|data-src|data-featured-src)="(\/(?:assets\/|styles\.css|script\.js)[^"?#]*)/g)) {
      await access(new URL(`..${ref[1]}`,import.meta.url));
    }
  }
});

test('live UI messages have authored translations and preserve Russian wording', async () => {
  const script=await read('script.js');
  for(const [,message] of script.matchAll(/\bt\('([^']+)'/g)) {
    assert(Object.hasOwn(english,normalizeMessage(message)), `Missing runtime message: ${message}`);
  }
  assert.equal(translate('Открыт раздел «{name}»','ru',{name:'Профиль'}),'Открыт раздел «Профиль»');
  assert.equal(translate('Открыт раздел «{name}»','en',{name:'Profile'}),'Profile opened');
  assert.equal(translate('Изображение {current} из {total}','en',{current:2,total:2}),'Image 2 of 2');
  assert.equal(translate('Меню возвращено в центр','en'),'Menu returned to the centre');
  assert.equal(translate('посетитель','en'),'visitor');
  assert.equal(translate('посетителей','en'),'visitors');
});

test('English share metadata uses the translated preview while Russian keeps its image',async()=>{
  const html=await read('en/index.html');
  const images=[...html.matchAll(/<meta (?:property="og:image(?::secure_url)?"|name="twitter:image") content="([^"]+)"/g)].map(([,url])=>url);
  assert.equal(images.length,3);
  for(const url of images) assert.match(url,/\/assets\/social-share-en\.jpg\?v=/);
  await access(new URL('../assets/social-share-en.jpg',import.meta.url));
  assert.match(await read('index.html'),/property="og:image" content="https:\/\/barberherman\.ru\/assets\/social-share\.jpg\?/);
});

test('locale routes preserve document identity and existing Russian addresses', () => {
  assert.equal(localeDestination('/index.html','en'),'/en/');
  assert.equal(localeDestination('/en/index.html','ru'),'/');
  assert.equal(localeDestination('/privacy.html','en'),'/en/privacy.html');
  assert.equal(localeDestination('/en/privacy.html','ru'),'/privacy.html');
  assert.equal(localeDestination('/en/missing-page','ru','404'),'/404.html');
});

test('translation and navigation imports share the HTML cache version',async()=>{
  const index=await read('index.html');
  const version=index.match(/styles\.css\?v=([^"']+)/)[1];
  const script=await read('script.js');
  const locale=await read('assets/locale.mjs');
  const documentPage=await read('assets/document-page.mjs');
  assert(script.includes(`assets/locale.mjs?v=${version}`));
  assert(script.includes(`assets/panel-navigation.mjs?v=${version}`));
  assert(script.includes(`assets/stage-video.mjs?v=${version}`));
  assert(locale.includes(`locales/en.mjs?v=${version}`));
  assert(documentPage.includes(`./locale.mjs?v=${version}`));
  assert(documentPage.includes(`./stage-video.mjs?v=${version}`));
  for (const source of [await read('privacy.html'), await read('404.html')]) {
    assert(source.includes(`assets/document-page.mjs?v=${version}`));
  }
});
