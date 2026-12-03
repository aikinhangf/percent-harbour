import { readFile, writeFile } from 'node:fs/promises';

const here = path => new URL(path, import.meta.url);
const source = path => readFile(here('./src/' + path), 'utf8');
const [template, css, math, art, game] = await Promise.all([
  source('template.html'), source('styles.css'), source('math.js'), source('art.js'), source('game.js')
]);
await writeFile(here('./index.html'), template
  .replace('/* CSS */', () => css)
  .replace('/* JS */', () => '"use strict";\n' + [math, art, game].join('\n')));
