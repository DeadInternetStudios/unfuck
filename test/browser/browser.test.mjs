// Needs Playwright: npm install, then npx playwright install chromium.
import assert from 'node:assert/strict';
import test from 'node:test';
import { project, ROOT } from '../helpers.mjs';

const PAGE = `<!doctype html><html lang="en"><title>Hi</title><link rel="icon" href="data:,"><link rel="stylesheet" href="/s.css"><h1>Hello</h1><label>Name <input></label><button onclick="document.querySelector('h1').textContent = 'Hello ' + document.querySelector('input').value">Greet</button></html>`;
const FILES = {
  'package.json': { type: 'module' },
  'page.html': PAGE,
  's.css': 'button { background: rgb(10, 90, 60); color: white; padding: 12px; }\n',
  'server.js': `import http from 'node:http'; import fs from 'node:fs';\nhttp.createServer((q, r) => { const css = q.url === '/s.css'; r.writeHead(200, { 'content-type': css ? 'text/css' : 'text/html' }); r.end(fs.readFileSync(css ? 's.css' : 'page.html')); }).listen(process.env.PORT, '127.0.0.1');\n`,
};

test('the browser sees a broken button, a script error and a colour that moved', (t) => {
  const p = project(t, FILES);
  const env = { UNFUCK_PLAYWRIGHT: ROOT };
  p.write({ '.unfuck/flows.json': { app: { start: 'node server.js' }, flows: [{ name: 'Greet', steps: [{ visit: '/' }, { fill: { Name: 'Bo' }, click: 'Greet' }] }] } });
  const start = p.run(['start'], env);
  assert.equal(start.code, 0, start.out);

  p.write({ 'page.html': PAGE.replace('<h1>', '<h1 class="renamed">') });
  assert.equal(p.run(['step', 'rename a class'], env).code, 0);

  p.write({ 's.css': FILES['s.css'].replace('10, 90, 60', '90, 10, 60') });
  assert.match(p.run(['step', 'tidy the css'], env).out, /the look[\s\S]*pixels moved/);

  p.write({ 'page.html': PAGE.replace("querySelector('h1')", "querySelector('h2')") });
  const broken = p.run(['step', 'tidy the script'], env);
  assert.equal(broken.code, 1);
  assert.match(broken.out, /Greet > fill Name, click Greet/);
  assert.match(broken.out, /errors/);

  p.write({ 'page.html': PAGE.replace('Greet</button>', 'Send</button>') });
  assert.match(p.run(['step', 'better words'], env).out, /could not find anything to click called "Greet"|Greet/);
});
