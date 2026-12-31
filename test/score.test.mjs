import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { card } from '../skills/unfuck/scripts/lib/card.mjs';
import { BINS } from '../skills/unfuck/scripts/lib/card-art.mjs';
import { scan } from '../skills/unfuck/scripts/lib/scan.mjs';
import { scoreText } from '../skills/unfuck/scripts/lib/roast.mjs';
import { level } from '../skills/unfuck/scripts/lib/words.mjs';
import { project, ROOT } from './helpers.mjs';

const find = (result, id) => result.signals.find((s) => s.id === id);
const block = Array.from({ length: 9 }, (_, i) => `  const value${i} = readTheThing(source, ${i});`).join('\n');

test('the caps add up to 100, and an empty project scores 0', (t) => {
  const result = scan(project(t, { 'README.md': '# hi\n' }).dir);
  assert.equal(result.signals.reduce((n, s) => n + s.most, 0), 100);
  assert.equal(result.score, 0);
});

test('each kind of mess is found where it is', (t) => {
  const key = 'sk_live_' + 'a1B2c3D4e5F6g7H8';
  const result = scan(project(t, {
    'package.json': { dependencies: { axios: '1', got: '1', moment: '1', leftpad: '1' } },
    'index.js': `import './a.js';\nimport './b.js';\nimport axios from 'axios';\nimport got from 'got';\nimport moment from 'moment';\nconst key = '${key}';\ntry { go(); } catch (e) {}\ntry { go(); } catch { /* fine without it */ }\nconsole.log('here');\n// In a real app you would check this\n`,
    'a.js': `export function formatPrice(x) {\n${block}\n}\n`,
    'b.js': `export const formatPrice = (x) => {\n${block}\n};\n// const old = 1;\n// if (old) {\n//   go(old);\n// }\n// stop(old);\n`,
    'helpers-old.js': 'export const x = 1;\n',
    'only-helpers-old-used-me.js': 'export const y = 1;\n',
    'FIX_SUMMARY.md': '# Done!\n',
    '.env': 'STRIPE_SECRET_KEY=abcdefgh12345\n',
  }).dir);
  assert.ok(find(result, 'copy-paste').count >= 9);
  assert.equal(find(result, 'reinvented').top[0].name, 'formatPrice');
  assert.deepEqual(find(result, 'dead').top.map((f) => f.file).sort(), ['helpers-old.js', 'only-helpers-old-used-me.js']);
  assert.equal(find(result, 'graveyard').top[0].file, 'helpers-old.js');
  assert.equal(find(result, 'swallowed').count, 1, 'a catch that explains itself does not count');
  assert.deepEqual(find(result, 'crowded').top[0].packages, ['axios', 'got']);
  assert.deepEqual(find(result, 'unused').top.map((u) => u.name), ['leftpad']);
  assert.equal(find(result, 'leftovers').count, 1);
  assert.equal(find(result, 'logs').count, 1);
  assert.equal(find(result, 'commented').count, 5);
  assert.equal(find(result, 'droppings').count, 1);
  assert.equal(find(result, 'secrets').count, 2);
  const text = scoreText(result, { all: true }) + JSON.stringify(result);
  assert.ok(!text.includes(key) && !text.includes('abcdefgh12345'), 'a secret is never printed');
});

test('a file reached only by a chain of dead files is dead, one named in a string is not', (t) => {
  const result = scan(project(t, { 'index.js': 'load("./plugins/" + "sparkle");\n', 'one-a.js': 'import "./one-b.js";\n', 'one-b.js': 'export {};\n', 'lib/sparkle.js': 'export {};\n' }).dir);
  assert.deepEqual(find(result, 'dead').top.map((f) => f.file).sort(), ['one-a.js', 'one-b.js']);
});

test('a folder loaded by a computed name is alive, a backup in a routes folder is not', (t) => {
  const result = scan(project(t, { 'index.js': "import('./exporters/' + kind + '.js');\nimport(`./themes/${name}.js`);\n", 'exporters/pdf.js': 'export {};\n', 'themes/dark.js': 'export {};\n', 'routes/users.js': 'export {};\n', 'routes/users-old.js': 'export {};\n', 'public/shop-backup.js': 'go();\n' }).dir);
  assert.deepEqual(find(result, 'dead').top.map((f) => f.file).sort(), ['public/shop-backup.js', 'routes/users-old.js']);
});

test('a star keeps a folder alive only in a call that loads files', (t) => {
  const result = scan(project(t, { 'index.js': "const all = import.meta.glob('./widgets/*.js');\n", 'tailwind.config.js': "module.exports = { content: ['./parts/**/*.js', './widgets/**/*.js'] };\n", 'widgets/clock.js': 'export {};\n', 'parts/slider.js': 'export {};\n' }).dir);
  assert.deepEqual(find(result, 'dead').top.map((f) => f.file), ['parts/slider.js']);
});

