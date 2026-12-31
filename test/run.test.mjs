// The whole run, on a real little server, including the ways an agent might cheat.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { FLOWS, project, SHOP } from './helpers.mjs';

const started = (t, flows = FLOWS, files = {}) => {
  const p = project(t, { ...SHOP, ...files });
  p.write({ '.unfuck/flows.json': flows });
  const r = p.run(['start']);
  assert.equal(r.code, 0, r.out);
  return p;
};

test('a harmless step is kept, a harmful one is gone, and main never moves', (t) => {
  const p = started(t);
  const main = p.git('rev-parse', 'main');
  fs.rmSync(path.join(p.dir, 'utils-old.js'));
  const good = p.run(['step', 'bin the old utils']);
  assert.equal(good.code, 0, good.out);
  assert.equal(p.git('log', '-1', '--format=%s'), 'unfuck: bin the old utils');

  const before = p.read('total.js');
  p.write({ 'total.js': before.replace('sum + n', 'sum + n + 1'), 'extra.js': 'export const junk = 1;\n' });
  const bad = p.run(['step', 'make it better']);
  assert.equal(bad.code, 1);
  assert.match(bad.out, /was {2}24\.99\s+now {2}26\.99/);
  assert.equal(p.read('total.js'), before, 'the code is back');
  assert.equal(p.has('extra.js'), false, 'new files go too');
  assert.equal(p.git('status', '--porcelain'), '');
  assert.match(fs.readFileSync(path.join(p.dir, '.git/unfuck/rejected/002.patch'), 'utf8'), /sum \+ n \+ 1/, 'the change is kept as a patch');
  assert.equal(p.git('rev-parse', 'main'), main);
});

test('a step that stops the app from starting is thrown out', (t) => {
  const p = started(t);
  p.write({ 'server.js': 'throw new Error("boom")\n' });
  const r = p.run(['step', 'tidy the server']);
  assert.equal(r.code, 1);
  assert.match(r.out, /quit before it answered/);
  assert.match(p.read('server.js'), /createServer/);
});

