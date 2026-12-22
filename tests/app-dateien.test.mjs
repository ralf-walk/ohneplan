/* Prüft ohne Browser, ob alle Dateien der Web-App zusammenpassen. Aufruf: node --test */
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { posix } from 'node:path';
import test from 'node:test';

const WEB = new URL('../web/', import.meta.url);
const read = (file) => readFileSync(new URL(file, WEB), 'utf8');
const list = (dir) =>
  readdirSync(new URL(dir + '/', WEB), { withFileTypes: true }).flatMap((f) =>
    f.isDirectory() ? list(`${dir}/${f.name}`) : [`${dir}/${f.name}`],
  );
const matches = (text, pattern) => [...text.matchAll(pattern)].map((m) => m[1]).sort();

const modules = list('js').sort();
const styles = list('css').sort();
const html = read('index.html');

test('index.html lädt jedes Modul vor', () => {
  assert.deepEqual(matches(html, /rel="modulepreload" href="([^"]+)"/g), modules);
});

test('index.html bindet jede CSS-Datei ein', () => {
  assert.deepEqual(matches(html, /rel="stylesheet" href="([^"]+)"/g), styles);
});

test('sw.js hält alle Module und CSS-Dateien offline bereit', () => {
  const shell = matches(read('sw.js').match(/const SHELL = \[([\s\S]*?)\];/)[1], /'([^']+)'/g);
  assert.deepEqual(
    shell.filter((f) => /^(js|css)\//.test(f)),
    [...modules, ...styles].sort(),
  );
  for (const file of shell) if (file !== './') assert.doesNotThrow(() => read(file), file);
});

test('jeder Import zeigt auf einen vorhandenen Export', () => {
  for (const file of modules) {
    for (const [, names, target] of read(file).matchAll(/import \{([^}]*)\} from '([^']+)'/g)) {
      const source = read(posix.join(posix.dirname(file), target));
      const exported = matches(source, /^export (?:async )?(?:const|let|function) ([\w$]+)/gm);
      for (const name of names.split(',').map((n) => n.trim())) {
        if (name) assert.ok(exported.includes(name), `${file}: ${name} fehlt in ${target}`);
      }
    }
  }
});