test('the card shows the score, the picture for its level and nothing about the project', () => {
  for (const [score, n] of [[0, 0], [9, 0], [10, 1], [44, 2], [45, 3], [75, 4], [85, 5], [100, 5]]) {
    const svg = card({ before: score, signals: [] });
    assert.ok(svg.includes(BINS[n]), `${score} shows picture ${n}`);
    assert.equal(svg.split('data:image/png').length, 2);
    assert.match(svg, new RegExp(`How fucked am I\\?: ${score} out of 100`));
    assert.doesNotMatch(svg, /NaN|undefined|null/);
  }
  const { signals } = scan(path.join(ROOT, 'examples/shitshow'));
  const svg = card({ before: 75, signals });
  assert.match(svg, /Copy-pasted lines: 295/);
  assert.doesNotMatch(svg, /shitshow|payInvoice|app-backup/);
  const done = card({ before: 75, after: 13, removed: 477, flows: 16 });
  assert.ok(done.includes(BINS[4]) && done.includes(BINS[1]));
});

test('the shitshow is properly bad, and this tool is not', () => {
  assert.ok(scan(path.join(ROOT, 'examples/shitshow')).score >= 65);
  assert.ok(scan(path.join(ROOT, 'skills/unfuck')).score < 25);
});

test('what nobody gives a fuck about stays out of the score, and leaked keys do not', (t) => {
  const key = 'sk_live_' + 'a1B2c3D4e5F6g7H8';
  const mess = `export function formatPrice(x) {\n${block}\n}\ntry { go(); } catch (e) {}\n`;
  const files = { 'index.js': "import './lib/a.js';\n", 'lib/a.js': mess, 'assets/old/b-old.js': mess + `const key = '${key}';\n`, 'assets/old/deep/c.js': mess };
  const all = scan(project(t, files).dir);
  const some = scan(project(t, { ...files, '.unfuckignore': '# not this\n\nassets/*/  # nothing in the app loads these\n' }).dir);
  assert.ok(find(all, 'copy-paste').count && find(all, 'graveyard').count);
  for (const id of ['copy-paste', 'graveyard', 'dead', 'reinvented']) assert.equal(find(some, id).count, 0, id);
  assert.equal(find(some, 'swallowed').count, 1, 'lib/a.js still counts');
  assert.equal(find(some, 'secrets').count, 1);
  assert.deepEqual(some.leftOut, [{ path: 'assets/*/', reason: 'nothing in the app loads these', files: 2, usedBy: null }]);
  assert.match(scoreText(some), /assets\/\*\/ {2}2 files: nothing in the app loads these/);
});

test('a line in .unfuckignore that stopped being true is called out', (t) => {
  const { dir } = project(t, {
    'index.js': "import './lib/a.js';\nimport logo from './assets/logo.js';\n", 'lib/a.js': 'export {};\n', 'assets/logo.js': 'export {};\n', 'demo/x.js': 'export {};\n',
    'page.py': 'from tools.helper import x\n', 'tools/helper.py': 'x = 1\n',
    '.unfuckignore': 'gone/  # we had a demo here once\nassets  # only pictures in here\ntools/  # old experiments only\ndemo/  # nothing loads the demo\n',
  });
  const result = scan(dir);
  assert.deepEqual(result.leftOut.map((e) => [e.path, e.files, e.usedBy]), [['gone/', 0, null], ['assets', 1, { file: 'index.js', line: 2 }], ['tools/', 1, { file: 'page.py', line: 1 }], ['demo/', 1, null]]);
  assert.match(scoreText(result), /gone\/[^\n]*\n +That path is gone[\s\S]*index\.js:2 mentions it/);
});

test('.unfuckignore needs a reason, stays inside the project and cannot take everything', (t) => {
  const attempt = (line) => scan(project(t, { 'a.js': 'go();\n', '.unfuckignore': line + '\n' }).dir);
  assert.throws(() => attempt('a.js'), /does not say why/);
  assert.throws(() => attempt('a.js # meh'), /does not say why/);
  for (const line of ['*  # all of it is awful', './  # all of it is awful', '../other/  # all of it is awful', '!a.js  # all of it is awful']) assert.throws(() => attempt(line), /never the whole thing/, line);
  assert.match(scoreText(attempt('a.js  # the only file there is')), /left out all of the code/);
});

test('the README tells the truth about how fucked this repo is', () => {
  const { score, lines } = scan(ROOT);
  const read = (file) => fs.readFileSync(path.join(ROOT, file), 'utf8');
  assert.match(read('README.md'), new RegExp(`\\*\\*${score} out of 100\\. ${level(score)}\\.`));
  assert.ok(read('docs/score.md').includes(`(../.unfuckignore) | ${lines.toLocaleString('en-US')} | ${score} |`), `docs/score.md should say ${lines} lines, ${score}`);
});
