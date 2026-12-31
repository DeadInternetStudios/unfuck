import fs from 'node:fs';
import path from 'node:path';
import { runCommand, startApp } from './app.mjs';
import { openBrowser, openPage, pageStep, pixelsMoved, readShot } from './browser.mjs';
import { diff, scrub } from './compare.mjs';
import { makeCopy } from './copy.mjs';
import { hash } from './git.mjs';
import { Oops, WontReplay } from './words.mjs';

const PAGE = ['visit', 'fill', 'click', 'press'];
const KNOWN = { http: ['http', 'json', 'form', 'body', 'headers', 'save'], run: ['run', 'input', 'compare', 'files', 'timeout'], page: [...PAGE, 'looks'] };
export const MOVED = 0.0005; // 0.05% of the pixels: a hair of antialiasing passes, a missing button does not

export const stepKind = (step) => ('http' in step ? 'http' : 'run' in step ? 'run' : PAGE.some((k) => k in step) ? 'page' : null);
export function stepName(step) {
  if ('http' in step) return step.http;
  if ('run' in step) return step.run;
  return PAGE.filter((k) => k in step).map((k) => `${k} ${k === 'fill' ? Object.keys(step.fill).join(', ') : step[k]}`).join(', ');
}

export function checkSpec(spec) {
  const bad = (text) => { throw new Oops('flows.json: ' + text); };
  if (!spec || typeof spec !== 'object' || !Array.isArray(spec.flows) || !spec.flows.length) bad('"flows" needs at least one flow. No flows, no proof.');
  const names = new Set();
  for (const flow of spec.flows) {
    if (!flow.name || names.has(flow.name)) bad(`every flow needs its own name (${flow.name ?? 'one has none'})`);
    names.add(flow.name);
    if (!Array.isArray(flow.steps) || !flow.steps.length) bad(`"${flow.name}" has no steps`);
    for (const step of flow.steps) {
      const kind = stepKind(step);
      if (!kind) bad(`"${flow.name}" has a step that is not http, run, visit, click, fill or press: ${JSON.stringify(step)}`);
      const odd = Object.keys(step).filter((k) => !KNOWN[kind].includes(k));
      if (odd.length) bad(`"${flow.name}", step "${stepName(step)}": I do not know ${odd.join(', ')}`);
      if (kind === 'http' && !/^(GET|POST|PUT|PATCH|DELETE|HEAD|OPTIONS) \//.test(step.http)) bad(`"${step.http}" should look like "POST /api/login", with a path and never a full address`);
      if (kind === 'page' && 'visit' in step && !/^\/(?!\/)/.test(step.visit)) bad(`visit takes a path like "/login", not "${step.visit}"`);
      if (kind !== 'run' && !spec.app?.start) bad('http and page steps need "app": {"start": "..."}');
    }
  }
  return spec;
}

const pick = (value, where) => where.split('.').reduce((v, k) => (v === undefined || v === null ? undefined : v[k]), value);
const fillIn = (value, saved) => {
  if (typeof value === 'string') return value.replace(/\{(\w+)\}/g, (all, name) => (name in saved ? saved[name] : all));
  if (Array.isArray(value)) return value.map((v) => fillIn(v, saved));
  if (value && typeof value === 'object') return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, fillIn(v, saved)]));
  return value;
};

