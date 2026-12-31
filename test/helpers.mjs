import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

export const ROOT = path.resolve(import.meta.dirname, '..');
export const CLI = path.join(ROOT, 'skills/unfuck/scripts/unfuck.mjs');

// Identity and hooks from the machine running the tests stay out of the test repos.
const ENV = { ...process.env, GIT_AUTHOR_NAME: 'T', GIT_AUTHOR_EMAIL: 't@example.com', GIT_COMMITTER_NAME: 'T', GIT_COMMITTER_EMAIL: 't@example.com', GIT_CONFIG_GLOBAL: path.join(os.tmpdir(), 'no-such-gitconfig'), GIT_CONFIG_NOSYSTEM: '1', UNFUCK_BOSS: '' };

export function project(t, files, { commit = true } = {}) {
  const dir = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'unfuck-test-')));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 }));
  const write = (more) => { for (const [file, text] of Object.entries(more)) { fs.mkdirSync(path.dirname(path.join(dir, file)), { recursive: true }); fs.writeFileSync(path.join(dir, file), typeof text === 'string' ? text : JSON.stringify(text, null, 2)); } };
  write(files);
  const git = (...args) => { const r = spawnSync('git', args, { cwd: dir, env: ENV, encoding: 'utf8' }); if (r.status !== 0) throw new Error(r.stderr); return r.stdout.trim(); };
  if (commit) { git('init', '-q', '-b', 'main'); git('config', 'core.autocrlf', 'false'); git('add', '-A'); git('commit', '-qm', 'base'); }
  const run = (args, env = {}) => { const r = spawnSync(process.execPath, [CLI, ...args], { cwd: dir, env: { ...ENV, ...env }, encoding: 'utf8' }); return { code: r.status, out: r.stdout + r.stderr }; };
  return { dir, write, git, run, read: (file) => fs.readFileSync(path.join(dir, file), 'utf8'), has: (file) => fs.existsSync(path.join(dir, file)) };
}

export const SHOP = {
  'server.js': `
import http from 'node:http';
import fs from 'node:fs';
import { total } from './total.js';
http.createServer((req, res) => {
  const json = (status, data) => { res.writeHead(status, { 'content-type': 'application/json' }); res.end(JSON.stringify(data)); };
  if (req.url === '/total') return json(200, { total: total([19.99, 5]), id: Math.random().toString(36), at: new Date() });
  if (req.url === '/write') { fs.writeFileSync('data.txt', 'x'); return json(200, { ok: true }); }
  if (req.url === '/env') return json(200, { db: process.env.DATABASE_URL ?? null, dotenv: fs.existsSync('.env') });
  if (req.url === '/secret') {
    if (req.headers.authorization !== 'Bearer yes') return json(401, { error: 'no' });
    return json(200, { gold: true });
  }
  json(404, { error: 'not found' });
}).listen(process.env.PORT, '127.0.0.1');
`,
  'total.js': `
export function total(list) {
  let sum = 0;
  for (const n of list) sum = sum + n;
  return Math.round(sum * 100) / 100;
}
`,
  'utils-old.js': 'export const nope = 1;\n',
  '.gitignore': '.env\nnode_modules/\n',
  'package.json': { name: 'shop', type: 'module' },
};
export const FLOWS = { app: { start: 'node server.js' }, flows: [{ name: 'Add up', steps: [{ http: 'GET /total' }] }, { name: 'Get in', steps: [{ http: 'GET /secret' }, { http: 'GET /secret', headers: { authorization: 'Bearer yes' } }] }] };
