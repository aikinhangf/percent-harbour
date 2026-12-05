import { readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

const here = path => new URL(path, import.meta.url);
const source = path => readFile(here('./src/' + path), 'utf8');
const [template, css, math, art, game, license, scene] = await Promise.all([
  source('template.html'), source('styles.css'), source('math.js'), source('art.js'), source('game.js'),
  readFile(here('./THREE-LICENSE.txt'), 'utf8'),
  build({
    entryPoints: [fileURLToPath(here('./src/scene3d.js'))],
    bundle: true, write: false, format: 'iife', globalName: 'Harbour3D',
    minify: true, target: ['safari16', 'chrome105'], legalComments: 'inline'
  })
]);
const script = [scene.outputFiles[0].text, math, art, game].join('\n').replace(/[ 	]+$/gm, '');
await writeFile(here('./index.html'), template
  .replace('/* CSS */', () => css)
  .replace('/* JS */', () => '"use strict";\n/*\n' + license + '\n*/\n' + script.replace(/<\/script/gi, '<\\/script')));