// Markup is compared by what a person or a form can reach. Class names, scripts and styles are free to change; the page steps watch those.
export function readableHtml(html) {
  return html.replace(/<!--[\s\S]*?-->/g, '').replace(/<(script|style|svg|noscript)\b[\s\S]*?<\/\1>/gi, '').replace(/<(link|meta)\b[^>]*>/gi, '')
    .replace(/<(\w[\w-]*)((?:\s[^>]*)?)>/g, (all, tag, attrs) => {
      const kept = [...attrs.matchAll(/\s(href|action|method|name|type|value|id|placeholder|alt|required|disabled|checked|selected|for|role|aria-[\w-]+)(?:=("[^"]*"|'[^']*'|[^\s"'>]+))?/gi)];
      return `<${[tag.toLowerCase(), ...kept.map((m) => m[1].toLowerCase() + (m[2] ? '=' + m[2].replace(/^['"]|['"]$/g, '') : ''))].join(' ')}>`;
    }).replace(/\s+/g, ' ').replace(/> ?</g, '>\n<').trim();
}

async function httpStep(step, url, jar, saved) {
  const [method, where] = [step.http.slice(0, step.http.indexOf(' ')), fillIn(step.http.slice(step.http.indexOf(' ') + 1), saved)];
  const headers = Object.fromEntries(Object.entries(fillIn(step.headers ?? {}, saved)).map(([k, v]) => [k.toLowerCase(), v]));
  let body;
  if ('json' in step) { body = JSON.stringify(fillIn(step.json, saved)); headers['content-type'] ??= 'application/json'; }
  else if ('form' in step) { body = new URLSearchParams(fillIn(step.form, saved)).toString(); headers['content-type'] ??= 'application/x-www-form-urlencoded'; }
  else if ('body' in step) body = fillIn(step.body, saved);
  if (jar.size && !headers.cookie) headers.cookie = [...jar].map(([k, v]) => k + '=' + v).join('; ');
  let response;
  try { response = await fetch(url + where, { method, headers, body, redirect: 'manual', signal: AbortSignal.timeout(30_000) }); }
  catch (error) { return { trouble: `${step.http} got no answer (${error.cause?.code ?? error.message})`, result: { status: 'no answer' }, raw: {} }; }
  const bytes = Buffer.from(await response.arrayBuffer());
  const type = (response.headers.get('content-type') ?? '').split(';')[0];
  const cookies = response.headers.getSetCookie().map((line) => {
    const [pair, ...rest] = line.split(/;\s*/);
    const [name, value] = [pair.slice(0, pair.indexOf('=')), pair.slice(pair.indexOf('=') + 1)];
    const gone = !value || rest.some((r) => /^max-age=(0|-)/i.test(r) || (/^expires=/i.test(r) && Date.parse(r.slice(8)) < Date.now()));
    if (gone) jar.delete(name); else jar.set(name, value);
    return [gone ? name + ' (removed)' : name, ...rest.filter((r) => !/^expires=/i.test(r)).map((r) => r.toLowerCase()).sort()].join('; ');
  });
  let parsed;
  if (/json/.test(type)) { try { parsed = JSON.parse(bytes); } catch { parsed = bytes.toString(); } }
  else if (/html/.test(type)) parsed = readableHtml(bytes.toString());
  else if (/^text\/|javascript|xml|^$/.test(type)) parsed = bytes.toString();
  else parsed = { bytes: bytes.length, sha256: hash(bytes) };
  const result = { status: response.status, type, location: response.headers.get('location'), cookies, body: parsed };
  const raw = { ...result, body: parsed, headers: Object.fromEntries(response.headers) };
  for (const [name, at] of Object.entries(step.save ?? {})) {
    const value = pick(raw, at);
    if (value === undefined || value === null) return { trouble: `${step.http} answered ${response.status} and there was no ${at} to save as ${name}`, result };
    saved[name] = value;
  }
  return { trouble: null, result };
}

async function runStep(step, dir, app, saved) {
  const done = await runCommand(fillIn(step.run, saved), { cwd: dir, env: app.env, input: step.input, timeout: (step.timeout ?? 120) * 1000 });
  const result = { exit: done.code };
  if (step.compare !== 'exit') Object.assign(result, { stdout: done.stdout, stderr: done.stderr });
  if (step.files) result.files = Object.fromEntries(step.files.map((file) => { const at = path.join(dir, file); return [file, fs.existsSync(at) ? fs.readFileSync(at, 'utf8') : null]; }));
  return { trouble: done.code === 127 || done.code === 9009 ? `there is no such command: ${step.run}` : done.code === 'timed out' ? `${step.run} never finished` : null, result };
}

// Run every flow once in a throwaway copy. With a baseline it can stop at the first difference, which is all sabotage needs.
export async function runFlows(root, spec, { commit = null, copy = null, browser: shared = null, until = null, strict = false } = {}) {
  const place = copy ?? await makeCopy(root, spec.app, commit);
  const wantsPage = spec.flows.some((f) => f.steps.some((s) => stepKind(s) === 'page'));
  let app;
  let browser = shared;
  try {
    app = await startApp(spec.app ?? {}, place.dir);
    if (wantsPage && !browser) browser = await openBrowser(root);
    const places = [[place.dir, '<app>'], [app.url, '<url>'], [app.url?.replace(/^https?:\/\//, ''), '<host>']];
    const out = [];
    for (const flow of spec.flows) {
      const saved = {};
      const jar = new Map();
      const steps = [];
      let tab = null;
      try {
        for (const step of flow.steps) {
          const kind = stepKind(step);
          if (kind === 'page') tab ??= await openPage(browser, app.url);
          const done = kind === 'http' ? await httpStep(step, app.url, jar, saved) : kind === 'run' ? await runStep(step, place.dir, app, saved) : await pageStep(tab, fillIn(step, saved));
          if (done.trouble && strict) throw new WontReplay(`"${flow.name}": ${done.trouble}. Fix the flow, not the app: it has to describe what the app does today.${app.log?.() ? '\nThe app said:\n' + app.log().trim().slice(-800) : ''}`);
          if (done.trouble) done.result.trouble = done.trouble;
          steps.push({ name: stepName(step), result: scrub(done.result, places), shot: step.looks === false ? null : done.shot ?? null });
          if (until && await until(out.length, steps.length - 1, steps.at(-1), browser)) return { stopped: { flow: flow.name, step: stepName(step) }, flows: out };
        }
      } finally { await tab?.close().catch(() => {}); }
      out.push({ name: flow.name, steps });
    }
    return { flows: out };
  } finally {
    await app?.stop();
    if (browser && !shared) await browser.close().catch(() => {});
    if (!copy) place.remove();
  }
}

export const shotFile = (dir, f, s) => path.join(dir, 'shots', `${f}-${s}.png`);
export async function compareStep(want, step, shot, browser) {
  const found = diff(want.result, step.result);
  if (want.looks && shot) {
    const moved = step.shot ? await pixelsMoved(browser, shot, step.shot) : 1;
    if (moved > MOVED) found.push({ where: 'the look', was: 'the recorded screen', now: `${(moved * 100).toFixed(moved < 0.01 ? 2 : 0)}% of the pixels moved` });
  }
  return found;
}

// Replay the flows on a tree and compare each step with the recording.
export async function check(root, spec, baseline, dir, options = {}) {
  const wantsPage = spec.flows.some((f) => f.steps.some((s) => stepKind(s) === 'page'));
  const browser = options.browser ?? (wantsPage ? await openBrowser(root) : null);
  const problems = [];
  try {
    const until = async (f, s, step) => {
      const want = baseline.flows[f].steps[s];
      const found = await compareStep(want, step, want.looks ? readShot(shotFile(dir, f, s)) : null, browser);
      if (found.length) problems.push({ flow: baseline.flows[f].name, step: want.name, found });
      return Boolean(options.first && found.length);
    };
    await runFlows(root, spec, { ...options, browser, until });
  } finally { if (browser && !options.browser) await browser.close().catch(() => {}); }
  return problems;
}
