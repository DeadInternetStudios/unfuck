// The browser half of a flow. Playwright is borrowed from the project or the machine; unfuck installs nothing.
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { Oops } from './words.mjs';

const VIEW = { width: 1280, height: 800 };
const LOCAL = /^(https?|wss?):\/\/(localhost|127\.0\.0\.1|\[::1\])(:|\/|$)|^(data|blob|about):/;

function findPlaywright(root) {
  const homes = [root, process.env.UNFUCK_PLAYWRIGHT, path.join(os.homedir(), '.unfuck')];
  try { homes.push(path.dirname(execFileSync('npm', ['root', '-g'], { encoding: 'utf8', shell: process.platform === 'win32', stdio: ['ignore', 'pipe', 'ignore'] }).trim())); } catch { /* no npm */ }
  for (const home of homes.filter(Boolean)) for (const name of ['playwright', 'playwright-core', '@playwright/test']) {
    try { return createRequire(path.join(home, 'noop.js'))(name); } catch { /* try the next one */ }
  }
  throw new Oops('These flows use a browser and there is no Playwright here. Install it once, outside your project:\n  npm install --prefix ~/.unfuck playwright\n  ~/.unfuck/node_modules/.bin/playwright install chromium');
}

export async function openBrowser(root) {
  const { chromium } = findPlaywright(root);
  try { return await chromium.launch(); } catch (error) {
    throw new Oops('Playwright is here and its browser is not. Run: npx playwright install chromium\n' + String(error.message).split('\n')[0]);
  }
}

export async function openPage(browser, base) {
  const context = await browser.newContext({ viewport: VIEW, baseURL: base, reducedMotion: 'reduce', colorScheme: 'light', locale: 'en-US', timezoneId: 'UTC', serviceWorkers: 'block' });
  // Fonts, analytics and payment scripts on other hosts stay out: they change by themselves, and a replay must not reach them.
  await context.route((url) => !LOCAL.test(url.href), (route) => route.abort());
  const page = await context.newPage();
  page.setDefaultTimeout(8000);
  const seen = { errors: [], failed: [], dialogs: [] };
  page.on('pageerror', (e) => seen.errors.push(String(e.message).split('\n')[0]));
  page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource|ERR_FAILED/.test(m.text())) seen.errors.push(m.text().split('\n')[0]); });
  page.on('response', (r) => { if (r.status() >= 400) seen.failed.push(r.status() + ' ' + new URL(r.url()).pathname); });
  page.on('dialog', (d) => { seen.dialogs.push(d.type() + ': ' + d.message()); d.accept().catch(() => {}); });
  return { page, seen, close: () => context.close() };
}

// Wait until the page stops changing, not for a fixed time.
async function settle(page) {
  await page.waitForLoadState('load').catch(() => {});
  await page.waitForLoadState('networkidle', { timeout: 5000 }).catch(() => {});
  let last = null;
  for (let i = 0; i < 40; i++) {
    const now = await page.locator('body').ariaSnapshot().catch(() => null);
    if (now !== null && now === last) return now;
    last = now;
    await page.waitForTimeout(120);
  }
  return last ?? '';
}

const isCss = (name) => /^(css=|[#.[])/.test(name);
async function firstOf(options, name, what) {
  const until = Date.now() + 8000;
  for (;;) {
    for (const option of options) if (await option.first().isVisible().catch(() => false)) return option.first();
    if (Date.now() > until) throw new Error(`could not find ${what} "${name}"`);
    await new Promise((r) => setTimeout(r, 80));
  }
}
const clickable = (page, name) => (isCss(name) ? [page.locator(name)] : [...['button', 'link', 'tab', 'menuitem', 'checkbox', 'radio', 'option', 'switch'].map((role) => page.getByRole(role, { name, exact: true })), page.getByText(name, { exact: true }), page.getByRole('button', { name }), page.getByRole('link', { name })]);
const fillable = (page, name) => (isCss(name) ? [page.locator(name)] : [page.getByLabel(name, { exact: true }), page.getByPlaceholder(name, { exact: true }), page.getByLabel(name), page.getByPlaceholder(name), page.locator(`[name=${JSON.stringify(name)}]`)]);

export async function pageStep({ page, seen }, step) {
  seen.errors.length = seen.failed.length = seen.dialogs.length = 0;
  let trouble = null;
  try {
    if (step.visit !== undefined) await page.goto(step.visit);
    if (step.fill) for (const [name, value] of Object.entries(step.fill)) {
      const box = await firstOf(fillable(page, name), name, 'a box called');
      if (await box.evaluate((el) => el.tagName === 'SELECT')) await box.selectOption(String(value)); else await box.fill(String(value));
    }
    if (step.click !== undefined) await (await firstOf(clickable(page, step.click), step.click, 'anything to click called')).click();
    if (step.press !== undefined) await page.keyboard.press(step.press);
  } catch (error) { trouble = String(error.message).split('\n')[0]; }
  const screen = await settle(page);
  const url = new URL(page.url());
  const shot = await page.screenshot({ animations: 'disabled', caret: 'hide' }).catch(() => null);
  return { trouble, result: { at: url.pathname + url.search, title: await page.title().catch(() => ''), screen, errors: [...seen.errors].sort(), failed: [...seen.failed].sort(), dialogs: [...seen.dialogs] }, shot };
}

// How many pixels moved, as a share of the picture. The browser decodes the PNGs, so this needs no image package.
export async function pixelsMoved(browser, a, b) {
  if (a.equals(b)) return 0;
  const page = await browser.newPage();
  try {
    return await page.evaluate(async ([x, y]) => {
      const read = async (data) => {
        const image = new Image();
        image.src = 'data:image/png;base64,' + data;
        await image.decode();
        const canvas = Object.assign(document.createElement('canvas'), { width: image.width, height: image.height });
        const ink = canvas.getContext('2d');
        ink.drawImage(image, 0, 0);
        return { w: image.width, h: image.height, px: ink.getImageData(0, 0, image.width, image.height).data };
      };
      const [p, q] = [await read(x), await read(y)];
      if (p.w !== q.w || p.h !== q.h) return 1;
      let moved = 0;
      for (let i = 0; i < p.px.length; i += 4) if (Math.max(Math.abs(p.px[i] - q.px[i]), Math.abs(p.px[i + 1] - q.px[i + 1]), Math.abs(p.px[i + 2] - q.px[i + 2])) > 16) moved++;
      return moved / (p.px.length / 4);
    }, [a.toString('base64'), b.toString('base64')]);
  } finally { await page.close(); }
}
export const readShot = (file) => (fs.existsSync(file) ? fs.readFileSync(file) : null);
