import { spawn, spawnSync } from 'node:child_process';
import net from 'node:net';
import { Oops } from './words.mjs';

const WIN = process.platform === 'win32';
const KEEP = ['PATH', 'Path', 'HOME', 'USERPROFILE', 'SystemRoot', 'SYSTEMROOT', 'ComSpec', 'PATHEXT', 'APPDATA', 'LOCALAPPDATA', 'ProgramFiles', 'TMPDIR', 'TEMP', 'TMP', 'LANG', 'SHELL', 'USER', 'LOGNAME'];

export const freePort = () => new Promise((resolve, reject) => {
  const server = net.createServer().once('error', reject);
  server.listen(0, '127.0.0.1', () => { const { port } = server.address(); server.close(() => resolve(port)); });
});

// The app does not inherit your shell's variables, so a DATABASE_URL exported last Tuesday cannot send test signups to production.
export function makeEnv(extra = {}, port = '') {
  const env = {};
  for (const name of KEEP) if (process.env[name] !== undefined) env[name] = process.env[name];
  Object.assign(env, { TZ: 'UTC', NO_COLOR: '1', FORCE_COLOR: '0' }, port ? { PORT: String(port) } : {});
  for (const [name, value] of Object.entries(extra)) env[name] = String(value).replaceAll('{port}', port);
  return env;
}

// The app and whatever it started. On the way out of the process there is no time to be polite.
function kill(child, signal) {
  if (!child.pid) return;
  if (WIN) { spawnSync('taskkill', ['/pid', String(child.pid), '/T', '/F'], { stdio: 'ignore' }); return; }
  try { process.kill(-child.pid, signal); } catch { /* already gone */ }
}
async function stopTree(child) {
  const gone = child.exitCode !== null || child.signalCode !== null ? null : new Promise((resolve) => child.once('exit', resolve));
  kill(child, 'SIGTERM');
  await Promise.race([gone, new Promise((resolve) => setTimeout(resolve, 2000).unref())]);
  kill(child, 'SIGKILL');
}

export function runCommand(command, { cwd, env, input, timeout = 120_000 }) {
  return new Promise((resolve) => {
    const child = spawn(command, { cwd, env, shell: true, detached: !WIN, stdio: ['pipe', 'pipe', 'pipe'] });
    let stdout = '';
    let stderr = '';
    let late = false;
    child.stdout.on('data', (d) => { stdout += d; });
    child.stderr.on('data', (d) => { stderr += d; });
    child.stdin.on('error', () => {});
    child.stdin.end(input ?? '');
    const timer = setTimeout(() => { late = true; kill(child, 'SIGKILL'); }, timeout);
    child.on('error', (error) => { stderr += error.message; });
    child.on('close', (code) => { clearTimeout(timer); resolve({ code: late ? 'timed out' : code, stdout, stderr }); });
  });
}

export class WontStart extends Oops {}

export async function startApp(app, cwd) {
  const port = await freePort();
  const fill = (text) => text.replaceAll('{port}', port);
  const env = makeEnv(app.env, port);
  for (const command of app.setup ?? []) {
    const done = await runCommand(fill(command), { cwd, env, timeout: (app.timeout ?? 60) * 5000 });
    if (done.code !== 0) throw new WontStart(`The setup command failed: ${command}\n${(done.stderr || done.stdout).trim().slice(-1500)}`);
  }
  if (!app.start) return { url: null, env, async stop() {} };
  const url = fill(app.url ?? 'http://127.0.0.1:{port}').replace(/\/$/, '');
  if (!['localhost', '127.0.0.1', '[::1]'].includes(new URL(url).hostname)) throw new Oops(`"url" is ${url}. I only touch apps running on this machine. Pointing this at a live site is how you fuck up a live site.`);
  const child = spawn(fill(app.start), { cwd, env, shell: true, detached: !WIN, stdio: ['ignore', 'pipe', 'pipe'] });
  let log = '';
  let exited = null;
  const keep = (d) => { log = (log + d).slice(-6000); };
  child.stdout.on('data', keep);
  child.stderr.on('data', keep);
  child.on('error', (error) => { exited = error.message; });
  child.on('exit', (code, signal) => { exited = code ?? signal; });
  const last = () => kill(child, 'SIGKILL');
  process.once('exit', last);
  const stop = async () => { process.removeListener('exit', last); await stopTree(child); };
  const until = Date.now() + (app.timeout ?? 60) * 1000;
  for (;;) {
    if (exited !== null) { await stop(); throw new WontStart(`The app quit before it answered (${exited}). It said:\n${log.trim().slice(-1500)}`); }
    try { await (await fetch(url + (app.ready ?? '/'), { redirect: 'manual', signal: AbortSignal.timeout(5000) })).arrayBuffer(); break; } catch { /* not up yet */ }
    if (Date.now() > until) { await stop(); throw new WontStart(`The app never answered at ${url}. It said:\n${log.trim().slice(-1500)}`); }
    await new Promise((r) => setTimeout(r, 60));
  }
  return { url, env, stop, log: () => log };
}
