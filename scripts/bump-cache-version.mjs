import { readFile, writeFile } from 'node:fs/promises';
import { build } from './build-locales.mjs';

const version = process.argv[2] || new Date().toISOString()
  .slice(0, 16)
  .replace(/[-:T]/g, '');

const edits = [
  {
    file: 'index.html',
    replacements: [
      [/styles\.css\?v=[^"']+/g, `styles.css?v=${version}`],
      [/script\.js\?v=[^"']+/g, `script.js?v=${version}`],
    ],
  },
  {
    file: 'privacy.html',
    replacements: [
      [/styles\.css\?v=[^"']+/g, `styles.css?v=${version}`],
      [/assets\/document-page\.mjs\?v=[^"']+/g, `assets/document-page.mjs?v=${version}`],
    ],
  },
  {
    file: '404.html',
    replacements: [
      [/styles\.css\?v=[^"']+/g, `styles.css?v=${version}`],
      [/assets\/document-page\.mjs\?v=[^"']+/g, `assets/document-page.mjs?v=${version}`],
    ],
  },
  {
    file: 'script.js',
    replacements: [
      [/assets\/locale\.mjs\?v=[^"']+/g, `assets/locale.mjs?v=${version}`],
      [/assets\/panel-navigation\.mjs\?v=[^"']+/g, `assets/panel-navigation.mjs?v=${version}`],
      [/assets\/stage-video\.mjs\?v=[^"']+/g, `assets/stage-video.mjs?v=${version}`],
    ],
  },
  {
    file: 'assets/document-page.mjs',
    replacements: [
      [/locale\.mjs\?v=[^"']+/g, `locale.mjs?v=${version}`],
      [/stage-video\.mjs\?v=[^"']+/g, `stage-video.mjs?v=${version}`],
    ],
  },
  {
    file: 'assets/locale.mjs',
    replacements: [[/locales\/en\.mjs\?v=[^"']+/g, `locales/en.mjs?v=${version}`]],
  },
];

for (const { file, replacements } of edits) {
  let source = await readFile(file, 'utf8');
  for (const [pattern, replacement] of replacements) source = source.replace(pattern, replacement);
  await writeFile(file, source);
}

await build();
console.log(`Cache version set to ${version}; English pages regenerated.`);