test('the report names what was kept, thrown out, noted and never checked', (t) => {
  const p = started(t);
  fs.rmSync(path.join(p.dir, 'utils-old.js'));
  p.run(['step', 'bin the old utils']);
  p.write({ 'total.js': 'export const total = () => 0;\n' });
  p.run(['step', 'simplify the maths']);
  p.run(['note', 'the total ignores tax']);
  p.run(['note', '--unchecked', 'the Stripe webhook']);
  const r = p.run(['report']);
  assert.equal(r.code, 0, r.out);
  const report = p.read('.unfuck/REPORT.md');
  assert.match(report, /## What changed\n\n- bin the old utils/);
  assert.match(report, /thrown out\n\n- simplify the maths \(Add up > GET \/total\)/);
  assert.match(report, /the total ignores tax/);
  assert.match(report, /## Not checked[\s\S]*the Stripe webhook/);
  assert.match(report, /Nobody ran "unfuck sabotage"/);
  assert.match(report, /1 value that changes on every run|2 values that change on every run/);
  assert.match(p.read('.unfuck/card.svg'), /^<svg /);
});

test('cheating: edited flows, an edited recording and a vanished flow are all refused', (t) => {
  const p = started(t);
  p.write({ '.unfuck/flows.json': { ...FLOWS, flows: FLOWS.flows.slice(1) } });
  assert.match(p.run(['step', 'x']).out, /changed after it was recorded/);
  assert.match(p.run(['record']).out, /These flows vanished: Add up/);
  assert.equal(p.run(['record', '--drop']).code, 0);
  assert.match(p.run(['report']).out, /Flows dropped along the way: Add up/);
  const base = path.join(p.dir, '.git/unfuck/baseline.json');
  fs.writeFileSync(base, fs.readFileSync(base, 'utf8').replace('401', '200'));
  assert.match(p.run(['check']).out, /The recording was edited/);
});

test('cheating: recording again uses the original code, so earlier damage shows', (t) => {
  const p = started(t, { ...FLOWS, flows: FLOWS.flows.slice(1) });
  p.write({ 'total.js': 'export const total = () => 0;\n' });
  assert.equal(p.run(['step', 'nobody is watching the total']).code, 0, 'no flow covers it yet');
  p.write({ '.unfuck/flows.json': FLOWS });
  const r = p.run(['record']);
  assert.equal(r.code, 1);
  assert.match(r.out, /something an EARLIER step broke/);
});

test('cheating: a commit made by hand and a deleted test end up in the report', (t) => {
  const p = started(t, FLOWS, { 'test/total.test.js': 'import "node:test";\n' });
  fs.rmSync(path.join(p.dir, 'test'), { recursive: true });
  p.git('add', '-A');
  p.git('commit', '-qm', 'sneaky');
  const { out } = p.run(['report']);
  assert.match(out, /1 commit on this branch did not go through "unfuck step"/);
  assert.match(out, /1 test file got deleted: test\/total\.test\.js/);
});

test('no receipt for an app that changed, or for work nobody checked', (t) => {
  const p = started(t);
  p.write({ 'total.js': 'export const total = () => 0;\n' });
  assert.match(p.run(['report']).out, /a change nobody checked/);
  p.git('commit', '-qam', 'by hand');
  const r = p.run(['report']);
  assert.equal(r.code, 1);
  assert.match(r.out, /No receipt for that shit/);
  assert.equal(p.has('.unfuck/REPORT.md'), false);
});

test('flows run in a copy: no files left behind, no .env, none of your shell variables', (t) => {
  const p = project(t, SHOP);
  p.write({ '.env': 'DATABASE_URL=postgres://live\n', '.unfuck/flows.json': { ...FLOWS, flows: [{ name: 'Write', steps: [{ http: 'GET /write' }, { http: 'GET /env' }] }] } });
  const r = p.run(['start'], { DATABASE_URL: 'postgres://live' });
  assert.equal(r.code, 0, r.out);
  assert.equal(p.has('data.txt'), false);
  const recorded = JSON.parse(fs.readFileSync(path.join(p.dir, '.git/unfuck/baseline.json'), 'utf8')).flows[0].steps[1].result.body;
  assert.deepEqual(recorded, { db: null, dotenv: false });
});

test('a live address, unsaved work, a broken flow and a missing git are refused', (t) => {
  const p = project(t, SHOP);
  const attempt = (flows) => { p.write({ '.unfuck/flows.json': flows }); return p.run(['start']); };
  assert.match(attempt({ ...FLOWS, app: { ...FLOWS.app, url: 'https://example.com' } }).out, /only touch apps running on this machine/);
  assert.match(attempt({ ...FLOWS, flows: [{ name: 'a', steps: [{ http: 'GET https://example.com/' }] }] }).out, /never a full address/);
  assert.match(attempt({ ...FLOWS, flows: [{ name: 'a', steps: [{ http: 'GET /nope', save: { id: 'body.id' } }] }] }).out, /there was no body\.id to save/);
  assert.match(attempt({ ...FLOWS, flows: [] }).out, /No flows, no proof/);
  p.write({ 'total.js': '// mine\n' });
  assert.match(attempt(FLOWS).out, /refuse to throw away YOUR work/);
  assert.equal(p.read('total.js'), '// mine\n');
  assert.equal(p.git('branch', '--show-current'), 'main');
  assert.match(project(t, SHOP, { commit: false }).run(['start']).out, /There is no git here/);
});

test('a package that left package.json and not node_modules stops the step', (t) => {
  const p = started(t, FLOWS, { 'package.json': { name: 'shop', type: 'module', dependencies: { leftpad: '1' } } });
  p.write({ 'node_modules/leftpad/index.js': '', 'package.json': { name: 'shop', type: 'module' } });
  assert.match(p.run(['step', 'drop leftpad']).out, /leftpad left package\.json and still sits in node_modules/);
  fs.rmSync(path.join(p.dir, 'node_modules'), { recursive: true });
  assert.equal(p.run(['step', 'drop leftpad']).code, 0);
});

test('sabotage finds the hole in weak flows, and good flows close it', (t) => {
  const p = started(t, { ...FLOWS, flows: FLOWS.flows.slice(1) });
  const weak = p.run(['sabotage', '--max', '20']);
  assert.match(weak.out, /MISSED +total\.js/);
  const place = weak.out.match(/MISSED +(server\.js:\d+)/)[1];
  assert.match(p.run(['excuse', place, 'meh']).out, /is not a reason/);
  assert.match(p.run(['excuse', 'total.js:999', 'nobody can get there']).out, /No missed bug at/);
  assert.equal(p.run(['excuse', place, 'nobody asks for that address']).code, 0);
  p.write({ '.unfuck/flows.json': { ...FLOWS, flows: [FLOWS.flows[1], FLOWS.flows[0]] } });
  assert.match(p.run(['record']).out, /sabotage --missed/);
  const again = p.run(['sabotage', '--missed']);
  assert.match(again.out, /Replanting/);
  assert.doesNotMatch(again.out, /MISSED +total\.js/);
  assert.match(p.run(['report']).out, new RegExp(`${place}, where a planted bug went unnoticed\\. The excuse: nobody asks`));
  const strong = p.run(['sabotage', '--max', '20']);
  assert.doesNotMatch(strong.out, /MISSED +total\.js/);
  assert.match(strong.out, /caught +total\.js/);
  assert.equal(p.git('status', '--porcelain'), '', 'the project itself is untouched');
});

test('commands are compared by output and files, and bail goes home', (t) => {
  const p = started(t, { flows: [{ name: 'Report', steps: [{ run: 'node make.js', files: ['out.csv'] }] }] }, { 'make.js': 'import fs from "node:fs"; fs.writeFileSync("out.csv", "a,b\\n"); console.log("done");\n' });
  p.write({ 'make.js': 'console.log("done");\n' });
  const r = p.run(['step', 'drop the file']);
  assert.equal(r.code, 1);
  assert.match(r.out, /files\.out\.csv/);
  assert.equal(p.run(['bail']).code, 0);
  assert.equal(p.git('branch', '--show-current'), 'main');
});

test('.unfuckignore is committed at the start, locked during the run and named in the report', (t) => {
  const p = project(t, { ...SHOP, 'demo/old.js': 'export const a = 1 === 2;\n' });
  p.write({ '.unfuck/flows.json': FLOWS, '.unfuckignore': 'demo/  # nothing in the shop loads it\n' });
  const r = p.run(['start']);
  assert.equal(r.code, 0, r.out);
  assert.match(r.out, /demo\/ {2}1 file: nothing in the shop loads it/);
  assert.equal(p.git('status', '--porcelain'), '');
  assert.doesNotMatch(p.run(['sabotage', '--max', '20']).out, /demo\//, 'no bugs planted where nobody looks');
  p.write({ '.unfuckignore': 'demo/  # nothing in the shop loads it\ntotal.js  # this one is ugly as hell\n' });
  assert.match(p.run(['step', 'hide the mess']).out, /changed in the middle of a run/);
  p.git('checkout', '--', '.unfuckignore');
  const { out } = p.run(['report']);
  assert.match(out, /demo\/, left out of the score and the cleanup\. The reason: nothing in the shop loads it/);
  assert.doesNotMatch(out, /did not go through/);
});

test('sabotage reaches code in a scripts folder, except the one at the top', (t) => {
  const p = started(t, { flows: [{ name: 'Say it', steps: [{ run: 'node tool/scripts/say.js' }] }] }, { 'tool/scripts/say.js': 'console.log(2 + 2);\nprocess.exitCode = 1 === 1 ? 0 : 1;\n', 'scripts/release.js': 'const a = 1 === 1;\nexport default a;\n' });
  const { out } = p.run(['sabotage', '--max', '20']);
  assert.match(out, /caught +tool\/scripts\/say\.js/);
  assert.doesNotMatch(out, /scripts\/release\.js/);
});
